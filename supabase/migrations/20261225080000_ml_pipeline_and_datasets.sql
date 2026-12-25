-- Additive migration: ML dataset pipeline, training experiments, model registry & system health.
-- Adheres to Supabase Postgres best practices: RLS on every table, anon revoked,
-- (select auth.uid()) initplan caching, explicit FK indexes, zero raw frame blobs in SQL.

-- 1. Datasets catalog
create table if not exists public.datasets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  institution text,
  source_url text not null,
  license_info text,
  source_category text not null default 'RESEARCH_DATASET'
    check (source_category in ('RESEARCH_DATASET', 'RECORDED_VIDEO', 'AUTHORIZED_CCTV', 'LIVE_CAMERA')),
  download_status text not null default 'CATALOGED_ONLY'
    check (download_status in ('CATALOGED_ONLY', 'DOWNLOADING', 'DOWNLOADED_SUBSET', 'PARTIAL_SAMPLE_REPO_DOWNLOADED', 'MANUAL_ACCESS_REQUIRED', 'FAILED')),
  extraction_status text not null default 'NOT_EXTRACTED'
    check (extraction_status in ('NOT_EXTRACTED', 'EXTRACTED', 'READY_DIRECT_MP4', 'FAILED')),
  total_bytes bigint not null default 0 check (total_bytes >= 0),
  image_count integer not null default 0 check (image_count >= 0),
  video_count integer not null default 0 check (video_count >= 0),
  annotation_count integer not null default 0 check (annotation_count >= 0),
  annotation_format text,
  available_classes text[] not null default '{}',
  metadata jsonb not null default '{}'::jsonb,
  last_verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_datasets_updated_at on public.datasets;
create trigger trg_datasets_updated_at
  before update on public.datasets
  for each row execute function suraksha_private.touch_updated_at();

-- 2. Dataset versions (reproducible splits)
create table if not exists public.dataset_versions (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid references public.datasets(id) on delete set null,
  version_tag text not null unique,
  random_seed integer not null default 42,
  train_count integer not null default 0 check (train_count >= 0),
  val_count integer not null default 0 check (val_count >= 0),
  test_count integer not null default 0 check (test_count >= 0),
  total_boxes integer not null default 0 check (total_boxes >= 0),
  leakage_check_passed boolean not null default false,
  class_mapping jsonb not null default '{}'::jsonb,
  split_manifest jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_dataset_versions_dataset_id on public.dataset_versions(dataset_id);

-- 3. Dataset download jobs
create table if not exists public.dataset_download_jobs (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  job_status text not null default 'PENDING'
    check (job_status in ('PENDING', 'RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED')),
  bytes_downloaded bigint not null default 0 check (bytes_downloaded >= 0),
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_dataset_download_jobs_dataset_id on public.dataset_download_jobs(dataset_id);

-- 4. Model versions (registry)
create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  model_name text not null,
  version_tag text not null unique,
  architecture text not null,
  base_weights text,
  weights_sha256 text,
  model_size_mb double precision check (model_size_mb is null or model_size_mb >= 0),
  license_info text,
  approval_status text not null default 'PENDING_HUMAN_REVIEW'
    check (approval_status in ('BASELINE', 'TRAINING', 'PENDING_HUMAN_REVIEW', 'APPROVED', 'ARCHIVED', 'REJECTED')),
  dataset_version_id uuid references public.dataset_versions(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_model_versions_dataset_version_id on public.model_versions(dataset_version_id);

drop trigger if exists trg_model_versions_updated_at on public.model_versions;
create trigger trg_model_versions_updated_at
  before update on public.model_versions
  for each row execute function suraksha_private.touch_updated_at();

-- 5. Training jobs
create table if not exists public.training_jobs (
  id uuid primary key default gen_random_uuid(),
  run_name text not null unique,
  dataset_version_id uuid references public.dataset_versions(id) on delete set null,
  model_version_id uuid references public.model_versions(id) on delete set null,
  job_status text not null default 'QUEUED'
    check (job_status in ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  current_epoch integer not null default 0 check (current_epoch >= 0),
  total_epochs integer not null default 1 check (total_epochs > 0),
  imgsz integer not null default 416 check (imgsz > 0),
  batch_size integer not null default 8 check (batch_size > 0),
  hardware_info jsonb not null default '{}'::jsonb,
  training_config jsonb not null default '{}'::jsonb,
  duration_s double precision check (duration_s is null or duration_s >= 0),
  started_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz
);

create index if not exists idx_training_jobs_dataset_version_id on public.training_jobs(dataset_version_id);
create index if not exists idx_training_jobs_model_version_id on public.training_jobs(model_version_id);
create index if not exists idx_training_jobs_started_by on public.training_jobs(started_by);

-- 6. Training epoch metrics
create table if not exists public.training_metrics (
  id uuid primary key default gen_random_uuid(),
  training_job_id uuid not null references public.training_jobs(id) on delete cascade,
  epoch integer not null check (epoch >= 0),
  train_box_loss double precision,
  train_cls_loss double precision,
  train_dfl_loss double precision,
  val_box_loss double precision,
  val_cls_loss double precision,
  val_dfl_loss double precision,
  precision_b double precision,
  recall_b double precision,
  map50 double precision,
  map50_95 double precision,
  created_at timestamptz not null default timezone('utc', now()),
  unique (training_job_id, epoch)
);

create index if not exists idx_training_metrics_job_id on public.training_metrics(training_job_id);

-- 7. Model evaluations (held-out test results)
create table if not exists public.model_evaluations (
  id uuid primary key default gen_random_uuid(),
  model_version_id uuid not null references public.model_versions(id) on delete cascade,
  dataset_version_id uuid references public.dataset_versions(id) on delete set null,
  split_name text not null default 'test',
  test_image_count integer not null default 0 check (test_image_count >= 0),
  precision_micro double precision,
  recall_micro double precision,
  f1_micro double precision,
  map50_native double precision,
  map50_95_native double precision,
  avg_latency_ms double precision,
  fps double precision,
  per_class_metrics jsonb not null default '{}'::jsonb,
  evaluated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_model_evaluations_model_version_id on public.model_evaluations(model_version_id);
create index if not exists idx_model_evaluations_dataset_version_id on public.model_evaluations(dataset_version_id);

-- 8. System health heartbeats
create table if not exists public.system_health (
  id uuid primary key default gen_random_uuid(),
  service_name text not null,
  status text not null check (status in ('ONLINE', 'DEGRADED', 'OFFLINE', 'UNKNOWN')),
  details jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_system_health_service_time on public.system_health(service_name, recorded_at desc);

-- Enable RLS on all new tables and revoke anon
alter table public.datasets enable row level security;
alter table public.dataset_versions enable row level security;
alter table public.dataset_download_jobs enable row level security;
alter table public.model_versions enable row level security;
alter table public.training_jobs enable row level security;
alter table public.training_metrics enable row level security;
alter table public.model_evaluations enable row level security;
alter table public.system_health enable row level security;

-- Authenticated read access; admin/officer write access (single policy per action)
drop policy if exists "datasets_select_auth" on public.datasets;
drop policy if exists "datasets_write_admin" on public.datasets;
drop policy if exists "datasets_update_admin" on public.datasets;
drop policy if exists "datasets_delete_admin" on public.datasets;
drop policy if exists "dataset_versions_select_auth" on public.dataset_versions;
drop policy if exists "dataset_versions_insert_admin" on public.dataset_versions;
drop policy if exists "dataset_download_jobs_select_auth" on public.dataset_download_jobs;
drop policy if exists "dataset_download_jobs_insert_ops" on public.dataset_download_jobs;
drop policy if exists "model_versions_select_auth" on public.model_versions;
drop policy if exists "model_versions_insert_admin" on public.model_versions;
drop policy if exists "model_versions_update_admin" on public.model_versions;
drop policy if exists "training_jobs_select_auth" on public.training_jobs;
drop policy if exists "training_jobs_insert_admin" on public.training_jobs;
drop policy if exists "training_jobs_update_admin" on public.training_jobs;
drop policy if exists "training_metrics_select_auth" on public.training_metrics;
drop policy if exists "training_metrics_insert_admin" on public.training_metrics;
drop policy if exists "model_evaluations_select_auth" on public.model_evaluations;
drop policy if exists "model_evaluations_insert_admin" on public.model_evaluations;
drop policy if exists "system_health_select_auth" on public.system_health;
drop policy if exists "system_health_insert_admin" on public.system_health;

create policy "datasets_select_auth" on public.datasets for select to authenticated using ((select auth.uid()) is not null);
create policy "datasets_write_admin" on public.datasets for insert to authenticated with check (suraksha_private.is_admin());
create policy "datasets_update_admin" on public.datasets for update to authenticated using (suraksha_private.is_admin()) with check (suraksha_private.is_admin());
create policy "datasets_delete_admin" on public.datasets for delete to authenticated using (suraksha_private.is_admin());

create policy "dataset_versions_select_auth" on public.dataset_versions for select to authenticated using ((select auth.uid()) is not null);
create policy "dataset_versions_insert_admin" on public.dataset_versions for insert to authenticated with check (suraksha_private.is_admin());

create policy "dataset_download_jobs_select_auth" on public.dataset_download_jobs for select to authenticated using ((select auth.uid()) is not null);
create policy "dataset_download_jobs_insert_ops" on public.dataset_download_jobs for insert to authenticated with check (suraksha_private.is_officer_or_above());

create policy "model_versions_select_auth" on public.model_versions for select to authenticated using ((select auth.uid()) is not null);
create policy "model_versions_insert_admin" on public.model_versions for insert to authenticated with check (suraksha_private.is_admin());
create policy "model_versions_update_admin" on public.model_versions for update to authenticated using (suraksha_private.is_admin()) with check (suraksha_private.is_admin());

create policy "training_jobs_select_auth" on public.training_jobs for select to authenticated using ((select auth.uid()) is not null);
create policy "training_jobs_insert_admin" on public.training_jobs for insert to authenticated with check (suraksha_private.is_admin());
create policy "training_jobs_update_admin" on public.training_jobs for update to authenticated using (suraksha_private.is_admin()) with check (suraksha_private.is_admin());

create policy "training_metrics_select_auth" on public.training_metrics for select to authenticated using ((select auth.uid()) is not null);
create policy "training_metrics_insert_admin" on public.training_metrics for insert to authenticated with check (suraksha_private.is_admin());

create policy "model_evaluations_select_auth" on public.model_evaluations for select to authenticated using ((select auth.uid()) is not null);
create policy "model_evaluations_insert_admin" on public.model_evaluations for insert to authenticated with check (suraksha_private.is_admin());

create policy "system_health_select_auth" on public.system_health for select to authenticated using ((select auth.uid()) is not null);
create policy "system_health_insert_admin" on public.system_health for insert to authenticated with check (suraksha_private.is_admin());

grant select, insert, update, delete on
  public.datasets,
  public.dataset_versions,
  public.dataset_download_jobs,
  public.model_versions,
  public.training_jobs,
  public.training_metrics,
  public.model_evaluations,
  public.system_health
to authenticated;

revoke all on
  public.datasets,
  public.dataset_versions,
  public.dataset_download_jobs,
  public.model_versions,
  public.training_jobs,
  public.training_metrics,
  public.model_evaluations,
  public.system_health
from anon;

-- Enable Realtime for training progress & dataset jobs
do $$
declare
  tbl text;
begin
  foreach tbl in array array['training_jobs', 'dataset_download_jobs', 'model_versions', 'system_health']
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
