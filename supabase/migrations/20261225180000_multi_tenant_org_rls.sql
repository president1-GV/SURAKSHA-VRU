-- Staged Migration (SEC-08): Multi-Tenant Organisation-Scoped RLS Policies.
-- DO NOT apply automatically to production until every active operator profile
-- has `profiles.organisation_id` populated and multi-org accounts are verified
-- with a live two-user negative isolation test.
--
-- Design guarantees:
--   1. Never uses auth.role() or raw_user_meta_data for authorization decisions.
--   2. Uses SECURITY INVOKER helpers inside private `suraksha_private` schema.
--   3. Admins (SUPER_ADMIN / ADMIN) retain global oversight; non-admin users only
--      see rows belonging to their own `organisation_id` (plus legacy unassigned
--      rows only where `organisation_id is null` during transition).
--   4. Explicit `TO authenticated` clauses; `anon` remains fully revoked.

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
create policy "organisations_select_scoped"
  on public.organisations for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or id = suraksha_private.current_org_id()
  );

-- Cameras: scoped to user's organisation (or unassigned during single-org transition).
drop policy if exists "cameras_select_authenticated" on public.cameras;
create policy "cameras_select_scoped"
  on public.cameras for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or organisation_id is null
    or organisation_id = suraksha_private.current_org_id()
  );

-- Camera calibrations: inherit organisation scope via parent camera row.
drop policy if exists "calibrations_select_authenticated" on public.camera_calibrations;
create policy "calibrations_select_scoped"
  on public.camera_calibrations for select
  to authenticated
  using (
    suraksha_private.is_admin()
    or exists (
      select 1
      from public.cameras c
      where c.id = camera_calibrations.camera_id
        and (
          c.organisation_id is null
          or c.organisation_id = suraksha_private.current_org_id()
        )
    )
  );
