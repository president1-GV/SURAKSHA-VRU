-- Additive migration: SURAKSHA-VRU Digital Twin simulation runs & events.
-- Reuses existing datasets, model_versions, risk_events & profiles tables without duplication.
-- Adheres to Supabase Postgres best practices: RLS enabled, anon revoked,
-- (select auth.uid()) initplan caching, explicit FK indexes, clear SIMULATION provenance.

-- 1. Simulation scenario catalog (S01-S15)
create table if not exists public.simulation_scenarios (
  id uuid primary key default gen_random_uuid(),
  scenario_id text not null unique,
  title text not null,
  description text not null,
  indian_context text,
  expected_incident_type text not null,
  expected_risk_state text not null
    check (expected_risk_state in ('NORMAL', 'CAUTION', 'HIGH_RISK', 'DEGRADED', 'UNKNOWN')),
  expected_alert_status text not null
    check (expected_alert_status in ('Generated', 'Suppressed', 'Failed', 'None')),
  default_params jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_simulation_scenarios_updated_at on public.simulation_scenarios;
create trigger trg_simulation_scenarios_updated_at
  before update on public.simulation_scenarios
  for each row execute function suraksha_private.touch_updated_at();

-- 2. Simulation runs (every Digital Twin execution tagged explicitly SIMULATION)
create table if not exists public.simulation_runs (
  id uuid primary key default gen_random_uuid(),
  run_code text not null unique,
  scenario_id text not null references public.simulation_scenarios(scenario_id) on delete restrict,
  engine_backend text not null
    check (engine_backend in ('SUMO_TRACI', 'PYTHON_PHYSICS_ENGINE', 'BROWSER_SIMULATION_ENGINE')),
  processing_mode text not null default 'SIMULATION'
    check (processing_mode = 'SIMULATION'),
  random_seed integer not null default 42,
  sim_duration_s double precision not null default 0 check (sim_duration_s >= 0),
  steps_executed integer not null default 0 check (steps_executed >= 0),
  highest_risk_state text not null default 'NORMAL'
    check (highest_risk_state in ('NORMAL', 'CAUTION', 'HIGH_RISK', 'DEGRADED', 'UNKNOWN')),
  conflict_events_count integer not null default 0 check (conflict_events_count >= 0),
  config jsonb not null default '{}'::jsonb,
  summary jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_simulation_runs_scenario_id on public.simulation_runs(scenario_id);
create index if not exists idx_simulation_runs_created_by on public.simulation_runs(created_by);
create index if not exists idx_simulation_runs_created_at on public.simulation_runs(created_at desc);

-- 3. Simulation events (kept separate from real public.risk_events!)
create table if not exists public.simulation_events (
  id uuid primary key default gen_random_uuid(),
  simulation_run_id uuid not null references public.simulation_runs(id) on delete cascade,
  sim_time_s double precision not null check (sim_time_s >= 0),
  incident_type text not null,
  risk_state text not null
    check (risk_state in ('NORMAL', 'CAUTION', 'HIGH_RISK', 'DEGRADED', 'UNKNOWN')),
  alert_status text not null
    check (alert_status in ('Generated', 'Suppressed', 'Failed', 'None')),
  ttc_seconds double precision,
  pet_seconds double precision,
  min_separation_m double precision,
  confidence double precision check (confidence is null or (confidence >= 0 and confidence <= 1)),
  involved_track_ids text[] not null default '{}',
  reason_codes text[] not null default '{}',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_simulation_events_run_id on public.simulation_events(simulation_run_id);

-- RLS enabled on all new tables; anon revoked
alter table public.simulation_scenarios enable row level security;
alter table public.simulation_runs enable row level security;
alter table public.simulation_events enable row level security;

drop policy if exists "sim_scenarios_select_auth" on public.simulation_scenarios;
drop policy if exists "sim_scenarios_write_admin" on public.simulation_scenarios;
drop policy if exists "sim_scenarios_update_admin" on public.simulation_scenarios;
drop policy if exists "sim_runs_select_auth" on public.simulation_runs;
drop policy if exists "sim_runs_insert_own" on public.simulation_runs;
drop policy if exists "sim_runs_delete_own_or_admin" on public.simulation_runs;
drop policy if exists "sim_events_select_auth" on public.simulation_events;
drop policy if exists "sim_events_insert_own_run" on public.simulation_events;

create policy "sim_scenarios_select_auth" on public.simulation_scenarios
  for select to authenticated using ((select auth.uid()) is not null);
create policy "sim_scenarios_write_admin" on public.simulation_scenarios
  for insert to authenticated with check (suraksha_private.is_admin());
create policy "sim_scenarios_update_admin" on public.simulation_scenarios
  for update to authenticated using (suraksha_private.is_admin()) with check (suraksha_private.is_admin());

create policy "sim_runs_select_auth" on public.simulation_runs
  for select to authenticated using ((select auth.uid()) is not null);
create policy "sim_runs_insert_own" on public.simulation_runs
  for insert to authenticated with check (created_by = (select auth.uid()) or suraksha_private.is_admin());
create policy "sim_runs_delete_own_or_admin" on public.simulation_runs
  for delete to authenticated using (created_by = (select auth.uid()) or suraksha_private.is_admin());

create policy "sim_events_select_auth" on public.simulation_events
  for select to authenticated using ((select auth.uid()) is not null);
create policy "sim_events_insert_own_run" on public.simulation_events
  for insert to authenticated with check (
    exists (
      select 1 from public.simulation_runs r
      where r.id = simulation_run_id
        and (r.created_by = (select auth.uid()) or suraksha_private.is_admin())
    )
  );

grant select, insert, update, delete on
  public.simulation_scenarios,
  public.simulation_runs,
  public.simulation_events
to authenticated;

revoke all on
  public.simulation_scenarios,
  public.simulation_runs,
  public.simulation_events
from anon;

-- Seed S01-S15 scenario catalog idempotently
insert into public.simulation_scenarios (scenario_id, title, description, indian_context, expected_incident_type, expected_risk_state, expected_alert_status)
values
  ('S01', 'S01 — Safe pedestrian crossing', 'Pedestrians cross during a clear signal gap well ahead of approaching vehicles.', 'Signalised urban pedestrian crossing', 'No active conflict', 'NORMAL', 'None'),
  ('S02', 'S02 — Approaching motorcycle and crossing pedestrian', 'Motorcycle approaches while pedestrian steps off kerb creating a developing interaction.', 'Semi-urban junction', 'Developing crossing interaction', 'CAUTION', 'None'),
  ('S03', 'S03 — Motorcycle yielding to pedestrian', 'Approaching two-wheeler yields ahead of the crosswalk for a pedestrian.', 'School zone crossing', 'Yielding observed (safe)', 'NORMAL', 'Suppressed'),
  ('S04', 'S04 — Potential crossing conflict', 'Converging motorcycle and crossing pedestrian trigger high-risk TTC/PET warning.', 'Urban market crossing', 'Pedestrian–motorcycle conflict', 'HIGH_RISK', 'Generated'),
  ('S05', 'S05 — Pedestrian partially occluded by a bus', 'Stopped bus at kerbside bus stop hides pedestrian stepping into motorcycle lane.', 'Bus-stop adjacent crossing', 'Occluded pedestrian–motorcycle conflict', 'HIGH_RISK', 'Generated'),
  ('S06', 'S06 — Dense mixed traffic', 'Simultaneous cars, motorcycles, auto-rickshaws, bus, bicycle, and pedestrians.', 'Peak-hour urban arterial', 'Multi-user crossing conflict', 'HIGH_RISK', 'Generated'),
  ('S07', 'S07 — Night-time visibility degradation', 'Low-light glare forces DEGRADED sensing state and warning suppression.', 'Unlit settlement crossing', 'Low-visibility degraded sensing', 'DEGRADED', 'Suppressed'),
  ('S08', 'S08 — Rain and reduced visibility', 'Monsoon spray and wet reflections reduce tracking confidence.', 'Monsoon urban crossing', 'Weather-degraded tracking uncertainty', 'DEGRADED', 'Suppressed'),
  ('S09', 'S09 — Multiple pedestrians crossing', 'Cluster of five pedestrians crossing from both kerbs while two-wheeler approaches.', 'School dismissal crowd', 'Pedestrian cluster–motorcycle conflict', 'HIGH_RISK', 'Generated'),
  ('S10', 'S10 — Motorcycle overtaking near crossing', 'Motorcycle swerves around auto-rickshaw right before crossing.', 'Unlaned overtaking zone', 'Overtaking motorcycle–pedestrian conflict', 'HIGH_RISK', 'Generated'),
  ('S11', 'S11 — Camera or sensor failure', 'Roadside camera feed lost; automated warnings suppressed.', 'Roadside RTSP fault', 'Camera / sensor failure', 'DEGRADED', 'Suppressed'),
  ('S12', 'S12 — Network interruption', 'Local inference active while cloud sync queues events offline.', 'Intermittent cellular backhaul', 'Pedestrian–motorcycle conflict (offline sync)', 'HIGH_RISK', 'Generated'),
  ('S13', 'S13 — Tracking ID switch', 'Simulated tracker ID reassignment tests track-continuity monitoring.', 'Brief occlusion ID switch', 'Tracking continuity degradation', 'CAUTION', 'Suppressed'),
  ('S14', 'S14 — False-positive suppression', 'Parallel sidewalk movement suppresses proximity-only false alert.', 'Crowded sidewalk', 'Safe parallel movement (suppressed)', 'NORMAL', 'Suppressed'),
  ('S15', 'S15 — Warning delivery failure', 'Genuine high-risk conflict detected while alert beacon reports timeout.', 'ESP32 beacon fault', 'Pedestrian–motorcycle conflict (alert fault)', 'HIGH_RISK', 'Failed')
on conflict (scenario_id) do nothing;
