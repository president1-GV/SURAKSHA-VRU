# Security Test Results — SURAKASHA-VRU

**Date:** 2026-12-25

| Control / Test | Target | Result | Evidence |
|---|---|---|---|
| Secret tracking check | Git index (`git ls-files`) | **PASS** | Zero `.env`, `.pem`, `.key`, or secret files tracked |
| Dependency vulnerability scan | `suraksha-app/` (`npm audit --audit-level=high`) | **PASS** | `found 0 vulnerabilities` |
| HTTP security headers (live Vercel) | `https://suraksha-vru.vercel.app` | **PASS** | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `HSTS` verified |
| HTTP security headers + CSP (local prod) | `http://127.0.0.1:3012` | **PASS** | Includes `Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'` |
| Anonymous DB access block | `GET /rest/v1/cameras?select=*` | **PASS** | `HTTP 401` |
| Edge Function unauthenticated rejection | `ingest-risk-event`, `review-incident` | **PASS** | `HTTP 401` (missing & invalid `apikey`) |
| Unauthenticated dashboard redirect | `GET /dashboard` | **PASS** | `HTTP 307` on live Vercel; local middleware now preserves `?next=` query string and fails closed if env vars missing |
| Open-redirect protection | `safeInternalPath()` (`auth/callback` & `auth/login`) | **PASS (code review)** | Rejects `//`, `/\`, control chars, and cross-origin URLs |
| Leaflet popup XSS protection | `components/hotspot-map.tsx` | **PASS (code review)** | Uses DOM `createElement` + `textContent` (no HTML string interpolation) |
| Docker secret-leak protection | `cv-engine/.dockerignore` | **PASS (file created)** | Excludes `.env`, `.env.*`, `*.pem`, `*.key`, tests, caches |
| CV API auth & bounds | `cv-engine/api.py` | **PASS (code review)** | Optional constant-time `X-API-Key`, finite float checks, max list bounds, CORS allow-list |
| Bridge URL transport check | `test_ingest_bridge_rejects_insecure_non_local_http_url` | **PASS** | Rejects non-local `http://` URLs with `INVALID_URL` |
| Classic PAT rotation (`sbp_...`) | Supabase Account Settings | **ACTION REQUIRED (USER)** | Previously pasted token must be revoked/rotated in Supabase Dashboard |
| Multi-tenant org-scoped RLS | `public.*` tables | **OPEN (LOW for single-org MVP)** | Add org-membership filter to RLS before onboarding multiple separate organisations |
