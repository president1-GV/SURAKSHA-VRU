# System Audit — SURAKASHA-VRU

**Audit Date:** 2026-12-25  
**Workspace:** `c:\Users\VarunHarvard 1\Downloads\Road safety protecting Billion-dollar project`  
**Repository:** `https://github.com/president1-GV/SURAKSHA-VRU`  
**Active Branch:** `feature/suraksha-vru-full-stack`  
**Supabase Project:** `vajbplvyvnimwnbwcpyr` (`https://vajbplvyvnimwnbwcpyr.supabase.co`)  
**Live Frontend URL:** `https://suraksha-vru.vercel.app`

> **Note:** Earlier reports under `docs/` were stale and stated that Edge Functions were not deployed, no live Vercel URL existed, and `SUPABASE_SECRET_KEY` was blank. Direct live verification during this audit confirmed all three are now active/configured.

## Feature & Component Classification

| Component | Status | Verified Evidence |
|---|---|---|
| Research PDFs & HTML libraries (`SafeCross-AI-Research-Report.*`, `SURAKSHA-VRU-Research-Library.*`, `safecross-dashboard/index.html`) | WORKING | Present and preserved untouched in repository root |
| Next.js 16 public portal (`/`, `/technology`, `/research`, `/privacy`, `/terms`) | WORKING | Live `HTTP 200` on `https://suraksha-vru.vercel.app` with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `HSTS` |
| Auth pages (`/auth/login`, `/auth/signup`, `/auth/forgot-password`, `/auth/callback`) | PARTIALLY WORKING | Live `HTTP 200`; **BUG-003**: password reset target `/dashboard/settings` lacks a password update form; **BUG-006**: `/auth/login` ignores `?next=` and `?error=` query params |
| Protected dashboard guard (`/dashboard` via `src/proxy.ts` + `dashboard/layout.tsx`) | WORKING | Live `https://suraksha-vru.vercel.app/dashboard` returns `HTTP 307` when unauthenticated; **BUG-006**: middleware should fail closed if env vars are missing |
| Dashboard shell & mobile navigation | PARTIALLY WORKING | Desktop sidebar works; mobile (`< md`) has no navigation drawer/menu to switch dashboard pages |
| Overview dashboard (`/dashboard`) | PARTIALLY WORKING | Real Supabase queries + Realtime; **BUG-007**: discards `incidents` count query and relies on client-side array counting capped by PostgREST 1,000-row limit |
| Live monitoring (`/dashboard/live`) | PARTIALLY WORKING | Opt-in browser webcam preview + Realtime events; `sourceMode` selector does not alter behavior or filter events, and restarting webcam leaks prior MediaStream tracks |
| Camera registry (`/dashboard/cameras`) | PARTIALLY WORKING | Reads/inserts with RLS and truthful `UNVERIFIED`/`UNCALIBRATED_IMAGE_SPACE` defaults; missing lat/lng range validation and calibration update UX |
| Video upload & queue (`/dashboard/videos`) | PARTIALLY WORKING | Private Storage upload + DB record; **BUG-007**: orphaned Storage file on DB insert failure, ignored `processing_jobs` insert error, no zero-byte check |
| Risk events & explanations (`/dashboard/risk-events`) | WORKING | Real Supabase query, level filter, Realtime updates, detailed evidence/limitations panel |
| Incident review (`/dashboard/incidents`) | PARTIALLY WORKING | **BUG-007**: ignores errors on `risk_events.update()` and `audit_logs.insert()`, and renders `RiskBadge` (`HIGH`/`LOW`/`MEDIUM`) instead of the actual `review_status` |
| Hotspot map (`/dashboard/hotspots`) | PARTIALLY WORKING | Leaflet + OpenStreetMap renders geocoded cameras; queries raw `cameras` instead of `v_location_risk_summary` (missing real vs demo event counts) |
| Historical analytics (`/dashboard/analytics`) | PARTIALLY WORKING | Real Supabase queries; silently truncates at 1,000 rows and combines `REAL` + `SIMULATED/DEMO` counts in the same bar chart without a filter |
| Reports & CSV export (`/dashboard/reports`) | PARTIALLY WORKING | Formula-injection-safe CSV export; missing loading state, mode filter, and 500-row truncation warning |
| Alert devices (`/dashboard/devices`) | PARTIALLY WORKING | Reads `devices` and `alerts` truthfully; missing loading state and device registration form |
| TTC Sandbox (`/dashboard/sandbox`) | WORKING | Clearly labeled `SIMULATED` 2D constant-velocity calculator mirroring Python engine |
| System health (`/dashboard/health`, `/api/health`) | PARTIALLY WORKING | Live `/api/health` returns `200` (`supabase_configured: true`, `cv_service_configured: false`); dashboard health page does not check live Edge Function `/functions/v1/health` |
| Account settings (`/dashboard/settings`) | PARTIALLY WORKING | Profile display name update works; **BUG-003**: missing password update form for recovery flow |
| Error boundaries & 404 | NOT IMPLEMENTED | Missing `src/app/error.tsx`, `src/app/dashboard/error.tsx`, and `src/app/not-found.tsx` |
| Python CV/Risk Engine (`cv-engine/cv_engine/`) | WORKING | 25/25 unit tests pass in `0.332s` (includes `orchestrator.py`, `video_quality.py`, `demo_scenarios.py`, `conflict_zone.py`, `ttc_pet.py`, `risk_engine.py`, `supabase_bridge.py`) |
| Python FastAPI wrapper (`cv-engine/api.py`) | FIXED (code) / UNVERIFIED (runtime) | Fixed global `engine.config.processing_mode` race, added Pydantic validation, `CV_API_KEY`, CORS, global error handler; syntax verified via `py_compile` |
| CV Docker packaging (`cv-engine/Dockerfile`) | FIXED (code) | Added `.dockerignore` (prevents `.env` leak), non-root user, and `HEALTHCHECK` |
| Live YOLO + ByteTrack video inference | NOT CONFIGURED | `opencv-python-headless` and `numpy` **are installed** locally; `ultralytics` and licensed YOLO weights are **not installed** |
| Supabase PostgreSQL schema & RLS (`vajbplvyvnimwnbwcpyr`) | WORKING | 3 migrations applied; `anon` REST query to `/rest/v1/cameras` returns `HTTP 401`; Auth health returns `HTTP 200` (`GoTrue v2.200.0`) |
| Supabase Edge Functions (`health`, `ingest-risk-event`, `review-incident`) | WORKING (NEEDS HARDENING) | Live `health` returns `HTTP 200`; `ingest-risk-event` and `review-incident` reject missing/invalid keys with `HTTP 401`; **BUG-005**: validation/idempotency-race/error-handling improvements needed |
| Physical alert hardware (LED/buzzer/voice) | NOT CONFIGURED | Truthful `PENDING`/`UNACKNOWLEDGED` lifecycle implemented; no hardware connected |
| Real-world field evaluation | UNVERIFIED | No real-world road dataset evaluation or pilot field study completed |
| Authenticated browser E2E flow | UNVERIFIED | Requires test user credentials in browser/Playwright session |

## Preserved Assets & Constraints

- Zero existing user records or database tables deleted.
- Existing Next.js + Supabase + Python `cv-engine` architecture retained (no competing backend or duplicate auth provider added).
- `npm audit --audit-level=high` confirmed **0 vulnerabilities**.
- Zero `.env` or secret files tracked in Git.
