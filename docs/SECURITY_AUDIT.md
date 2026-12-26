# Security Audit — SURAKSHA-VRU (Updated 2026-12-26)

**Branch:** `fix/fullstack-security-and-bug-hardening` (base `7259a27`)  
**Scope:** Authorized source-code audit, remediation, dependency audit, and secret scan. Zero secret values printed.

## Summary of Controls & Findings

| ID | Vulnerability / Control | Severity | CWE | Location | Evidence / Fix | Status |
|---|---|---|---|---|---|---|
| **SEC-01** | Docker build context secret exposure | Critical | CWE-200 | `cv-engine/Dockerfile`, `cv-engine/.dockerignore` | `.env*`, `.git`, `.venv/`, `__pycache__/`, `tests/`, `*.log`, `logs/` excluded; non-root `appuser` + `HEALTHCHECK`. | **FIXED_VERIFIED** (code inspected; local Docker daemon not run) |
| **SEC-02** | CV API authentication, validation & concurrency | High | CWE-306 / CWE-362 | `cv-engine/api.py` | Constant-time `hmac.compare_digest` (`X-API-Key`), fail-closed `503` when `CV_ENV=production` and key unset, Pydantic finite float & `max_length` validation, `_sim_lock` around simulation state, restricted CORS, safe `500` errors. | **FIXED_VERIFIED** (`68` Python tests `OK`) |
| **SEC-03** | Previously exposed Supabase credentials | High | CWE-798 | Repo + accessible Git history | `git grep` secret scan on worktree returned `0` matches (`GREP_EXIT=1`). Previously pasted classic token requires manual owner revocation & rotation. | **CLEAN_IN_REPO · OWNER_ROTATION_PENDING** |
| **SEC-04** | Middleware fail-open when auth env missing | Medium | CWE-636 | `suraksha-app/src/lib/middleware.ts` | Fails closed on `/dashboard/**` → `/auth/login?error=auth_not_configured` when Supabase URL/key unset. | **VERIFIED_SECURE** |
| **SEC-05** | Open redirect in auth callback | Medium | CWE-601 | `suraksha-app/src/app/auth/callback/route.ts`, `src/lib/security.ts` | `safeInternalPath` rejects external origins, `//`, `/\`, and control characters. | **VERIFIED_SECURE** |
| **SEC-06** | Edge Function validation & safe errors | Medium | CWE-20 / CWE-209 | `supabase/functions/{ingest-risk-event,review-incident,health}/index.ts` | `withSupabase` auth modes (`secret`/`user`/`none`), `appMetadata.role` check (never `user_metadata`), UUID/enum/finite checks, safe error payloads. | **FIXED_VERIFIED** (hardened further in `SEC-102`; redeploy after merge) |
| **SEC-07** | Content Security Policy & security headers | Medium | CWE-693 | `suraksha-app/next.config.ts` | Live CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` allowing Supabase HTTPS/WSS & OpenStreetMap tiles. | **VERIFIED_LIVE** |
| **SEC-08** | Multi-tenant organisation RLS | Low | CWE-639 | `supabase/migrations/20261225180000_multi_tenant_org_rls.sql` | Remote DB has `1` org (`SURAKSHA-VRU Pilot Org`, `e40ea703-d3d0-438f-8775-013c678b28b2`) and `2/2` `VIEWER` profiles assigned (`0` null). Migration staged; requires owner SQL Editor push + two-user isolation test. | **STAGED_OWNER_ACTION** |
| **SEC-09** | `rls_auto_enable()` function permissions | Low | CWE-276 | Remote `pg_proc` | MCP scope returned `-32600` permission denied; inspect in Supabase SQL Editor before revoking. | **REQUIRES_OWNER_DB_CHECK** |
| **SEC-10** | Remote Supabase Auth policy | Low | CWE-521 | Remote GoTrue | `/auth/v1/health` is `200`, but remote Auth admin config is unreadable under current MCP scope. Verify min password length & email confirmation in dashboard. | **REQUIRES_OWNER_DASHBOARD_CHECK** |
| **SEC-101** | Missing rate limit, pre-buffer size check & metadata SSRF block on CV proxy | Medium | CWE-770 / CWE-918 | `suraksha-app/src/app/api/cv/analyze/route.ts` | Added per-user sliding-window rate limiter (`30 req/min`, `429` + `Retry-After`; instance-local memory `Map`, not distributed Redis), `Content-Length` check before `request.text()`, and `BLOCKED_CV_HOSTS` (`metadata.google.internal`, `169.254.169.254`, `169.254.*`). | **FIXED_LOCALLY · CI_PENDING** |
| **SEC-102** | Unbounded array length & `explanation` JSON size in risk ingestion | Medium | CWE-770 | `supabase/functions/ingest-risk-event/index.ts` | Added `MAX_ARRAY_ITEMS = 50` on `involved_track_ids`/`object_classes` and `MAX_EXPLANATION_BYTES = 16 * 1024` (`413`). | **FIXED_LOCALLY · REDEPLOY_AFTER_MERGE** |
| **SEC-103** | Client video upload MIME-only check & `..` filename sequence | Low | CWE-434 / CWE-22 | `suraksha-app/src/app/dashboard/videos/page.tsx` | Enforced `.mp4`/`.webm`/`.mov` extension whitelist alongside MIME type check and collapsed `..+` sequences in `safeName`. | **FIXED_LOCALLY · CI_PENDING** |

## Additional Verified Controls
- **Dependency audit (`npm audit`):** `0` vulnerabilities across `info`, `low`, `moderate`, `high`, and `critical` severities in `suraksha-app/`.
- **Secret pattern scan (`git grep`):** `0` real token-shaped matches (`sbp_`, `sb_secret_`, `ghp_`, `gho_`, `sk-`, `AIza`, `AKIA`, private keys).
- **SSRF & Archive Safety:** `cv-engine/worker.py` blocks metadata/loopback/unapproved private IPs; dataset extractor blocks ZipSlip traversal.
- **XSS / Injection:** DOM-based Leaflet popups, finite lat/lng bounds check (`hotspot-map.tsx`), CSV formula neutralization (`escapeCsvCell`).
- **Privacy:** Automated face/plate blur module (`cv-engine/cv_engine/privacy.py`) benchmarked on 50 held-out IDD images. Note: headless OpenCV lacks bundled Haar XML cascades; ROI safeguard mode blurs detected head/plate regions (`8.3 ms` pixelate / `49.08 ms` gaussian).
- **Non-blocking note:** `supabase/functions/review-incident/index.ts` performs `incidents.insert` followed by `risk_events.update` non-transactionally (returns `500` with created `incident` if the second write fails).
