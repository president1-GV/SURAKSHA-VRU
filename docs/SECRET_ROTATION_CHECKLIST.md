# Secret Rotation Checklist — SURAKSHA-VRU

**Never record old or new credential values in this file.**

| Credential Category | Committed to Git? | Exposure Context | Required Owner Action | Rotation Status | Verification Status |
|---|---|---|---|---|---|
| Supabase Personal Access Token (`sbp_...`) | No (`0` hits in `HEAD` & history) | Previously shared in conversation chat | Supabase Dashboard → Account → Access Tokens → **Revoke** old token; create scoped token only if needed | PENDING_OWNER_ACTION | UNVERIFIED |
| Supabase Secret Key (`sb_secret_...`) | No (`0` hits in `HEAD` & history) | Previously shared in conversation chat | Supabase Dashboard → Project Settings → API Keys → **Rotate**; update local `cv-engine/.env`, Vercel (if set), and Edge Function env | PENDING_OWNER_ACTION | UNVERIFIED |
| Supabase Publishable Key (`sb_publishable_...`) | No (only env var names) | Public client key (protected by RLS) | Rotation optional; verify RLS enabled on all `public` tables | NOT_REQUIRED | RLS VERIFIED (`anon` HTTP `401`) |
| Supabase Database Password | No (`0` hits in `HEAD` & history) | None observed | Reset only if shared externally | NOT_REQUIRED | CLEAN |
| GitHub / Vercel Tokens | No (`0` hits in `HEAD` & history) | None observed | None | NOT_REQUIRED | CLEAN |
| `.gemini/settings.json` | Previously **YES** (removed in PR) | Non-secret project ref MCP config | Removed & ignored in `.gitignore` | COMPLETED | REMOVED_IN_PR |
