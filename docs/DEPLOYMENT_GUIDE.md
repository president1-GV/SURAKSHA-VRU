# Deployment Guide & Production Readiness — SURAKSHA-VRU

## 1. Supabase Setup (Already Applied to `vajbplvyvnimwnbwcpyr`)

- Migrations applied:
  - `20261224173958_suraksha_vru_core_schema.sql`
  - `20261224175000_harden_rls_policies.sql`
- **Remaining Edge Function deployment:**
  ```bash
  npx supabase functions deploy health --no-verify-jwt
  npx supabase functions deploy ingest-risk-event --no-verify-jwt
  npx supabase functions deploy review-incident
  ```
- **Assigning operational roles (Admin only, server-side):** Update `auth.users.raw_app_meta_data` (`{"role": "SAFETY_OFFICER"}`) via Supabase Dashboard or Admin API. Never rely on `user_metadata`.

## 2. Frontend Deployment (Next.js 16 — `suraksha-app/`)

Set root directory to `suraksha-app` on Vercel (or compatible Node 22+ host) and configure:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CV_SERVICE_URL` *(optional, only when `cv-engine` FastAPI service is deployed)*

## 3. Python CV Service (`cv-engine/`)

Do **not** deploy continuous YOLO video inference into serverless Edge Functions. Host `cv-engine/` on a persistent CPU/GPU container with:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` *(server-only, never public)*
- Licensed YOLO weights (e.g., ITD v1.2 — review CC BY-NC 4.0 terms before non-research/commercial use).

## 4. Production Readiness Verdict

**Status: PARTIALLY WORKING (Prototype Ready, Pilot Pending)**

- **Ready now:** Remote Supabase schema/RLS/Storage/Realtime, Python TTC/PET/risk engine + unit tests, Next.js public portal/Auth/Dashboard/Sandbox/Leaflet map.
- **Required before live deployment:** Rotate exposed `sbp_...` token, deploy Edge Functions, set `SUPABASE_SECRET_KEY` locally/server-side, deploy `suraksha-app/` and verify live HTTPS URL, install CV dependencies + licensed weights, obtain written site permissions and safety review, connect & bench-test warning hardware.
