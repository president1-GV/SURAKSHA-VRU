# Security Audit — SURAKASHA-VRU

**Date:** 2026-12-25  
**Scope:** Next.js 16 frontend, Supabase Auth/RLS/Storage/Edge Functions, Python `cv-engine` API & Dockerfile, secret hygiene, dependency audit.

## Verified Passing Controls

- **Zero tracked secrets:** `git ls-files` confirms no `.env`, `.pem`, or `.key` files are tracked. `.env`, `.env.*` (except `.env.example`), `suraksha-app/.vercelignore` exclude secrets.
- **Dependency vulnerabilities:** `npm audit --audit-level=high` reported **0 vulnerabilities**.
- **HTTP security headers live on Vercel:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`.
- **Anonymous DB access blocked:** Live `GET /rest/v1/cameras?select=*` without JWT returns `HTTP 401`.
- **Edge Function auth gates live:** Both `ingest-risk-event` and `review-incident` reject unauthenticated requests (and bad `apikey`) with `HTTP 401`.
- **No legacy Supabase keys:** Edge Functions use `npm:@supabase/server@1` with `auth: 'user' | 'secret' | 'none'`.
- **RLS authorization source:** Uses `auth.jwt() -> 'app_metadata' ->> 'role'` (never `user_metadata` or `auth.role()`). Self-service profile updates block changing `role` and `account_status`.
- **Private Storage buckets:** `video-uploads`, `incident-evidence`, `safety-reports` are `public = false` with MIME and size caps.
- **CSV formula injection protection:** `escapeCsvCell()` neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r`.
- **No HTML injection in Leaflet popups:** `HotspotMap` strips `<>&"'` (will upgrade to `textContent` / DOM element creation to eliminate raw HTML string interpolation altogether).

## Security Findings to Fix / Track

| ID | Severity | Area | Finding | Planned Remediation |
|---|---|---|---|---|
| SEC-01 | CRITICAL | `cv-engine/Dockerfile` | Missing `cv-engine/.dockerignore` causes `COPY . .` to copy `cv-engine/.env` (containing `SUPABASE_SECRET_KEY`!) into Docker images; container also runs as `root` and lacks `HEALTHCHECK` | Create `cv-engine/.dockerignore` excluding `.env*`, `.git`, tests, caches; run container as non-root user; add `HEALTHCHECK` |
| SEC-02 | HIGH | `cv-engine/api.py` | `/analyze-tracks` has no authentication gate, mutates global `engine.config.processing_mode` (race condition), accepts unbounded lists & unvalidated enums/NaN floats, and lacks CORS | Add optional/enforced `CV_API_KEY` (`X-API-Key`, `hmac.compare_digest`), eliminate global config mutation, strict Pydantic `Literal`/finite/size limits, configurable CORS, global error handler |
| SEC-03 | HIGH | Previous setup history | Classic Supabase PAT (`sbp_...`) was pasted in earlier conversation history (documented in `docs/SECURITY_AUDIT.md`) | User must rotate/revoke that token in Supabase Dashboard → Account Settings → Access Tokens |
| SEC-04 | MEDIUM | `suraksha-app/src/lib/middleware.ts` | Fails open (returns `next()`) when `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is missing | Fail closed on `/dashboard` routes when env vars are missing |
| SEC-05 | MEDIUM | `suraksha-app/src/app/auth/callback/route.ts` | Open-redirect check validates `startsWith('/') && !startsWith('//')` but does not reject `/\` or verify same-origin URL resolution | Strengthen to `safeInternalPath()` helper rejecting `/\`, control chars, and cross-origin URLs |
| SEC-06 | MEDIUM | `supabase/functions/ingest-risk-event` & `review-incident` | Missing UUID/ISO-timestamp/element-type/enum validations, unhandled `23505` idempotency race, raw DB error strings returned, unnecessary `supabaseAdmin` update in `review-incident` | Harden validation, handle `23505` race as HTTP `200 duplicate`, check `suppressed_by_cooldown`, return safe errors, use `ctx.supabase` for `risk_events` update |
| SEC-07 | MEDIUM | `suraksha-app/next.config.ts` | No `Content-Security-Policy` header | Add safe baseline CSP (`frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`) without breaking Next.js/Leaflet/Supabase |
| SEC-08 | LOW | Multi-tenant RLS (`organisations`) | Migration 3 added `organisation_id`, but SELECT policies on operational tables still allow any authenticated user across organisations to read rows | Document explicitly as single-org prototype scope; tighten with org-scoped RLS before multi-tenant rollout |
| SEC-09 | LOW | Pre-existing `public.rls_auto_enable()` | Platform-created `SECURITY DEFINER` function flagged by Supabase advisors | Document; revoke `EXECUTE` from `anon, authenticated` only if confirmed unused via RPC |
| SEC-10 | LOW | `supabase/config.jsonc` | Local config has `minimum_password_length: 6` and `enable_confirmations: false` (dev defaults) | UI enforces min 8 chars on signup/reset; verify remote Supabase Auth requires email confirmation & min 8 chars |
