-- Staged Migration (SEC-08 HARDENED): Strict Multi-Tenant Organisation-Scoped RLS Policies.
-- Pre-flight checks BEFORE applying in Supabase SQL Editor:
--   1. select count(*) from public.profiles where organisation_id is null; -- MUST be 0 (verified 0 on 2026-12-26)
--   2. select count(*) from public.cameras where organisation_id is null;  -- Backfill to pilot org BEFORE applying if > 0
--   3. Test with TWO separate non-admin users in Org A vs Org B after applying.
--
-- Security guarantees:
--   1. REMOVED transitional `or organisation_id is null` bypass that could expose unassigned rows across tenants.
--   2. Uses SECURITY INVOKER helper `suraksha_private.current_org_id()` with empty `search_path`.
--   3. Admins (SUPER_ADMIN / ADMIN) retain global oversight; non-admin users ONLY see/modify rows
--      belonging to their own `organisation_id`.
--   4. Explicit `TO authenticated` clauses; `anon` remains fully revoked.
--
-- Rollback (if ever needed): restore prior `*_select_authenticated` policies with `using ((select auth.uid()) is not null)`.

create or replace function suraksha_private.current_org_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select p.organisation_id
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke all on function suraksha_private.current_org_id() from public;
grant execute on function suraksha_private.current_org_id() to authenticated;

-- Organisations: users see their own org; admins see all orgs.
drop policy if exists "organisations_select_authenticated" on public.organisations;
drop policy if exists "organisations_select_scoped" on public.organisations;
create policy "organisations_select_scoped"
  on public.organisations for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or id = suraksha_private.current_org_id()
  );

-- Cameras: STRICT organisation scoping (no null-org leak across tenants).
drop policy if exists "cameras_select_authenticated" on public.cameras;
drop policy if exists "cameras_select_scoped" on public.cameras;
create policy "cameras_select_scoped"
  on public.cameras for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or (
      organisation_id is not null
      and organisation_id = suraksha_private.current_org_id()
    )
  );

-- Camera calibrations: STRICT organisation scoping via parent camera row.
drop policy if exists "calibrations_select_authenticated" on public.camera_calibrations;
drop policy if exists "calibrations_select_scoped" on public.camera_calibrations;
create policy "calibrations_select_scoped"
  on public.camera_calibrations for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or exists (
      select 1
      from public.cameras c
      where c.id = camera_calibrations.camera_id
        and c.organisation_id is not null
        and c.organisation_id = suraksha_private.current_org_id()
    )
  );

-- Risk events: STRICT organisation scoping via camera row (unassigned events visible to admins only).
drop policy if exists "risk_events_select_authenticated" on public.risk_events;
drop policy if exists "risk_events_select_scoped" on public.risk_events;
create policy "risk_events_select_scoped"
  on public.risk_events for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or exists (
      select 1
      from public.cameras c
      where c.id = risk_events.camera_id
        and c.organisation_id is not null
        and c.organisation_id = suraksha_private.current_org_id()
    )
  );

-- Incidents: STRICT organisation scoping via parent risk_event -> camera.
drop policy if exists "incidents_select_authenticated" on public.incidents;
drop policy if exists "incidents_select_scoped" on public.incidents;
create policy "incidents_select_scoped"
  on public.incidents for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or exists (
      select 1
      from public.risk_events re
      join public.cameras c on c.id = re.camera_id
      where re.id = incidents.risk_event_id
        and c.organisation_id is not null
        and c.organisation_id = suraksha_private.current_org_id()
    )
  );
