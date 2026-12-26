# Deployment & Rollback Checklist — SURAKSHA-VRU

**Date:** 2026-12-26

## Pre-Deployment Verification
- [x] Python unit/integration/security tests pass (`68` tests, `OK`, `skipped=1` in clean worktree)
- [x] `npm audit` reports **`0`** vulnerabilities across all severities
- [x] `npm run lint` passes (`0` errors, `16` pre-existing `<img>` warnings)
- [x] `npx tsc --noEmit` passes (`0` errors)
- [x] Secret scan clean (`0` real token-shaped matches)
- [x] Separate Git branch created (`fix/fullstack-security-and-bug-hardening` off `7259a27`)
- [ ] GitHub Actions CI green on PR (`Next.js Lint & Build`, `Python CV & Risk Engine Tests`, `Secret Pattern Check`)
- [ ] Owner approval before production deployment

## Deployment Steps (After Owner Approval)
1. Merge PR into `main`.
2. Verify Vercel production deployment (`prj_Y7Io6ZaYRYjSxaRE1RZOpRcLY5FK`, root directory `suraksha-app`) reaches `READY` and alias `https://suraksha-vru.vercel.app` points to it.
3. Redeploy hardened Edge Function:
   ```bash
   npx supabase functions deploy ingest-risk-event --no-verify-jwt
   ```
4. Apply staged multi-tenant RLS migration (both profiles already assigned to `e40ea703-d3d0-438f-8775-013c678b28b2`):
   - Execute `supabase/migrations/20261225180000_multi_tenant_org_rls.sql` in Supabase SQL Editor and run a two-user isolation check.
5. Run non-destructive production smoke checks:
   - `GET /api/health` → `200`, `supabase_configured: true`, `cv_service_configured: true`
   - `GET /dashboard` (unauthenticated) → `307` redirect to `/auth/login?next=%2Fdashboard`
   - `POST /api/cv/analyze` (unauthenticated) → `401`
   - Anonymous REST `risk_events` → `401`

## Rollback Procedure
- **Vercel:** Promote previous `READY` deployment (`dpl_BfJWWUeDn96rxdYm5Mh8JvxiuHfp`, commit `7259a27`) via Vercel Dashboard → Deployments → Instant Rollback.
- **Git:** `git revert <merge-commit-sha>` on a new branch and open a hotfix PR (never force-push `main`).
- **Database:** Keep migrations additive; revert RLS policy changes only via explicit rollback SQL restoring prior `USING` clauses.
