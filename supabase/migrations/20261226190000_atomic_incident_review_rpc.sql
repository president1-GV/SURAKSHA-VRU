-- Staged Migration (HIGH): Atomic transactional RPC for incident review,
-- risk_event status transition, and immutable audit_logs entry in ONE transaction.
-- Enforces role check (via auth.jwt() app_metadata) AND organisation ownership.
--
-- Rollback: drop function if exists public.review_risk_event_atomic(uuid, text, text);

create or replace function public.review_risk_event_atomic(
  p_risk_event_id uuid,
  p_review_status text,
  p_review_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'VIEWER');
  v_is_admin boolean := v_role in ('SUPER_ADMIN', 'ADMIN');
  v_user_org uuid;
  v_event_org uuid;
  v_event_exists boolean;
  v_incident_id uuid;
  v_now timestamptz := timezone('utc', now());
  v_clean_notes text := nullif(btrim(left(coalesce(p_review_notes, ''), 2000)), '');
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED: Authentication required' using errcode = '28000';
  end if;

  if v_role not in ('SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'ANALYST') then
    raise exception 'FORBIDDEN: Insufficient permissions to review incidents' using errcode = '42501';
  end if;

  if p_review_status not in ('OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED') then
    raise exception 'INVALID_STATUS: Unsupported review_status' using errcode = '22023';
  end if;

  -- Lock target risk event row to prevent concurrent inconsistent updates
  select true, c.organisation_id
    into v_event_exists, v_event_org
  from public.risk_events re
  left join public.cameras c on c.id = re.camera_id
  where re.id = p_risk_event_id
  for update of re;

  if not coalesce(v_event_exists, false) then
    raise exception 'NOT_FOUND: Risk event not found' using errcode = 'P0002';
  end if;

  if not v_is_admin then
    select p.organisation_id into v_user_org
    from public.profiles p
    where p.id = v_uid;

    if v_user_org is null or v_event_org is null or v_user_org <> v_event_org then
      raise exception 'FORBIDDEN: Cross-organisation incident review denied' using errcode = '42501';
    end if;
  end if;

  insert into public.incidents (
    risk_event_id,
    reviewer_id,
    review_status,
    review_notes,
    reviewed_at
  ) values (
    p_risk_event_id,
    v_uid,
    p_review_status,
    v_clean_notes,
    v_now
  )
  returning id into v_incident_id;

  update public.risk_events
     set review_status = p_review_status
   where id = p_risk_event_id;

  insert into public.audit_logs (
    actor_id,
    action,
    resource_type,
    resource_id,
    metadata
  ) values (
    v_uid,
    'INCIDENT_REVIEWED',
    'risk_event',
    p_risk_event_id,
    jsonb_build_object(
      'review_status', p_review_status,
      'incident_id', v_incident_id,
      'organisation_id', v_event_org
    )
  );

  return jsonb_build_object(
    'incident_id', v_incident_id,
    'risk_event_id', p_risk_event_id,
    'review_status', p_review_status,
    'reviewed_at', v_now,
    'audit_logged', true
  );
end;
$$;

revoke all on function public.review_risk_event_atomic(uuid, text, text) from public;
revoke all on function public.review_risk_event_atomic(uuid, text, text) from anon;
grant execute on function public.review_risk_event_atomic(uuid, text, text) to authenticated;
