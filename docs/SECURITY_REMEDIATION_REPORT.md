# Security Remediation Report — SURAKSHA-VRU (`SEC-01` to `SEC-10`)

**Date:** 2026-12-25  
**Scope:** Independent code verification & remediation against the latest repository state. Zero secret values printed.

| ID | Finding | Severity | Evidence & Files Inspected | Fix Applied | Verification Status |
|---|---|---|---|---|---|
| **SEC-01** | Docker image may include `.env` | Critical | `cv-engine/Dockerfile`, `cv-engine/.dockerignore` | Confirmed `.env*`, `.git`, `.venv/`, `__pycache__/`, `tests/` excluded; non-root `appuser` + `HEALTHCHECK` present. Added `*.log` & `logs/` to `.dockerignore`. | **FIXED_AND_VERIFIED** (code inspected; Docker daemon build not run locally) |
| **SEC-02** | CV API auth, validation & race safety | High | `cv-engine/api.py` | Confirmed constant-time `hmac.compare_digest`, Pydantic finite float checks, `max_length` caps, restricted CORS, safe 500 handler, per-request `PipelineConfig`/`RiskEngine`. **Added:** fail-closed `503` when `CV_ENV=production` and `CV_API_KEY` is unset. | **FIXED_AND_VERIFIED** (59/59 Python tests pass) |
| **SEC-03** | Exposed Supabase credentials | High | `git grep` & `git log -G` | **0 real token-shaped strings** (`sbp_[a-f0-9]{20,}`, `sb_secret_[A-Za-z0-9_-]{20,}`, `eyJhbGciOi...`) found in current source or accessible git history. Owner rotation of any key previously pasted in chat remains documented in `docs/OWNER_ACTION_RUNBOOK.md`. | **CLEAN_IN_REPO · OWNER_ROTATION_PENDING** |
| **SEC-04** | Middleware fails open without config | Medium | `suraksha-app/src/lib/middleware.ts` | Verified fail-closed redirect to `/auth/login?error=auth_not_configured` for `/dashboard/**` when Supabase env vars are absent. | **VERIFIED_SECURE** |
| **SEC-05** | Open redirect in auth callback | Medium | `suraksha-app/src/app/auth/callback/route.ts`, `src/lib/security.ts` | Verified `safeInternalPath` rejects external origins, `//`, `/\`, and control characters. | **VERIFIED_SECURE** |
| **SEC-06** | Edge Function validation & safe errors | Medium | `supabase/functions/{ingest-risk-event,review-incident,health}/index.ts` | Verified `withSupabase` auth modes (`secret`/`user`), strict UUID/enum/finite/array/explanation validation, `appMetadata.role` check (never `user_metadata`), safe error payloads. | **VERIFIED_SECURE** |
| **SEC-07** | Incomplete Content Security Policy | Medium | `suraksha-app/next.config.ts` | **Upgraded CSP** to restrict `default-src`, `script-src`, `style-src`, `img-src`, `font-src`, `media-src`, `connect-src`, `worker-src`, `frame-ancestors`, `object-src`, `base-uri`, and `form-action` while permitting Supabase HTTPS/WSS & OpenStreetMap tiles. | **FIXED_LOCALLY · LIVE_TEST_PENDING_DEPLOY** |
| **SEC-08** | Multi-tenant organisation RLS | Low | `supabase/migrations/20261224181000_orgs_and_calibrations.sql`, `20261225180000_multi_tenant_org_rls.sql` | Verified live DB has `0` orgs and `2` `VIEWER` profiles with `organisation_id = null`. Staged org-scoped migration ready in repo; intentionally NOT pushed until orgs are seeded. | **STAGED_WITH_RUNBOOK** |
| **SEC-09** | `rls_auto_enable()` permissions | Low | Remote `pg_proc` | Unable to inspect remote `pg_proc` directly (`supabase_mcp` returned permission denied on this token scope). Verify via owner SQL Editor before revoking. | **REQUIRES_OWNER_DB_CHECK** |
| **SEC-10** | Remote Auth policy (password length, email confirm) | Low | Remote GoTrue | `/auth/v1/health` returns `200`, but remote admin Auth settings are unreadable on this MCP scope. Verify in Supabase Dashboard → Authentication. | **REQUIRES_OWNER_DASHBOARD_CHECK** |

## Additional Checks Executed
- **`.gemini/` Directory Audit:** Verified **NOT tracked** on GitHub `origin/main` (`git ls-tree` returned 0 files). Exists only locally as `.gemini/settings.json` with a non-secret MCP server URL (`vajbplvyvnimwnbwcpyr`).
- **CSV Formula Injection:** Neutralized via `escapeCsvCell` in `suraksha-app/src/lib/risk-math.ts`.
- **Automated Privacy Blur:** Implemented in `cv-engine/cv_engine/privacy.py` and benchmarked on 50 real held-out IDD images (`datasets/reports/privacy_blur_benchmark.json`).
- **Dependency Audit:** `npm audit --audit-level=high` executed as part of regression verification (see `docs/REGRESSION_TEST_RESULTS.md`).
