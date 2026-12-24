# Integration Audit — SURAKSHA-VRU

**Date:** 2026-12-25

| Layer / Integration | Endpoint / Mechanism | Live Verification | Status |
|---|---|---|---|
| Public Web → Supabase Auth | `@supabase/ssr` → `vajbplvyvnimwnbwcpyr/auth/v1/health` | `HTTP 200` (`GoTrue v2.200.0`) | **WORKING** |
| Anonymous REST → `public.cameras` | `GET /rest/v1/cameras?select=*` (publishable key, no JWT) | `HTTP 401` (blocked cleanly by `revoke all from anon` + RLS) | **VERIFIED** |
| Next.js `src/proxy.ts` → `/dashboard` | Auth redirect guard for unauthenticated visitors | Verified live against local production server (`next start`) | **VERIFIED** *(see `docs/TEST_RESULTS.md`)* |
| Next.js `/api/health` | `GET /api/health` | Returns `supabase_configured: true`, `cv_service_configured: false` (no secrets) | **VERIFIED** |
| Next.js HTTP Security Headers | `next.config.ts` `headers()` | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` | **VERIFIED** |
| Next.js → Private Storage (`video-uploads`) | Supabase Storage RLS | Bucket created (`public = false`, 200 MB limit); authenticated upload not E2E tested yet | **PARTIALLY WORKING** |
| Next.js → Supabase Realtime | `postgres_changes` on `risk_events` | Publication enabled in DB; live insert E2E test pending | **PARTIALLY WORKING** |
| `cv-engine/` → `ingest-risk-event` Edge Function | `SupabaseIngestClient` (`apikey: SUPABASE_SECRET_KEY`) | Negative test confirms `NOT_CONFIGURED` never fakes delivery; remote deploy pending `--yes` | **BLOCKED (Deploy Consent)** |
| Physical Warning Hardware (LED/Buzzer) | `devices` + `alerts` lifecycle | No physical hardware connected; truthful `PENDING/UNACKNOWLEDGED` state | **NOT CONFIGURED** |
| Live YOLO + ByteTrack Inference | `cv-engine/cv_engine/pipeline.py` | Truthful capability check (`opencv`/`ultralytics`/weights missing) | **NOT CONFIGURED** |
