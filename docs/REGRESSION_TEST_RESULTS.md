# Regression Test Results — SURAKSHA-VRU

**Date:** 2026-12-25  
**Final Status:** **`READY_WITH_DOCUMENTED_LIMITATIONS`**

## Actual Executed Checks
| Check | Command | Exit Code | Exact Result |
|---|---|---|---|
| Python Unit / Integration / Security / SUMO / Privacy Suite | `python -m unittest discover -s tests -v` (`cv-engine/`) | `0` | **`59 / 59` PASSED** (`7.032s`, `0` failed, `0` skipped) |
| Node Dependency Audit | `npm audit --audit-level=high` (`suraksha-app/`) | `0` | **`0` high/critical vulnerabilities** |
| ESLint | `npm run lint` (`suraksha-app/`) | `0` | **`0` errors**, `16` pre-existing `@next/next/no-img-element` warnings |
| Next.js Production Build & TypeScript | `npm run build` (`suraksha-app/`) | `0` | **`38 / 38` routes compiled** (`/` through `/dashboard/*`, `/api/health`, `/api/cv/analyze`) |
| Secret Scan (current repo + git history) | `git grep` & `git log -G` (token shapes) | `0` | **`0` real token-shaped matches** |
| `.gemini/` GitHub Audit | `git ls-tree -r --name-only origin/main` | `0` | **`0` `.gemini/` files tracked on `origin/main`** |
| Privacy Blur Real-Image Benchmark | `python cv-engine/evaluation/benchmark_privacy_blur.py --max-images 50` | `0` | `436` person/rider head ROIs + `658` vehicle plate ROIs blurred (`pixelate`: `8.3 ms` / `120.48 FPS`, `gaussian`: `49.08 ms` / `20.37 FPS`; Haar XML cascades absent in headless OpenCV) |

## Untested / Pending Deployment Approval
- Live browser verification of the **new 7-option white command-centre shell** and **upgraded CSP (`SEC-07`)** on `https://suraksha-vru.vercel.app` is pending owner PR review & merge/deploy approval.
- Live Docker container build was not run in this session (Docker daemon unavailable in audit run).
- Remote `pg_proc` (`SEC-09`) and remote Supabase Auth settings (`SEC-10`) require owner dashboard/SQL inspection.
