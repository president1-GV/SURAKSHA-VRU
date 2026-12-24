# System Audit — SURAKSHA-VRU

**Audit Date:** 2026-12-25  
**Repository:** `https://github.com/president1-GV/SURAKSHA-VRU`  
**Active Branch:** `feature/suraksha-vru-full-stack` (branched from `main`)  
**Supabase Project:** `SURAKSHA-VRU` (`vajbplvyvnimwnbwcpyr`, region `eu-west-1`, Postgres `17.12.0.012`)

## Component Status Classification

| Component | Status | Notes |
|---|---|---|
| Existing research PDFs & HTML libraries | WORKING | Preserved untouched (`SafeCross-AI-Research-Report.*`, `SURAKSHA-VRU-Research-Library.*`, `safecross-dashboard/index.html`) |
| Next.js 16 frontend (`suraksha-app/`) | WORKING | Public pages, Auth pages, Dashboard shell, 11 dashboard routes, build/lint verified |
| Supabase PostgreSQL schema & migrations | WORKING | 2 migrations pushed to remote `vajbplvyvnimwnbwcpyr` (`11` tables, `1` `security_invoker` view) |
| Supabase RLS & authorization | WORKING | Enabled on every `public` table; zero `multiple_permissive_policies` warnings |
| Supabase Storage buckets | WORKING | 3 private buckets (`video-uploads`, `incident-evidence`, `safety-reports`) with RLS |
| Supabase Realtime | WORKING | Publication configured for `risk_events`, `alerts`, `incidents`, `processing_jobs`, `cameras` |
| Supabase Edge Functions (`@supabase/server@1`) | PARTIALLY WORKING | Code authored in `supabase/functions/`; **not deployed** to remote yet (run `supabase functions deploy`) |
| Python TTC/PET & Risk Engine (`cv-engine/`) | WORKING | Stdlib geometry, calibration, trajectory, TTC/PET, explainable risk engine; 9/9 unit tests pass |
| Live YOLO + ByteTrack video inference | NOT CONFIGURED | Wrapper checks runtime cleanly; requires `opencv-python-headless`, `ultralytics`, and licensed weights |
| Physical alert hardware (LED/buzzer/voice) | NOT CONFIGURED | Schema & truthful delivery lifecycle implemented; no physical hardware connected |
| External deployment (Vercel / Cloud Run / CV host) | NOT CONFIGURED | No live deployed frontend URL exists yet; local production build verified |
| Authenticated E2E browser flow | NOT TESTED | Requires creating a test account in Supabase Auth (or disabling email confirmation for dev) |

## Confirmed Gaps & Root Causes

1. **Initial repo had only static files:** Root workspace contained PDFs/HTMLs with no `package.json`, backend, or CV engine. Resolved by creating `suraksha-app/`, `supabase/`, and `cv-engine/` cleanly alongside preserved research artifacts.
2. **Symmetric pair lookup bug in `cv-engine`:** `RiskEngine.assess_pair` originally checked only `(cat_a, cat_b)`. Caught by unit tests and fixed to check both `(cat_a, cat_b)` and `(cat_b, cat_a)`.
3. **RLS advisor `multiple_permissive_policies` warnings:** Caught by `supabase db advisors --remote` on `devices` (`SELECT`) and `profiles` (`UPDATE`). Fixed in migration `20261224175000_harden_rls_policies.sql`.
4. **Masked `SUPABASE_SECRET_KEY`:** Secret key was masked in chat; left blank in `.env` / `suraksha-app/.env.local` for local configuration.
5. **Pre-existing Supabase `public.rls_auto_enable()` function:** Platform-created `SECURITY DEFINER` function flagged as `WARN` by `supabase db advisors --remote`; documented in `docs/SECURITY_AUDIT.md`.
