# Database Schema & RLS Policies — SURAKSHA-VRU

**Project:** `vajbplvyvnimwnbwcpyr` (PostgreSQL `17.12.0.012`)  
**Migrations:**
1. `supabase/migrations/20261224173958_suraksha_vru_core_schema.sql`
2. `supabase/migrations/20261224175000_harden_rls_policies.sql`

## Tables (all in `public`, RLS enabled, `anon` revoked)

| Table | Purpose | Key Constraints |
|---|---|---|
| `profiles` | Synced user profile (auto-created by private trigger on `auth.users`) | `role` CHECK enum; `account_status` CHECK enum; self-update cannot alter `role` |
| `cameras` | Registered roadside camera sites | Optional lat/lng bounds CHECK; defaults `UNVERIFIED` / `UNCALIBRATED_IMAGE_SPACE` |
| `video_sources` | Metadata referencing private Storage videos | `source_type` CHECK; `file_size_bytes >= 0` |
| `processing_jobs` | CV job queue & status history | FK `source_id` (`ON DELETE CASCADE`) |
| `detections` | Frame-level object detections | `confidence` in `[0, 1]` |
| `trajectories` | Tracked positions, velocity & heading | `calibration_status` CHECK |
| `devices` | Warning hardware inventory & heartbeat | `device_status` defaults `DISCONNECTED` |
| `risk_events` | Core explainable conflict records | `risk_level`, `risk_score [0,100]`, `ttc_seconds >= 0`, `pet_seconds >= 0`, `processing_mode`, `idempotency_key UNIQUE` |
| `alerts` | Truthful warning delivery lifecycle | `delivery_status` defaults `PENDING`; `acknowledgement_status` defaults `UNACKNOWLEDGED` |
| `incidents` | Officer review records | FK `risk_event_id`, `reviewer_id` |
| `audit_logs` | Append-only audit trail | No `UPDATE`/`DELETE` policies for `authenticated` |

**View:** `public.v_location_risk_summary` (`WITH (security_invoker = true)`) — separates `real_event_count` from `demo_event_count`.

**Private schema:** `suraksha_private` (not exposed via PostgREST) holding `current_app_role()`, `is_admin()`, `is_officer_or_above()`, `can_review_incidents()`, `can_manage_operations()`, `touch_updated_at()`, and `handle_new_user()`.

## Authorization Matrix (Enforced by RLS & Edge Functions)

| Permission | SUPER_ADMIN / ADMIN | SAFETY_OFFICER | OPERATOR | ANALYST | VIEWER |
|---|---|---|---|---|---|
| View cameras, devices, risk events, alerts, incidents | Yes | Yes | Yes | Yes | Yes |
| Register / edit cameras & devices | Yes | Yes | No | No | No |
| Delete cameras | Yes | No | No | No | No |
| Upload videos & create processing jobs | Yes | Yes | Yes | No | No |
| Review incidents & update `risk_events.review_status` | Yes | Yes | No | Yes | No |
| Update alert delivery status | Yes | Yes | Yes | No | No |
| Read all `audit_logs` | Yes | Own only | Own only | Own only | Own only |
| Edit user roles (`app_metadata.role`) | Protected admin workflow | No | No | No | No |

## Private Storage Buckets

| Bucket | Public | Size Limit | Allowed MIME Types |
|---|---|---|---|
| `video-uploads` | `false` | 200 MB | `video/mp4`, `video/webm`, `video/quicktime` |
| `incident-evidence` | `false` | 25 MB | `image/jpeg`, `image/png`, `image/webp`, `video/mp4` |
| `safety-reports` | `false` | 25 MB | `application/pdf`, `text/csv`, `application/json` |

## Realtime Publication

Enabled for: `risk_events`, `alerts`, `incidents`, `processing_jobs`, `cameras` (RLS enforced per subscriber).
