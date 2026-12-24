# Deployment Audit — SURAKASHA-VRU

**Date:** 2026-12-25

## Verified Live Endpoints

| Component | URL / Target | Live Status | Notes |
|---|---|---|---|
| Frontend (Vercel) | `https://suraksha-vru.vercel.app` | **LIVE (`READY`, PR #4 `eb9a338` deployed)** | Deployment `dpl_HyyfNXXN2hkkc6oHJeDSa4jvboSo`: CSP, HSTS, `XFO=DENY`, `XCTO=nosniff`, `/api/health=200`, query-preserving `307` redirect, `404` verified live |
| Supabase Project | `vajbplvyvnimwnbwcpyr` (`https://vajbplvyvnimwnbwcpyr.supabase.co`) | **LIVE** | Auth health `HTTP 200` (`GoTrue v2.200.0`); anon REST `HTTP 401` |
| Supabase Edge Function `health` | `https://vajbplvyvnimwnbwcpyr.supabase.co/functions/v1/health` | **LIVE (`HTTP 200`)** | Verified live response |
| Supabase Edge Functions `ingest-risk-event`, `review-incident` | `https://vajbplvyvnimwnbwcpyr.supabase.co/functions/v1/...` | **LIVE (redeployed & verified)** | `ingest-risk-event` returns `401` unauth/bad-key and `400` on invalid UUID with valid secret key; `review-incident` returns `401` unauth |
| Python CV Service (`cv-engine/api.py`) | Not deployed | **NOT CONFIGURED** | `NEXT_PUBLIC_CV_SERVICE_URL` unset (`cv_service_configured: false`) |
| Warning Hardware | None connected | **NOT CONFIGURED** | Truthful `PENDING`/`UNACKNOWLEDGED` state only |

## Required Commands to Ship This Audit's Fixes

1. **Rotate classic Supabase PAT (`sbp_...`)** in Supabase Dashboard → Account Settings → Access Tokens.
2. **Commit & push repaired code** (review `supabase/config.jsonc` diff first so redirect URLs remain intended), letting Vercel redeploy `suraksha-app/`.
3. **Redeploy hardened Edge Functions:**
   ```bash
   npx supabase functions deploy health --no-verify-jwt
   npx supabase functions deploy ingest-risk-event --no-verify-jwt
   npx supabase functions deploy review-incident
   ```
4. **Optional CV service deployment:** Build `cv-engine/Dockerfile` (now protected by `.dockerignore` and running as non-root `appuser`), set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `CV_API_KEY` as container secrets, and set `NEXT_PUBLIC_CV_SERVICE_URL` on Vercel.
5. **Post-deploy verification:** Confirm live `/api/health`, `/dashboard` redirect preserving `?next=`, CSP header, password reset end-to-end, and Edge Function validation with an authenticated test account.
