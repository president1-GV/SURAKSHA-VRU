# Security Policy — SURAKSHA-VRU

## Supported Versions

| Version / Branch | Supported |
|---|---|
| `main` (deployed to Vercel) | Yes |
| Feature / PR branches | Best effort |
| Legacy `safecross-dashboard/` static demo | Archived |

## Reporting a Vulnerability

Please report security vulnerabilities responsibly using GitHub's **Private Vulnerability Reporting** (or by contacting the repository maintainers directly via GitHub). **Do not** open a public issue containing active credentials, exploit payloads, or private video data.

Include:
1. Affected component, route, or file path.
2. Minimal reproduction steps (non-destructive only).
3. Potential security or privacy impact.

## Secret-Management Rules

- **Never commit** `.env`, `.env.local`, Supabase secret keys (`sb_secret_...`), legacy `service_role` JWTs, Supabase Personal Access Tokens (`sbp_...`), database passwords, or private signing keys.
- **Never prefix** server-only secrets with `NEXT_PUBLIC_`.
- **Publishable keys** (`sb_publishable_...`) are safe for client-side use **only** when Row-Level Security (RLS) is enabled on every exposed table and `anon` privileges are revoked where inappropriate.
- Store runtime secrets strictly in local gitignored `.env` files, Vercel Environment Variables, or Supabase Edge Function Secrets.

## Credential Rotation Guidance

Deleting a leaked credential from a file or rewriting Git history does **not** invalidate it. Rotate/revoke immediately:
- **Supabase Personal Access Token:** Supabase Dashboard → Account → Access Tokens → Revoke.
- **Supabase Secret / Service-Role Key:** Supabase Dashboard → Project Settings → API Keys → Rotate, then update Vercel & worker env vars.
- **Database Password:** Supabase Dashboard → Project Settings → Database → Reset Password.

## Data Privacy Principles

- SURAKSHA-VRU is a **preventive** collision-risk research prototype — not an ANPR, challan, or facial-recognition enforcement tool.
- Video uploads and incident evidence reside in **private** Supabase Storage buckets.
- Obtain written site permission before connecting any real roadside camera feed.
