-- Additive migration: organisations, camera_calibrations, and conflict-zone fields on risk_events.
-- Aligns schema cleanly with Section 10.1 of the SURAKSHA-VRU Master Architecture.

create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organisation_type text not null default 'MUNICIPAL'
    check (organisation_type in ('MUNICIPAL', 'TRAFFIC_POLICE', 'SCHOOL_CAMPUS', 'PWD_HIGHWAY', 'RESEARCH', 'NGO', 'OTHER')),
  location text,
  contact_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_organisations_updated_at
  before update on public.organisations
  for each row execute function suraksha_private.touch_updated_at();

alter table public.profiles
  add column if not exists organisation_id uuid references public.organisations(id) on delete set null;

create index if not exists idx_profiles_org_id on public.profiles(organisation_id);

alter table public.cameras
  add column if not exists organisation_id uuid references public.organisations(id) on delete set null,
  add column if not exists site_name text,
  add column if not exists source_type text not null default 'UNVERIFIED'
    check (source_type in ('LIVE_CAMERA', 'USB_CAMERA', 'UPLOADED_VIDEO', 'TEST_VIDEO', 'UNVERIFIED')),
  add column if not exists last_heartbeat timestamptz;

create index if not exists idx_cameras_org_id on public.cameras(organisation_id);

create table if not exists public.camera_calibrations (
  id uuid primary key default gen_random_uuid(),
  camera_id uuid not null references public.cameras(id) on delete cascade,
  calibration_version text not null,
  calibration_parameters jsonb not null default '{}'::jsonb,
  reference_points jsonb not null default '[]'::jsonb,
  coordinate_system text not null default 'image_pixels'
    check (coordinate_system in ('ground_plane_meters', 'image_pixels')),
  validation_status text not null default 'UNVALIDATED'
    check (validation_status in ('VALIDATED', 'PARTIAL', 'UNVALIDATED', 'INVALID')),
  reprojection_error_m double precision check (reprojection_error_m is null or reprojection_error_m >= 0),
  error_metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (camera_id, calibration_version)
);

create index if not exists idx_camera_calibrations_camera_id on public.camera_calibrations(camera_id);

alter table public.cameras
  add column if not exists active_calibration_id uuid references public.camera_calibrations(id) on delete set null;

alter table public.risk_events
  add column if not exists conflict_zone text,
  add column if not exists minimum_separation_m double precision check (minimum_separation_m is null or minimum_separation_m >= 0),
  add column if not exists risk_engine_version text not null default '1.0.0-draft',
  add column if not exists system_state text not null default 'ACTIVE'
    check (system_state in ('ACTIVE', 'DEGRADED'));

-- Enable RLS on new tables (anon explicitly revoked)
alter table public.organisations enable row level security;
alter table public.camera_calibrations enable row level security;

create policy "organisations_select_authenticated"
  on public.organisations for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "organisations_insert_admin"
  on public.organisations for insert
  to authenticated
  with check (suraksha_private.is_admin());

create policy "organisations_update_admin"
  on public.organisations for update
  to authenticated
  using (suraksha_private.is_admin())
  with check (suraksha_private.is_admin());

create policy "organisations_delete_admin"
  on public.organisations for delete
  to authenticated
  using (suraksha_private.is_admin());

create policy "calibrations_select_authenticated"
  on public.camera_calibrations for select
  to authenticated
  using ((select auth.uid()) is not null);

create policy "calibrations_insert_officers"
  on public.camera_calibrations for insert
  to authenticated
  with check (suraksha_private.is_officer_or_above() and created_by = (select auth.uid()));

create policy "calibrations_update_officers"
  on public.camera_calibrations for update
  to authenticated
  using (suraksha_private.is_officer_or_above())
  with check (suraksha_private.is_officer_or_above());

create policy "calibrations_delete_admin"
  on public.camera_calibrations for delete
  to authenticated
  using (suraksha_private.is_admin());

grant select, insert, update, delete on public.organisations, public.camera_calibrations to authenticated;
revoke all on public.organisations, public.camera_calibrations from anon;
