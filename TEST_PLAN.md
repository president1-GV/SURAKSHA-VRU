# Test Plan — SURAKASHA-VRU

## 1. Automated Unit Tests (Python `cv-engine/`)
- 2D TTC calculation: converging crossing, parallel non-conflicting, diverging paths, uncalibrated image space, non-finite inputs.
- PET calculation: valid occupancy windows, missing timestamps, exit before entry, polygon ray-casting, capped completed events, stale active-entry pruning.
- Tracking & calibration: out-of-order/duplicate timestamps, non-finite observations, negative track age (future timestamp), stale tracks, <4 or mismatched homography points.
- Risk Engine: `HIGH`/`MEDIUM`/`LOW`/`UNKNOWN` classification, low-confidence `DEGRADED` suppression, alert cooldown deduplication, configurable `auto_rickshaw` class registration, non-VRU vehicle exclusion.
- Supabase bridge: unconfigured `NOT_CONFIGURED` truthfulness, insecure non-local `http://` URL rejection, capability truthfulness when weights missing.

## 2. Static Analysis & Build Verification (`suraksha-app/`)
- ESLint (`npm run lint`) — zero errors/warnings.
- TypeScript strict check (`npx tsc --noEmit`) — zero errors.
- Next.js 16 production build (`npm run build`) — all routes compiled.
- Dependency security audit (`npm audit --audit-level=high`).

## 3. Local & Live HTTP / Security Smoke Tests
- Verify HTTP `200` and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `HSTS`, `CSP`) on public & auth routes.
- Verify `/api/health` reports accurate boolean flags without leaking secrets.
- Verify unauthenticated `/dashboard` redirects (`HTTP 307`) to `/auth/login?next=%2Fdashboard`.
- Verify `/auth/login?error=auth_callback_failed` renders the error banner cleanly.
- Verify live Supabase Auth health (`HTTP 200`), anonymous REST block (`HTTP 401`), Edge Function `/functions/v1/health` (`HTTP 200`), and Edge Function negative auth tests (`HTTP 401` on missing/invalid keys).

## 4. Scenario Tests Requiring External Assets / Credentials (Tracked as UNVERIFIED / BLOCKED)
- Daylight / night / rain / dense traffic / occlusion real video evaluation (requires licensed YOLO weights + authorized Indian road video).
- Authenticated browser E2E flow: signup/login → upload video → review incident → update password → export CSV (requires test account session).
- Hardware delivery & acknowledgement test (requires physical LED/buzzer/MCU beacon).
- Edge Function live validation tests after redeploying hardened `ingest-risk-event` and `review-incident`.
