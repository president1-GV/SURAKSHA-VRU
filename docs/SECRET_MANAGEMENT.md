# Secret Management Guide — SURAKSHA-VRU

## Supabase Key Types

| Key Type | Safe in Browser? | Where Used | Rules |
|---|---|---|---|
| **Publishable key** (`sb_publishable_...`) / legacy `anon` | Yes (with strict RLS) | `suraksha-app/.env.local` (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Safe ONLY when RLS is enabled on every exposed table and `anon` grants are revoked where private. |
| **Secret key** (`sb_secret_...`) / legacy `service_role` | **NEVER** | Server-side worker (`cv-engine/.env`), Edge Functions (auto-injected) | Bypasses RLS. Never prefix with `NEXT_PUBLIC_`. Never commit. |
| **Personal Access Token** (`sbp_...`) | **NEVER** | Local CLI (`supabase login`) or CI secret only | Use fine-grained/scoped tokens where available. Revoke immediately if exposed. |
| **Database Password** | **NEVER** | Direct Postgres admin/migrations | Store only in password manager or CI secret. |

## Local Environment Setup
1. Copy `suraksha-app/.env.example` → `suraksha-app/.env.local`.
2. Copy `cv-engine/.env.example` → `cv-engine/.env`.
3. Fill in real values locally (both files are gitignored).
4. Run `git status` before every commit to confirm zero `.env` files are staged.

## Vercel Environment Configuration
- Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel Project Settings → Environment Variables (separate Development / Preview / Production scopes).
- Never store `SUPABASE_SECRET_KEY` in any `NEXT_PUBLIC_*` variable.

## Incident Response & Rotation
If any secret is pasted into chat, logged, or pushed to Git:
1. **Rotate/revoke immediately** in the Supabase Dashboard (deleting from Git does **not** invalidate a leaked credential).
2. Update Vercel and worker environment variables with the new credential.
3. Audit recent Supabase Auth/Database/API logs for unauthorized activity.
4. Keep **GitHub Secret Scanning** and **Push Protection** enabled.
