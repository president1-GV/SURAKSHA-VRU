# Security Audit — SURAKSHA-VRU

**Date:** 2026-12-25  
**Scope:** Next.js frontend, Supabase Auth, PostgreSQL RLS, Storage, Edge Functions, Python CV bridge, secret management.

## Passed Controls

- **Zero secrets committed:** `.env`, `.env.*`, `supabase/.temp/` are gitignored; `.env.example` files contain empty placeholders only.
- **No legacy Supabase keys:** Edge Functions use `npm:@supabase/server@1` with `auth: 'user' | 'secret' | 'none'` (no `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or deprecated `allow:` option).
- **RLS enabled on all 11 exposed `public` tables:** Verified via `supabase db advisors --remote`.
- **Anonymous access blocked:** `revoke all on all tables in schema public from anon;` and `revoke all on public.v_location_risk_summary from anon;`.
- **No `auth.role()` or `user_metadata` in authorization:** All RLS checks use `TO authenticated`, `(select auth.uid())`, and `auth.jwt() -> 'app_metadata' ->> 'role'`.
- **Self-service privilege escalation blocked:** `profiles_update_self_or_admin` enforces unchanged `role` and `account_status` in `WITH CHECK`.
- **Private Storage buckets:** `video-uploads`, `incident-evidence`, `safety-reports` are `public = false` with MIME and size caps.
- **Open-redirect protection:** `/auth/callback` permits relative internal paths only (`startsWith('/') && !startsWith('//')`).
- **CSV formula injection protection:** `escapeCsvCell()` prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR.
- **View security:** `v_location_risk_summary` uses `WITH (security_invoker = true)`.
- **Security advisor clean for our schema:** Both `multiple_permissive_policies` warnings fixed in `20261224175000_harden_rls_policies.sql`.

## Open Risks / Action Items

| ID | Severity | Finding | Remediation |
|---|---|---|---|
| SEC-01 | HIGH | Classic Supabase personal access token (`sbp_...`) was pasted into chat during setup | Rotate/revoke token immediately in Supabase Account Settings → Access Tokens; use scoped PATs for CI |
| SEC-02 | MEDIUM | Pre-existing platform function `public.rls_auto_enable()` is `SECURITY DEFINER` and callable by `anon`/`authenticated` (flagged by `supabase db advisors --remote`) | Review whether platform event-trigger helper is needed; if not needed via RPC, `revoke execute on function public.rls_auto_enable() from anon, authenticated, public;` |
| SEC-03 | MEDIUM | `skills.sh` automated Snyk scanner flagged `supabase` (High), `supabase-postgres-best-practices` (Medium), and `supabase-server` (Critical) | Review installed skill markdown files in `.agents/skills/` before running any scripts referenced by them |
| SEC-04 | INFO | `SUPABASE_SECRET_KEY` is blank locally until copied from Supabase Dashboard → API Keys | Set locally only in `.env` / `cv-engine/.env` / deployment secrets; never in `NEXT_PUBLIC_*` |
| SEC-05 | INFO | Edge Functions (`health`, `ingest-risk-event`, `review-incident`) are not yet deployed | Deploy with `npx supabase functions deploy` and test auth rejection paths |
