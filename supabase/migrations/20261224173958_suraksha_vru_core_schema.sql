-- SURAKSHA-VRU Core Schema, RLS Policies, Storage Buckets & Realtime Setup
-- Safe, additive migration adhering to Supabase Postgres 17 & security best practices.
-- NOTE: Never uses auth.role() or raw_user_meta_data for authorization decisions.

-- ---------------------------------------------------------------------------
-- 1. Private helper schema (not exposed via PostgREST Data API)
-- ---------------------------------------------------------------------------
create schema if not exists suraksha_private;

revoke all on schema suraksha_private from public;
grant usage on schema suraksha_private to authenticated;

create or replace function suraksha_private.current_app_role()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select auth.jwt() -> 'app_metadata' ->> 'role'),
    'VIEWER'
  );
$$;

create or replace function suraksha_private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select suraksha_private.current_app_role() in ('SUPER_ADMIN', 'ADMIN');
$$;

create or replace function suraksha_private.is_officer_or_above()
returns boolean
language sql
stable
set search_path = ''
as $$
  select suraksha_private.current_app_role() in ('SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER');
$$;

create or replace function suraksha_private.can_review_incidents()
returns boolean
language sql
stable
set search_path = ''
as $$
  select suraksha_private.current_app_role() in ('SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'ANALYST');
$$;

create or replace function suraksha_private.can_manage_operations()
returns boolean
language sql
stable
set search_path = ''
as $$
  select suraksha_private.current_app_role() in ('SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'OPERATOR');
$$;

create or replace function suraksha_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Core relational tables (public schema with RLS enabled on every table)
-- ---------------------------------------------------------------------------

-- User profiles synchronized with auth.users. Role column is NOT editable by self-service users.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text not null,
  role text not null default 'VIEWER'
    check (role in ('SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'OPERATOR', 'ANALYST', 'VIEWER')),
  account_status text not null default 'ACTIVE'
    check (account_status in ('ACTIVE', 'PENDING', 'SUSPENDED', 'DISABLED')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function suraksha_private.touch_updated_at();

-- Auto-provision profile on signup (uses SECURITY DEFINER in private schema, never public)
create or replace function suraksha_private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, account_status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'VIEWER',
    'ACTIVE'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function suraksha_private.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function suraksha_private.handle_new_user();

-- Cameras registry
create table if not exists public.cameras (
  id uuid primary key default gen_random_uuid(),
  camera_name text not null,
  location_name text not null,
  latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  camera_status text not null default 'OFFLINE'
    check (camera_status in ('ONLINE', 'OFFLINE', 'DEGRADED', 'MAINTENANCE', 'UNVERIFIED')),
  calibration_status text not null default 'UNCALIBRATED_IMAGE_SPACE'
    check (calibration_status in ('CALIBRATED', 'PARTIAL', 'UNCALIBRATED_IMAGE_SPACE')),
  configuration jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_cameras_status on public.cameras(camera_status);
create index if not exists idx_cameras_created_by on public.cameras(created_by);

create trigger trg_cameras_updated_at
  before update on public.cameras
  for each row execute function suraksha_private.touch_updated_at();

-- Video sources (references private Storage objects; never stores raw video blobs in SQL)
create table if not exists public.video_sources (
  id uuid primary key default gen_random_uuid(),
  camera_id uuid references public.cameras(id) on delete set null,
  source_type text not null
    check (source_type in ('UPLOAD', 'CONTROLLED_TEST', 'LIVE_STREAM', 'SIMULATED')),
  storage_path text,
  original_filename text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  processing_status text not null default 'PENDING'
    check (processing_status in ('PENDING', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  duration_s double precision check (duration_s is null or duration_s >= 0),
  frame_rate double precision check (frame_rate is null or frame_rate > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_video_sources_camera_id on public.video_sources(camera_id);
create index if not exists idx_video_sources_created_by on public.video_sources(created_by);
create index if not exists idx_video_sources_status on public.video_sources(processing_status);

-- Processing jobs
create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.video_sources(id) on delete cascade,
  job_status text not null default 'QUEUED'
    check (job_status in ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  model_version text,
  threshold_version text,
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_processing_jobs_source_id on public.processing_jobs(source_id);
create index if not exists idx_processing_jobs_status on public.processing_jobs(job_status);

-- Detections (frame-level metadata only)
create table if not exists public.detections (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.video_sources(id) on delete cascade,
  track_id text not null,
  object_class text not null,
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  bounding_box jsonb not null,
  frame_timestamp timestamptz not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_detections_source_time on public.detections(source_id, frame_timestamp desc);

-- Trajectories
create table if not exists public.trajectories (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.video_sources(id) on delete cascade,
  track_id text not null,
  timestamp timestamptz not null,
  position jsonb not null,
  velocity jsonb,
  direction_rad double precision,
  calibration_status text not null default 'UNCALIBRATED_IMAGE_SPACE'
    check (calibration_status in ('CALIBRATED', 'PARTIAL', 'UNCALIBRATED_IMAGE_SPACE')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_trajectories_source_track on public.trajectories(source_id, track_id, timestamp desc);

-- Warning hardware devices
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  device_name text not null,
  device_type text not null
    check (device_type in ('LED_BEACON', 'BUZZER', 'VOICE_UNIT', 'EDGE_NODE', 'CAMERA_UNIT')),
  device_status text not null default 'DISCONNECTED'
    check (device_status in ('ONLINE', 'OFFLINE', 'DEGRADED', 'DISCONNECTED', 'FAULT')),
  camera_id uuid references public.cameras(id) on delete set null,
  location text,
  last_seen_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_devices_camera_id on public.devices(camera_id);

create trigger trg_devices_updated_at
  before update on public.devices
  for each row execute function suraksha_private.touch_updated_at();

-- Risk events (core explainable conflict records)
create table if not exists public.risk_events (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.video_sources(id) on delete set null,
  camera_id uuid references public.cameras(id) on delete set null,
  event_type text not null,
  involved_track_ids text[] not null default '{}',
  object_classes text[] not null default '{}',
  risk_level text not null
    check (risk_level in ('LOW', 'MEDIUM', 'HIGH', 'UNKNOWN')),
  risk_score double precision check (risk_score is null or (risk_score >= 0 and risk_score <= 100)),
  ttc_seconds double precision check (ttc_seconds is null or ttc_seconds >= 0),
  pet_seconds double precision check (pet_seconds is null or pet_seconds >= 0),
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  calibration_status text not null default 'UNCALIBRATED_IMAGE_SPACE'
    check (calibration_status in ('CALIBRATED', 'PARTIAL', 'UNCALIBRATED_IMAGE_SPACE')),
  processing_mode text not null default 'REAL'
    check (processing_mode in ('REAL', 'SIMULATED', 'DEMO')),
  explanation jsonb not null default '{}'::jsonb,
  recommended_action text,
  evidence_reference text,
  idempotency_key text unique,
  event_timestamp timestamptz not null default timezone('utc', now()),
  review_status text not null default 'OPEN'
    check (review_status in ('OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_risk_events_time on public.risk_events(event_timestamp desc);
create index if not exists idx_risk_events_level on public.risk_events(risk_level);
create index if not exists idx_risk_events_camera_id on public.risk_events(camera_id);
create index if not exists idx_risk_events_review_status on public.risk_events(review_status);

-- Alerts (truthful delivery lifecycle)
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  risk_event_id uuid not null references public.risk_events(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  alert_type text not null
    check (alert_type in ('LED', 'BUZZER', 'VOICE', 'DASHBOARD', 'REMOTE')),
  delivery_status text not null default 'PENDING'
    check (delivery_status in ('PENDING', 'QUEUED', 'SENT', 'ACKNOWLEDGED', 'FAILED', 'EXPIRED')),
  acknowledgement_status text not null default 'UNACKNOWLEDGED'
    check (acknowledgement_status in ('UNACKNOWLEDGED', 'ACKNOWLEDGED', 'TIMED_OUT', 'NOT_APPLICABLE')),
  failure_reason text,
  sent_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_alerts_risk_event_id on public.alerts(risk_event_id);
create index if not exists idx_alerts_device_id on public.alerts(device_id);
create index if not exists idx_alerts_delivery_status on public.alerts(delivery_status);

-- Incidents (human officer review records)
create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  risk_event_id uuid not null references public.risk_events(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_status text not null
    check (review_status in ('OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED')),
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_incidents_risk_event_id on public.incidents(risk_event_id);
create index if not exists idx_incidents_reviewer_id on public.incidents(reviewer_id);

-- Audit logs (append-only security & operational trail)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_logs_actor_id on public.audit_logs(actor_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- Safe analytical view respecting caller's RLS
create or replace view public.v_location_risk_summary
with (security_invoker = true) as
select
  c.id as camera_id,
  c.camera_name,
  c.location_name,
  c.latitude,
  c.longitude,
  c.calibration_status,
  count(re.id) filter (where re.processing_mode = 'REAL') as real_event_count,
  count(re.id) filter (where re.risk_level = 'HIGH' and re.processing_mode = 'REAL') as real_high_risk_count,
  count(re.id) filter (where re.processing_mode in ('SIMULATED', 'DEMO')) as demo_event_count,
  max(re.event_timestamp) as latest_event_at
from public.cameras c
left join public.risk_events re on re.camera_id = c.id
group by c.id, c.camera_name, c.location_name, c.latitude, c.longitude, c.calibration_status;

-- ---------------------------------------------------------------------------
-- 3. Enable Row Level Security (RLS) on every exposed table
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.cameras enable row level security;
alter table public.video_sources enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.detections enable row level security;
alter table public.trajectories enable row level security;
alter table public.devices enable row level security;
alter table public.risk_events enable row level security;
alter table public.alerts enable row level security;
alter table public.incidents enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles policies: self-read/name update (cannot change own role or account_status), admin full view
create policy "profiles_select_self_or_admin"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or suraksha_private.is_admin());

create policy "profiles_update_self_name_only"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
    and account_status = (select p.account_status from public.profiles p where p.id = (select auth.uid()))
  );

create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (suraksha_private.is_admin())
  with check (suraksha_private.is_admin());

-- Cameras policies
create policy "cameras_select_authenticated"
  on public.cameras for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "cameras_insert_officers"
  on public.cameras for insert
  to authenticated
  with check (suraksha_private.is_officer_or_above() and created_by = (select auth.uid()));

create policy "cameras_update_officers"
  on public.cameras for update
  to authenticated
  using (suraksha_private.is_officer_or_above())
  with check (suraksha_private.is_officer_or_above());

create policy "cameras_delete_admin"
  on public.cameras for delete
  to authenticated
  using (suraksha_private.is_admin());

-- Video sources policies
create policy "video_sources_select_owner_or_staff"
  on public.video_sources for select
  to authenticated
  using (created_by = (select auth.uid()) or suraksha_private.can_review_incidents() or suraksha_private.can_manage_operations());

create policy "video_sources_insert_ops"
  on public.video_sources for insert
  to authenticated
  with check (suraksha_private.can_manage_operations() and created_by = (select auth.uid()));

create policy "video_sources_update_ops"
  on public.video_sources for update
  to authenticated
  using (suraksha_private.is_officer_or_above() or created_by = (select auth.uid()))
  with check (suraksha_private.is_officer_or_above() or created_by = (select auth.uid()));

-- Processing jobs policies
create policy "processing_jobs_select_authorized"
  on public.processing_jobs for select
  to authenticated
  using (
    suraksha_private.can_manage_operations()
    or suraksha_private.can_review_incidents()
    or exists (
      select 1 from public.video_sources vs
      where vs.id = processing_jobs.source_id and vs.created_by = (select auth.uid())
    )
  );

create policy "processing_jobs_insert_ops"
  on public.processing_jobs for insert
  to authenticated
  with check (suraksha_private.can_manage_operations());

-- Detections & trajectories policies (read-only for authenticated reviewers/ops; writes via secret-key service)
create policy "detections_select_authorized"
  on public.detections for select
  to authenticated
  using (suraksha_private.can_manage_operations() or suraksha_private.can_review_incidents());

create policy "trajectories_select_authorized"
  on public.trajectories for select
  to authenticated
  using (suraksha_private.can_manage_operations() or suraksha_private.can_review_incidents());

-- Devices policies
create policy "devices_select_authenticated"
  on public.devices for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "devices_manage_officers"
  on public.devices for all
  to authenticated
  using (suraksha_private.is_officer_or_above())
  with check (suraksha_private.is_officer_or_above());

-- Risk events policies (writes via secret-key Edge Function or authorized simulation)
create policy "risk_events_select_authenticated"
  on public.risk_events for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "risk_events_update_reviewers"
  on public.risk_events for update
  to authenticated
  using (suraksha_private.can_review_incidents())
  with check (suraksha_private.can_review_incidents());

-- Alerts policies
create policy "alerts_select_authenticated"
  on public.alerts for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "alerts_update_ops"
  on public.alerts for update
  to authenticated
  using (suraksha_private.can_manage_operations())
  with check (suraksha_private.can_manage_operations());

-- Incidents policies
create policy "incidents_select_authenticated"
  on public.incidents for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "incidents_insert_reviewers"
  on public.incidents for insert
  to authenticated
  with check (suraksha_private.can_review_incidents() and reviewer_id = (select auth.uid()));

create policy "incidents_update_reviewer_or_admin"
  on public.incidents for update
  to authenticated
  using (reviewer_id = (select auth.uid()) or suraksha_private.is_admin())
  with check (reviewer_id = (select auth.uid()) or suraksha_private.is_admin());

-- Audit logs policies (admins read all; actors may read own; append-only for authenticated)
create policy "audit_logs_select_admin_or_actor"
  on public.audit_logs for select
  to authenticated
  using (suraksha_private.is_admin() or actor_id = (select auth.uid()));

create policy "audit_logs_insert_actor"
  on public.audit_logs for insert
  to authenticated
  with check (actor_id = (select auth.uid()));

-- Explicit grants for Data API roles (defense in depth alongside RLS)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.v_location_risk_summary to authenticated;
revoke all on all tables in schema public from anon;
revoke all on public.v_location_risk_summary from anon;

-- ---------------------------------------------------------------------------
-- 4. Private Storage buckets & policies (sensitive footage never public)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('video-uploads', 'video-uploads', false, 209715200, array['video/mp4', 'video/webm', 'video/quicktime']),
  ('incident-evidence', 'incident-evidence', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4']),
  ('safety-reports', 'safety-reports', false, 26214400, array['application/pdf', 'text/csv', 'application/json'])
on conflict (id) do nothing;

-- Storage policies (INSERT + SELECT + UPDATE required for upsert)
create policy "video_uploads_select_auth"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'video-uploads'
    and (owner = (select auth.uid()) or suraksha_private.can_review_incidents())
  );

create policy "video_uploads_insert_ops"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'video-uploads'
    and owner = (select auth.uid())
    and suraksha_private.can_manage_operations()
  );

create policy "video_uploads_update_owner"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'video-uploads' and owner = (select auth.uid()))
  with check (bucket_id = 'video-uploads' and owner = (select auth.uid()));

create policy "incident_evidence_select_reviewers"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'incident-evidence'
    and (suraksha_private.can_review_incidents() or suraksha_private.can_manage_operations())
  );

create policy "safety_reports_select_auth"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'safety-reports'
    and (owner = (select auth.uid()) or suraksha_private.can_review_incidents())
  );

-- ---------------------------------------------------------------------------
-- 5. Enable Realtime for operational tables (RLS remains enforced)
-- ---------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array['risk_events', 'alerts', 'incidents', 'processing_jobs', 'cameras']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;
