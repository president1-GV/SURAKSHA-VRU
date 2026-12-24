# Environment Configuration — SURAKSHA-VRU

| Variable | Visibility | Consumer | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Public** | `suraksha-app/` (browser + server) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Public** | `suraksha-app/` (browser + server) | Publishable client key (`sb_publishable_...`), protected by RLS |
| `NEXT_PUBLIC_CV_SERVICE_URL` | **Public (optional)** | `suraksha-app/` health check | Base URL of optional deployed Python FastAPI `cv-engine` |
| `SUPABASE_URL` | Server-only | `cv-engine/`, Edge Functions | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Server-only | `@supabase/server` | Publishable key |
| `SUPABASE_SECRET_KEY` | **SECRET (never `NEXT_PUBLIC_`)** | `cv-engine/supabase_bridge.py`, Edge Functions | Server-to-server `sb_secret_...` key for `ingest-risk-event` |
| `SUPABASE_JWKS_URL` | Server-only | `@supabase/server` | Project JWKS endpoint for JWT verification |

Templates committed: [`.env.example`](../.env.example), [`cv-engine/.env.example`](../cv-engine/.env.example). Real `.env` and `.env.local` files are strictly gitignored.

## Key Rotation Checklist
1. Rotate the classic `sbp_...` personal access token pasted during setup (**Supabase Dashboard → Account Settings → Access Tokens**).
2. Create a scoped PAT limited to project `vajbplvyvnimwnbwcpyr` for CI/automation.
3. Paste `SUPABASE_SECRET_KEY` directly into local/server secret stores — never into chat or GitHub.
