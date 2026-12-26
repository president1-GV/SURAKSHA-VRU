# Deployment & Startup Guide — SURAKSHA-VRU

This document tracks the **verified production deployment** and **reproducible local build/test commands** for SURAKSHA-VRU. Never commit real credentials or API keys — use placeholder templates (`.env.example`, `suraksha-app/.env.example`, `cv-engine/.env.example`).

---

## Verified Production Infrastructure

| Component | Service / URL | Current Status |
|---|---|---|
| **Web Frontend & API Proxy** | Vercel (`suraksha-vru`) — [https://suraksha-vru.vercel.app/](https://suraksha-vru.vercel.app/) | **Live** (`HTTP 200`, `/api/health` OK, CSP hardened) |
| **CV & SUMO/TraCI Worker** | Railway (`cv-engine`) — `https://cv-engine-production-d7c3669d.up.railway.app` | **Live** (`ONLINE_SUMO_TRACI`, Eclipse SUMO `1.29.0`, `CV_ENV=production`) |
| **Database, Auth, Storage & Edge Functions** | Supabase (`vajbplvyvnimwnbwcpyr`) | **Live** (PostgreSQL 17, RLS, private Storage, Realtime) |
| **Edge Functions (3)** | `health`, `ingest-risk-event`, `review-incident` | **Deployed** (re-deploy after local edits) |
| **Hardware Beacon (`ESP32`)** | `hardware/esp32_alert_beacon/esp32_alert_beacon.ino` | **Pending** (`NOT_HARDWARE_VERIFIED`) |

### Database Migrations (`supabase/migrations/` — 7 Files on `main`)

| # | Migration | Status |
|---:|---|---|
| 1 | `20261224173958_suraksha_vru_core_schema.sql` | Core schema (applied) |
| 2 | `20261224175000_harden_rls_policies.sql` | RLS hardening (applied) |
| 3 | `20261224181000_orgs_and_calibrations.sql` | Orgs & 4-point calibrations (applied) |
| 4 | `20261225080000_ml_pipeline_and_datasets.sql` | Dataset & ML registry tables (applied) |
| 5 | `20261225120000_digital_twin_simulation.sql` | Digital twin simulation tables (applied) |
| 6 | `20261225180000_multi_tenant_org_rls.sql` | **Staged — owner verify/apply via Supabase SQL Editor** |
| 7 | `20261226190000_atomic_incident_review_rpc.sql` | **Staged — owner verify/apply via Supabase SQL Editor** |

> Verify migrations 6–7 in the Supabase SQL Editor (and run a two-org isolation check) before onboarding multiple external pilot organizations.

---

## Reproducible Local Setup & Startup

### Prerequisites
- Node.js `20+` and `npm`
- Python `3.12+` (with `pip` packages from `cv-engine/requirements.txt`)
- Optional: Eclipse SUMO `1.29+` for live local TraCI runs (bundled inside `cv-engine/Dockerfile`)

### 1. Environment Templates (Placeholders Only)
```powershell
Copy-Item .env.example .env
Copy-Item suraksha-app\.env.example suraksha-app\.env.local
Copy-Item cv-engine\.env.example cv-engine\.env
```

### 2. Python CV + Digital Twin Worker (`cv-engine/`)
```powershell
cd cv-engine
pip install -r requirements.txt
$env:CV_API_KEY = "<YOUR_CV_API_KEY>"
$env:CV_ENV = "development"   # use "production" in hosted deployments
uvicorn api:app --host 127.0.0.1 --port 8000
```

### 3. Next.js 16 Dashboard (`suraksha-app/`)
```powershell
cd suraksha-app
npm ci
npm run dev
```

### 4. Automated Verification & `Makefile` Targets
```powershell
# Python unit, security & simulation tests (73 tests)
cd cv-engine
python -m unittest discover -s tests -p "test_*.py" -v

# Reproducible acceptance & evidence suite (JSON/CSV/HTML + SHA-256)
python cv-engine\evaluation\run_acceptance_suite.py

# Frontend lint & production build
cd suraksha-app
npm run lint
npm run build
```

Root [`Makefile`](../Makefile) also exposes `make dataset-validate`, `make train`, `make evaluate`, `make inference`, `make test`, and `make dev`.

---

## Persistent Worker Container Deployment (Railway / Docker)
- Build from [`cv-engine/Dockerfile`](../cv-engine/Dockerfile) (protected by `.dockerignore`, installs X11/GL/font runtime libs for `eclipse-sumo`, runs as non-root `appuser`, includes `HEALTHCHECK`).
- **Never** run continuous YOLO inference or SUMO/TraCI inside serverless Edge Functions.
- Required hosted secrets (configure via platform environment settings only):
  - **Railway (`cv-engine`):** `CV_ENV=production`, `CV_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` *(optional: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` for distributed rate limiting)*
  - **Vercel (`suraksha-app`):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `CV_SERVICE_URL` *(server-only proxy target)*, `CV_API_KEY` *(must match Railway)*
- Verify live parity via `/dashboard/health` (checks all 6 layers: Next.js API, JWT session, PG17 RLS, Edge Functions, Railway CV Worker, and authenticated `/api/cv/analyze` parity).
