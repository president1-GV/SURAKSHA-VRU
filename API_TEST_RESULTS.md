# API Test Results — SURAKASHA-VRU

**Date:** 2026-12-25

| Service | Method & Endpoint | Auth | Result | Evidence |
|---|---|---|---|---|
| Next.js (Vercel live) | `GET https://suraksha-vru.vercel.app/api/health` | Public | PASS (`200`) | `{"status":"ok","service":"suraksha-vru-web","supabase_configured":true,"cv_service_configured":false}` |
| Next.js (local prod) | `GET http://127.0.0.1:3012/api/health` | Public | PASS (`200`) | `supabase_configured: true`, `cv_service_configured: false`, no secrets leaked |
| Supabase Auth (live) | `GET /auth/v1/health` | `apikey: publishable` | PASS (`200`) | `GoTrue v2.200.0` |
| Supabase PostgREST (live) | `GET /rest/v1/cameras?select=*` | None (anon) | PASS (`401`) | Blocked by RLS + `revoke all from anon` |
| Edge Function (live) | `GET /functions/v1/health` | `auth: 'none'` | PASS (`200`) | `{"status":"ok","service":"suraksha-vru-edge"}` |
| Edge Function (live) | `POST /functions/v1/ingest-risk-event` | None | PASS (`401`) | Unauthorized rejected |
| Edge Function (live) | `POST /functions/v1/ingest-risk-event` | Invalid `apikey` | PASS (`401`) | Invalid secret key rejected |
| Edge Function (live) | `POST /functions/v1/review-incident` | None | PASS (`401`) | Unauthorized rejected |
| Edge Function (redeployed live) | `POST /functions/v1/ingest-risk-event` | Valid `apikey`, invalid `camera_id` UUID | **PASS (`400`)** | `{"error":"source_id, camera_id, and device_id must be valid UUIDs when provided"}` (zero records inserted) |
| Edge Function (redeployed live) | `POST /functions/v1/review-incident` | None | **PASS (`401`)** | Deployed cleanly (`DEPLOY_REVIEW=0`); unauthorized rejected |
| Python CV API (`cv-engine/api.py`) | `GET /health`, `POST /analyze-tracks` | Optional `X-API-Key` | UNVERIFIED (runtime) | Syntax verified via `py_compile`; global race fixed; strict Pydantic validation added |
