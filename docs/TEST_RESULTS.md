# Test Results — SURAKSHA-VRU

**Date:** 2026-12-25

| Suite | Command / Check | Result | Actual Evidence |
|---|---|---|---|
| Python CV, TTC/PET, Conflict Zone, Video Quality, Orchestrator, 10 DEMO Scenarios & Security tests | `cd cv-engine && python -m unittest discover -s tests -v` | **PASS (21/21)** | `Ran 21 tests in 0.316s — OK` (caught & fixed `INSUFFICIENT_DATA` fallback bug in `orchestrator.py`) |
| Real OpenCV RANSAC homography calibration | `RoadPlaneCalibrator.from_correspondences(...)` (`opencv-python-headless 5.1.0.95`) | **PASS** | `CALIBRATED`, `reprojection_error_m = 0.0`, `(300, 400)` → `(5.0, 0.0, 'meters')` |
| Python FastAPI route check | `cv-engine/api.py` | **PASS** | `['/health', '/status', '/config/classes', '/analyze-tracks', '/api/demo/scenarios', '/api/demo/run', '/api/models']` |
| Next.js `npm audit --audit-level=high` | `cd suraksha-app && npm audit --audit-level=high` | **PASS** | `found 0 vulnerabilities` |
| Next.js ESLint | `cd suraksha-app && npm run lint` | **PASS** | `LINT_EXIT=0` (0 errors, 0 warnings) |
| Next.js 16 production build & TS check | `cd suraksha-app && npm run build` | **PASS** | `BUILD_EXIT=0` — **29 routes** compiled cleanly (added `/dashboard/demo`, `/dashboard/impact`, `/dashboard/models`) |
| Live Vercel HTTPS production (`https://suraksha-vru.vercel.app`) | `GET /, /technology, /research, /privacy, /terms, /auth/login, /api/health, /dashboard` | **PASS** | Public routes `200` (`XFO=DENY`, `XCTO=nosniff`); `/dashboard` → `307 /auth/login?next=%2Fdashboard` |
| Live Supabase Auth, RLS & Edge Functions (`vajbplvyvnimwnbwcpyr`) | Auth health, anon REST, 3 Edge Functions | **PASS** | Auth `200`, anon `/rest/v1/cameras` `401`, `health` `200`, unauth `ingest-risk-event` `401`, unauth `review-incident` `401`, Auth URLs set to `https://suraksha-vru.vercel.app` |
| Live YOLO + ByteTrack video inference | — | **NOT RUN** | Requires installing `ultralytics` + licensed YOLO weights |
| Authenticated E2E browser login/upload flow | — | **NOT RUN** | Requires seeded test user |
| Physical warning beacon delivery test | — | **NOT RUN** | No hardware connected |
| Real-world field evaluation | — | **NOT RUN** | Requires written site permission & exposure study |
