# Implementation Plan — SURAKASHA-VRU Hardening & Bug Fixing

## Execution Order

1. **Critical CV Engine & Container Security (`cv-engine/`)**
   - Add `cv-engine/.dockerignore` preventing `.env*` secrets from entering Docker builds.
   - Harden `cv-engine/Dockerfile` (non-root user, `HEALTHCHECK`, pinned copy).
   - Fix `cv-engine/api.py`: remove global `engine.config.processing_mode` mutation (use per-request engine config copy), add strict Pydantic `Literal`/finite-float/max-list validation, optional constant-time `CV_API_KEY` header gate (`X-API-Key`), configurable CORS (`CV_CORS_ORIGINS`), and global exception handler.
   - Fix `cv-engine/cv_engine/` edge cases & memory leaks:
     - `ttc_pet.py`: reject non-finite coordinates/velocities (`math.isfinite`).
     - `trajectory.py`: reject negative track age (`now_s < latest.timestamp_s`) and compute `avg_conf` over consistent-unit observations.
     - `risk_engine.py`: prune expired `_last_alert_time` entries (no unbounded memory leak).
     - `conflict_zone.py`: cap `completed_events` via `max_completed_events` and add `prune_stale_entries()`.
     - `supabase_bridge.py`: enforce HTTPS URL scheme (allowing `http://localhost` / `http://127.0.0.1` for local dev), cap response read size, handle JSON parse errors safely.
   - Add comprehensive unit tests covering all new fixes (including FastAPI validation/concurrency/auth tests if FastAPI is installed, plus stdlib tests for all core fixes).

2. **Edge Functions Hardening (`supabase/functions/`)**
   - Harden `ingest-risk-event/index.ts`: UUID checks, ISO timestamp validation, array-element string checks, `alert_type` allow-list, `idempotency_key` length check, `23505` race handling returning HTTP `200 duplicate`, cooldown suppression check before creating `PENDING` alert, explicit logging/reporting of `alertError`, safe error messages.
   - Harden `review-incident/index.ts`: UUID validation, safe env check for `SUPABASE_URL`, use `ctx.supabase` for `risk_events` update (least privilege), explicit `audit_logged` status & error logging.

3. **Frontend Auth, Security & Dashboard Fixes (`suraksha-app/`)**
   - Add safe internal redirect helper (`src/lib/security.ts`) and reuse in `auth/callback/route.ts` and `auth/login/page.tsx`.
   - Harden `src/lib/middleware.ts` to fail closed if Supabase env vars missing and preserve query strings on `next`.
   - Fix `auth/login/page.tsx` to honor `?next=` and display `?error=` messages.
   - Fix `dashboard/settings/page.tsx` to add password update form (completing `/auth/forgot-password` recovery flow) + loading state.
   - Add baseline CSP header in `next.config.ts`.
   - Add `src/app/error.tsx`, `src/app/dashboard/error.tsx`, and `src/app/not-found.tsx`.
   - Add mobile navigation drawer to `components/dashboard-shell.tsx`.
   - Fix `dashboard/page.tsx` (exact server counts, include real `incidents` count), `dashboard/incidents/page.tsx` (surface all errors, render actual `review_status` badge), `dashboard/videos/page.tsx` (Storage rollback on DB error, check `processing_jobs` error, reject 0-byte files, reset input), `dashboard/analytics/page.tsx` (mode filter + truncation warning), `dashboard/reports/page.tsx` (mode filter + loading + truncation warning), `dashboard/hotspots/page.tsx` + `components/hotspot-map.tsx` (query `v_location_risk_summary`, safe DOM popups, risk-colored markers), `dashboard/cameras/page.tsx` (lat/lng validation), `dashboard/devices/page.tsx` (loading + device registration form defaulting to `DISCONNECTED`), `dashboard/live/page.tsx` (MediaStream cleanup, real error handling, honest mode state), `dashboard/health/page.tsx` (add Edge Function `/functions/v1/health` probe).

4. **Verification & Final Documentation**
   - Run full Python test suite + `run_demo.py`.
   - Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `npm audit --audit-level=high`.
   - Smoke-test local production build (`next start`) including routes, headers, `/api/health`, `/dashboard` redirect, and `/auth/login?error=...`.
   - Update `docs/` and write `BUG_FIX_LOG.md`, `TEST_PLAN.md`, `TEST_RESULTS.md`, `API_TEST_RESULTS.md`, `SECURITY_TEST_RESULTS.md`, `AI_MODEL_EVALUATION.md`, `DEPLOYMENT_AUDIT.md`, `PRODUCTION_READINESS.md`, `ENVIRONMENT_CONFIGURATION.md`.
   - Clearly document items requiring external credentials/hardware/consent (e.g., rotating pasted `sbp_...` token, redeploying hardened Edge Functions, pushing frontend to Vercel, installing YOLO weights, connecting physical hardware).
