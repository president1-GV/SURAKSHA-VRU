# Test Results — SURAKSHA-VRU

**Date:** 2026-12-25

| Suite | Command / Check | Result | Actual Evidence |
|---|---|---|---|
| Python CV, TTC/PET, Conflict Zone, Security & Bridge unit tests | `cd cv-engine && python -m unittest discover -s tests -v` | **PASS (17/17)** | `Ran 17 tests in 0.003s — OK` |
| Python offline reproducible `SIMULATED` demo | `cd cv-engine && python run_demo.py` | **PASS** | `total_compute_ms: 0.547`, converging crossing `ttc_seconds=0.312`, `pet_seconds=0.9`, `risk_score=96.1`, `HIGH` |
| Next.js `npm audit --audit-level=high` | `cd suraksha-app && npm audit --audit-level=high` | **PASS** | `found 0 vulnerabilities` |
| Next.js ESLint | `cd suraksha-app && npm run lint` | **PASS** | `LINT_EXIT=0` (0 errors, 0 warnings) |
| Next.js 16 production build & TS check | `cd suraksha-app && npm run build` | **PASS** | `BUILD_EXIT=0` — 26 routes compiled cleanly with security headers |
| Live local server HTTP & security headers smoke test | `next start -p 3011` → `GET /, /technology, /research, /privacy, /terms, /auth/login, /api/health` | **PASS** | All returned `200`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`; `/api/health` returned `supabase_configured: true, cv_service_configured: false` |
| Unauthenticated `/dashboard` redirect guard | `next start -p 3011` → `GET /dashboard` | **PASS** | `HTTP 307 Location: /auth/login?next=%2Fdashboard` |
| Live Supabase Auth health | `GET /auth/v1/health` (`vajbplvyvnimwnbwcpyr`) | **PASS** | `HTTP 200` (`GoTrue v2.200.0`) |
| Live Supabase anonymous REST block (RLS check) | `GET /rest/v1/cameras?select=*` (no JWT) | **PASS** | `HTTP 401` (anonymous read blocked cleanly) |
| Supabase migrations & advisors | `npx supabase db push --remote` + `db advisors --remote` | **PASS** | 3 migrations applied, 13 RLS tables, 0 warnings on our tables/policies/views (2 pre-existing platform WARNs on `public.rls_auto_enable()`) |
| Edge Function live invocation tests | — | **NOT RUN** | Remote deploy awaiting `--yes` confirmation |
| Live YOLO + ByteTrack video inference | — | **NOT RUN** | Optional OpenCV/Ultralytics + licensed weights missing |
| Authenticated E2E browser login/upload flow | — | **NOT RUN** | Requires seeded test user & deployed HTTPS URL |
| Physical warning beacon delivery test | — | **NOT RUN** | No hardware connected |
| Real-world field evaluation | — | **NOT RUN** | Requires written site permission & exposure study |
