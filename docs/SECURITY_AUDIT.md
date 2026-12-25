# Security Audit — SURAKASHA-VRU (Updated 2026-12-25)

## Verified Controls
- **Zero tracked secrets:** Only `.env.example` and `cv-engine/.env.example` tracked in Git.
- **CV API hardening (`cv-engine/api.py`):** Constant-time `CV_API_KEY` (`X-API-Key`) protects `/analyze-tracks`, `/api/infer-image`, `/api/evaluation/conflicts`, and ALL mutating `/api/simulation/*` endpoints; `_sim_lock = threading.Lock()` prevents concurrent state races; finite-float & list-length validation enforced; configurable CORS.
- **Docker security:** `cv-engine/.dockerignore` blocks `.env*` secrets; `Dockerfile` runs as non-root `appuser` with `HEALTHCHECK`.
- **SSRF & Archive Security:** `worker.py` blocks metadata/loopback/unapproved private IPs (tested); dataset extractor blocks ZipSlip path traversal (tested).
- **Supabase RLS & Edge Functions:** All 5 migrations synced remotely; anonymous REST returns `HTTP 401`; Edge Functions reject unauth/bad keys (`401`) and invalid UUIDs (`400`).
- **Frontend Security:** Live Vercel deployment serves `CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`; safe internal redirects; DOM-based Leaflet popups; formula-safe CSV export; fail-closed middleware.

## Open Security Item (User Action Required)
- **Classic Supabase PAT (`sbp_...`) rotation:** Revoke the token previously pasted into chat at `https://supabase.com/dashboard/account/tokens`.
