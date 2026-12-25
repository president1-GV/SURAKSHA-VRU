# Changelog — SURAKSHA-VRU

## 2026-12-25 (`feature/suraksha-vru-full-stack`)
- Added additive Supabase migration `20261224181000_orgs_and_calibrations.sql` (`organisations`, `camera_calibrations`, `conflict_zone`, `minimum_separation_m`, `system_state`, `risk_engine_version`).
- Added `cv-engine/cv_engine/conflict_zone.py` polygon occupancy tracker, `cv-engine/tests/test_conflict_zone.py`, and reproducible `cv-engine/run_demo.py` (`SIMULATED` offline benchmark).
- Added Next.js routes `/dashboard/live` (opt-in webcam preview + Realtime risk stream) and `/dashboard/analytics` (real DB distributions).
- Added `docs/PILOT_DEPLOYMENT.md`, `docs/DEMO_GUIDE_NOTES.md`, `docs/API_REFERENCE.md`, `docs/KNOWN_LIMITATIONS.md`, and `docs/CHANGELOG.md`.
- Earlier on same branch: core Supabase schema (`20261224173958`), RLS hardening (`20261224175000`), 3 `@supabase/server@1` Edge Functions, Python CV/TTC/PET/Risk Engine (fixed BUG-001 symmetric pair lookup), Next.js 16 portal/Auth/dashboard/Leaflet map/TTC sandbox, research traceability, security/system audits, updated `README.md`.
