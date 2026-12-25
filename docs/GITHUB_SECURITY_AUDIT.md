# GitHub Security Audit — SURAKSHA-VRU

**Date:** 2026-12-25  
**Repository:** `president1-GV/SURAKSHA-VRU` (public, default branch `main`)  
**Cleanup Branch:** `security/repository-cleanup`  
**Final Status:** **`CLEAN_WITH_OWNER_ACTIONS_REQUIRED`**

## 1. Secret Scanning Summary (All Values Redacted)

| Scan Scope | Patterns Checked | Findings |
|---|---|---|
| Current `HEAD` / `origin/main` (`300` blobs) | Supabase PAT (`sbp_`), Supabase secret key (`sb_secret_`), JWTs, Postgres URIs with passwords, GitHub PATs, Vercel tokens, private key blocks | **0 secrets found** |
| Full Git history (`git log --all -p`) | Same pattern suite across all local commits & branches | **0 secrets found** |
| Tracked AI/tool config files | `.gemini/`, `.agents/`, `skills-lock.json` | **1 tracked config found:** `.gemini/settings.json` (contained MCP URL referencing project ref, **not** a secret key) → **removed in cleanup PR** |
| Prior conversation/external exposure | Classic Supabase PAT (`sbp_...`) and secret key (`sb_secret_...`) previously shared in chat (outside Git) | **OWNER ACTION REQUIRED:** revoke/rotate both in Supabase Dashboard |

> **Important:** Deleting a file or keeping Git history clean does **not** invalidate any credential that was ever shared externally. Rotation/revocation in the Supabase Dashboard is the primary security control.

## 2. GitHub Security Features Status (Observed via API)
| Feature | Status | Recommendation |
|---|---|---|
| Secret scanning | **`enabled`** | Keep enabled |
| Secret scanning push protection | **`enabled`** | Keep enabled |
| Dependabot security updates | `disabled` | Enable in GitHub Settings → Code security (`.github/dependabot.yml` added) |
| Secret scanning non-provider patterns | `disabled` | Optional: enable for custom tokens |
| Secret scanning validity checks | `disabled` | Optional: enable |
| `.github/workflows/ci.yml` | Added (`permissions: contents: read`, `persist-credentials: false`) | Review on PR |

## 3. Git History Cleanup Assessment
- Because **0 secrets** were detected in `git log --all -p`, **no destructive history rewrite (`git filter-repo`) or force-push is required** on `main`.
- If the owner prefers scrubbing historical references to the non-secret project ref (`vajbplvyvnimwnbwcpyr`) or `.gemini/settings.json`, that can be evaluated separately with explicit collaborator coordination.

## 4. Remaining Security Risks
1. **Unverified credential rotation (`SEC-03`):** Owner must confirm revocation of previously pasted Supabase PAT and secret key.
2. **Multi-tenant org isolation (`SEC-08`):** `organisations` & `camera_calibrations` `SELECT` policies check `(select auth.uid()) is not null`; add org-membership scoping before multi-organisation onboarding.
3. **Full CSP (`SEC-07`):** Current CSP restricts `frame-ancestors`, `object-src`, `base-uri`, and `form-action`; consider nonce-based `script-src`/`connect-src`.
4. **No automated face/plate blurring:** Documented policy only; implement prior to real-world public-road video storage.
