# SECURITY_REMEDIATION.md — Defensive Audit & Status

- **Audit Date:** 2026-12-25
- **Secrets Policy:** Zero secret values, tokens, keys, or passwords appear in this report.

## 1. Remediated & Verified Controls

| Control | Area | Status | Verification Evidence |
| --- | --- | --- | --- |
| Fail-closed dashboard auth middleware | `suraksha-app/src/lib/middleware.ts` | **VERIFIED** | Unauthenticated `/dashboard/*` redirects `307` → `/auth/login?next=...` |
| Authenticated CV API proxy | `suraksha-app/src/app/api/cv/analyze/route.ts` | **VERIFIED** | Requires Supabase JWT (`getClaims()`), `application/json`, `<=256KB`, `15s` timeout, fixed `/analyze-tracks` path (SSRF-safe), server-only `CV_API_KEY`. Live unauth GET & POST returned `401` |
| Railway API key auth guard | `cv-engine/api.py` | **VERIFIED** | `GET /health` → `auth_key_enabled: true`; unauthenticated `POST /analyze-tracks` → `401` |
| Restricted CORS on Railway | `cv-engine/api.py` + env `CV_CORS_ORIGINS` | **VERIFIED** | `Access-Control-Allow-Origin: https://suraksha-vru.vercel.app` |
| Safe evidence URL validation in replay modal | `suraksha-app/src/app/dashboard/risk-events/page.tsx` | **IMPLEMENTED** | `isSafeEvidenceUrl()` allows only `/pipeline/` or `http(s):` URLs (blocks `javascript:` / `data:`) |
| CSV formula-injection neutralization | `suraksha-app/src/app/dashboard/risk-events/page.tsx` | **IMPLEMENTED** | Prefixes `=`, `+`, `-`, `@`, `\t`, `\r` cells with `'` |
| Security HTTP headers (CSP, HSTS, XFO, XCTO, Referrer) | `suraksha-app/next.config.ts` | **VERIFIED** | Confirmed live on `https://suraksha-vru.vercel.app/api/health` |
| Non-root hardened Docker image & `.dockerignore` | `cv-engine/Dockerfile`, `.dockerignore` | **VERIFIED** | Builds cleanly on Railway (`SUCCESS`); `.env*` excluded; duplicate `COPY` removed |
| Server-side Edge Function hardening | `supabase/functions/*` | **VERIFIED** | `health=200`, `ingest-risk-event` & `review-incident` reject unauthenticated calls (`401`) |
| Windows clipboard hygiene | Local workstation | **VERIFIED** | Cleared and confirmed empty (`CLIPBOARD_CONFIRMED_EMPTY`) |

## 2. Open Security Actions (Owner-Required)

| Priority | Action | Why Open |
| --- | --- | --- |
| **P0** | **Revoke exposed classic Supabase PAT (`sbp_...`)** | Previously pasted in chat; deleting from git does NOT revoke a token. Owner must delete it at `https://supabase.com/dashboard/account/tokens`. |
| **P0** | **Verify `CV_API_KEY` parity (Vercel ↔ Railway)** | Old clipboard key returned `401` on Railway; both platforms hide secret values. Copy Railway's exact key into Vercel, redeploy, and test signed-in `POST /api/cv/analyze` (`200` = match, `502` = mismatch). |
| **P1** | **Automate cross-org RLS isolation tests** | Migration `20261225180000_multi_tenant_org_rls.sql` is in repo; automated two-user/two-org test suite should run against staging. |
| **P1** | **API rate limiting & upload malware/codec checks** | Add edge/WAF rate limiting on `/api/cv/analyze` and Railway mutating routes before public pilot traffic. |
| **P2** | **DPDP Act 2023 privacy review & face/plate blurring validation** | Review retention policies, signage notices, and validate automated face/number-plate blurring on Indian street footage before recording public roads. |
