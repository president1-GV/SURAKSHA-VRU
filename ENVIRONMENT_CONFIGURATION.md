# Environment Configuration — SURAKASHA-VRU

| Variable | Visibility | Consumer | Present Locally? | Purpose |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | `suraksha-app/` | YES (`.env.local`, `suraksha-app/.env.local`) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | `suraksha-app/` | YES (`.env.local`, `suraksha-app/.env.local`) | Publishable key (`sb_publishable_...`), protected by RLS |
| `NEXT_PUBLIC_CV_SERVICE_URL` | Public (optional) | `suraksha-app/dashboard/health` | NO | Base URL of optional deployed Python FastAPI `cv-engine` |
| `SUPABASE_URL` | Server-only | `cv-engine/`, Edge Functions | YES (`.env`, `cv-engine/.env`, `suraksha-app/.env.local`) | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Server-only | `@supabase/server` | YES (`.env`, `suraksha-app/.env.local`) | Publishable key |
| `SUPABASE_SECRET_KEY` | **SECRET (never `NEXT_PUBLIC_`)** | `cv-engine/supabase_bridge.py`, Edge Functions | YES (`.env`, `cv-engine/.env`, `suraksha-app/.env.local`) | Server-to-server secret key |
| `SUPABASE_JWKS_URL` | Server-only | `@supabase/server` | YES (`.env`, `suraksha-app/.env.local`) | JWKS verification URL |
| `CV_API_KEY` | **SECRET (optional)** | `cv-engine/api.py` | NO | If set, protects `POST /analyze-tracks` with constant-time `X-API-Key` header |
| `CV_CORS_ORIGINS` | Server config (optional) | `cv-engine/api.py` | NO (defaults to Vercel + localhost) | Allowed browser origins for FastAPI health/status checks |

> **Security reminder:** Never print, commit, or prefix `SUPABASE_SECRET_KEY` or `CV_API_KEY` with `NEXT_PUBLIC_`. Rotate the classic `sbp_...` personal access token pasted during earlier setup in **Supabase Dashboard → Account Settings → Access Tokens**.
