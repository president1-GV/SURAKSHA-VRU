# Test Results — SURAKSHA-VRU

**Date:** 2026-12-25

| Suite | Command | Result | Evidence |
|---|---|---|---|
| Python CV, calibration, TTC/PET & Risk Engine unit tests | `cd cv-engine && python -m unittest discover -s tests -v` | **PASS (9/9)** | `Ran 9 tests in 0.003s — OK` (including symmetric pair fix, converging TTC, parallel non-conflict, diverging, uncalibrated `UNKNOWN`, low confidence `DEGRADED`, stale track, PET valid/missing/invalid, `auto_rickshaw` config extension, alert cooldown) |
| Next.js ESLint | `cd suraksha-app && npm run lint` | **PASS** | `LINT_EXIT=0` (0 errors, 0 warnings) |
| Next.js 16 production build & TypeScript check | `cd suraksha-app && npm run build` | **PASS** | `BUILD_EXIT=0` — 24 routes generated cleanly (`ƒ Proxy (Middleware)` active) |
| Supabase migration dry-run & push | `npx supabase db push --remote` | **PASS** | Applied `20261224173958_suraksha_vru_core_schema.sql` and `20261224175000_harden_rls_policies.sql` cleanly |
| Supabase database security/performance advisors | `npx supabase db advisors --remote` | **PASS (2 pre-existing platform WARNs)** | Zero warnings on our tables/policies/views; pre-existing `public.rls_auto_enable()` noted in `docs/SECURITY_AUDIT.md` |
| Edge Function live invocation tests | — | **NOT RUN** | Functions not yet deployed remotely |
| Live YOLO + ByteTrack video inference | — | **NOT RUN** | Optional OpenCV/Ultralytics dependencies and licensed weights not installed |
| Authenticated end-to-end browser test | — | **NOT RUN** | No live deployed URL or seeded test auth user configured |
| Physical alert hardware beacon test | — | **NOT RUN** | No hardware connected |
| Real-world field safety evaluation | — | **NOT RUN** | Requires written site permission, calibrated roadside camera, and exposure period |
