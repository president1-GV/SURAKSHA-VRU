# Security Re-Audit Report — SURAKSHA-VRU

**Audit Date:** 2026-12-25  
**Scope:** Live production endpoints (`suraksha-vru.vercel.app`, Supabase `vajbplvyvnimwnbwcpyr`), source code, Edge Functions, Docker image, and CV API.

| ID | Area | Original Finding | Current Verification Evidence | Status | Required Action |
|---|---|---|---|---|---|
| **SEC-01** | Docker image | Missing `.dockerignore` / root user | `cv-engine/.dockerignore` excludes `.env*`, `*.pem`, `*.key`, `.git`, `tests/`; `Dockerfile` runs as non-root `appuser` + `HEALTHCHECK`. **Audit also fixed missing `COPY simulation/evaluation/datasets`.** | FIXED_AND_VERIFIED | Rebuild container image in CI/CD before cloud deploy |
| **SEC-02** | CV API (`/analyze-tracks`, `/api/simulation/*`, `/api/infer-image`) | Missing auth / mutable config / non-finite input | Constant-time `hmac.compare_digest` `X-API-Key` check (`verify_api_key`), `_sim_lock = threading.Lock()`, finite float validators, 8 MB body cap, MIME allowlist, unit-tested `HTTP 401/413/415`. | FIXED_AND_VERIFIED | Always set `CV_API_KEY` in production worker env |
| **SEC-03** | Historical credential exposure | Classic Supabase `sbp_...` token & `sb_secret_...` key previously pasted in chat | Cannot verify revocation status programmatically (never echoed in files or logs; repo secret scan = `SECRET_SCAN_CLEAN`). | **OWNER_ACTION_REQUIRED** | Rotate/revoke both in Supabase Dashboard → Access Tokens & API Keys |
| **SEC-04** | Next.js proxy fail-open | Missing env vars bypassing auth | `src/lib/middleware.ts` redirects `/dashboard/**` → `/auth/login?error=auth_not_configured` when env vars absent. | FIXED_AND_VERIFIED | None |
| **SEC-05** | Auth callback open redirect | Malformed `next` param redirect | `safeInternalPath` blocks `//`, `/\`, and control chars. Verified live: `GET /auth/callback?next=//evil.example` and `/\evil.example` → `307 /auth/login?error=auth_callback_failed`. | FIXED_AND_VERIFIED | None |
| **SEC-06** | Edge Function validation | Unvalidated inputs & raw DB errors | `ingest-risk-event` (`auth: 'secret'`) validates UUIDs, enums, finite numbers, idempotency race (`23505`). `review-incident` (`auth: 'user'`) uses `appMetadata?.role` and caller RLS client. **Minor P2:** `incidents` insert + `risk_events` update are sequential (not atomic RPC). | FIXED_AND_VERIFIED (with P2 note) | Optional: wrap review update inside a Postgres RPC transaction |
| **SEC-07** | Content Security Policy | Missing CSP header | Live header confirmed: `frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'` (+ `HSTS`, `XFO: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy: camera=(self)`). Does not yet restrict `script-src`/`connect-src`/`img-src`. | PARTIALLY_IMPLEMENTED | Add full nonce-based `script-src`/`connect-src` CSP in hardening pass |
| **SEC-08** | Multi-tenant org isolation | Any authenticated user can query cross-org rows | `20261224181000_orgs_and_calibrations.sql` uses `USING ((select auth.uid()) is not null)` on `organisations` & `camera_calibrations`. Safe for single-owner prototype, **NOT multi-tenant isolated**. | OPEN (P1 for multi-org) | Add `suraksha_private.user_org_id()` RLS predicate before onboarding >1 organisation |
| **SEC-09** | Anonymous REST access | Public read exposure | Verified live: `GET /rest/v1/cameras` & `GET /rest/v1/simulation_runs` (no key) → `HTTP 401`. `supabase db advisors --remote`: 0 warnings on project tables (2 pre-existing platform `WARN`s on `public.rls_auto_enable()`). | VERIFIED | Revoke `EXECUTE` on platform `rls_auto_enable()` only if Supabase advises |
| **SEC-10** | Upload / Archive / SSRF | ZipSlip, SSRF, malicious uploads | `test_zipslip_path_traversal_blocked` PASS; `test_ssrf_blocks_metadata_and_loopback_and_unapproved_private_ip` PASS; `npm audit --audit-level=high`: `0` vulnerabilities. | VERIFIED | Add ClamAV/magic-byte check for production multi-user video uploads |

## Live Non-Destructive Security Probes (2026-12-25)
- `GET https://vajbplvyvnimwnbwcpyr.supabase.co/functions/v1/health` → **`HTTP 200`**
- `POST https://vajbplvyvnimwnbwcpyr.supabase.co/functions/v1/ingest-risk-event` (unauth) → **`HTTP 401`**
- `POST https://vajbplvyvnimwnbwcpyr.supabase.co/functions/v1/review-incident` (unauth) → **`HTTP 401`**
- `GET https://vajbplvyvnimwnbwcpyr.supabase.co/rest/v1/cameras?select=*` (unauth) → **`HTTP 401`**
- `GET https://vajbplvyvnimwnbwcpyr.supabase.co/rest/v1/simulation_runs?select=*` (unauth) → **`HTTP 401`**
- `GET https://suraksha-vru.vercel.app/auth/callback?next=//evil.example` → **`307 /auth/login?error=auth_callback_failed`**
- `GET https://suraksha-vru.vercel.app/auth/callback?next=/\evil.example` → **`307 /auth/login?error=auth_callback_failed`**
