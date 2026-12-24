# Test Results — SURAKASHA-VRU

**Date:** 2026-12-25

| Suite | Command / Check | Result | Actual Evidence |
|---|---|---|---|
| Python CV/Risk/Orchestrator/Quality/Dataset/Security unit tests | `cd cv-engine && python -m unittest discover -s tests -v` | **PASS (26/26)** | `Ran 26 tests in 0.752s — OK` |
| Python offline reproducible `SIMULATED` demo | `cd cv-engine && python run_demo.py` | **PASS** | `total_compute_ms: 0.818`, `opencv_installed: true`, `numpy_installed: true`, `ultralytics_installed: false` |
| Python FastAPI syntax check | `python -m py_compile cv-engine/api.py` | **PASS** | Exit code `0` (includes restored `/api/demo/*` & `/api/models`) |
| Next.js ESLint | `cd suraksha-app && npm run lint` | **PASS** | `LINT_EXIT=0` |
| Next.js TypeScript check | `cd suraksha-app && npx tsc --noEmit` | **PASS** | `TSC_EXIT=0` |
| Next.js 16 production build | `cd suraksha-app && npm run build` | **PASS** | `BUILD_EXIT=0` — **31/31 routes** compiled cleanly |
| Dependency audit | `cd suraksha-app && npm audit --audit-level=high` | **PASS** | `found 0 vulnerabilities` |
| Local production server smoke test | `next start -p 3012` → `/`, `/technology`, `/research`, `/privacy`, `/terms`, `/auth/*`, `/api/health` | **PASS** | All `HTTP 200` with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy` |
| Live Vercel production portal | `https://suraksha-vru.vercel.app` | **PASS (pre-fix deploy)** | Public & auth routes `HTTP 200`, `/api/health` `HTTP 200`, `/dashboard` `HTTP 307`; **new local fixes not yet pushed/redeployed** |
| Live Supabase Auth health | `GET /auth/v1/health` (publishable key) | **PASS** | `HTTP 200` (`GoTrue v2.200.0`) |
| Live Supabase anonymous REST block | `GET /rest/v1/cameras?select=*` (no JWT) | **PASS** | `HTTP 401` |
| Live Supabase Edge Function `health` | `GET /functions/v1/health` | **PASS** | `HTTP 200` (`{"status":"ok","service":"suraksha-vru-edge"}`) |
| Live Edge Function negative auth | `POST /functions/v1/ingest-risk-event` & `review-incident` (no key / bad key) | **PASS** | `HTTP 401` |
| FastAPI live runtime / container build test | `uvicorn api:app` / `docker build` | **NOT RUN** | FastAPI/Docker runtime test not executed in this pass |
| Authenticated browser E2E flow | Login, upload, review, password reset, CSV export | **UNVERIFIED** | Requires seeded test user session |
| Live YOLO + ByteTrack video inference | — | **NOT CONFIGURED** | `ultralytics` and licensed weights missing |
| Physical alert hardware test | — | **NOT CONFIGURED** | No physical LED/buzzer hardware connected |
| Real-world field evaluation | — | **UNVERIFIED** | Requires permissioned Indian road footage & exposure study |
