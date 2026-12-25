# Deployment & Startup Guide — SURAKASHA-VRU

## Verified Live Infrastructure
- **Frontend (Vercel):** `https://suraksha-vru.vercel.app` (PR #4 `dpl_HyyfNXXN2hkkc6oHJeDSa4jvboSo` live; **new `/dashboard/acceptance`, `/dashboard/testing`, and stale-feed updates require pushing & redeploying this branch**)
- **Backend / Database / Auth / Storage / Realtime (Supabase):** `vajbplvyvnimwnbwcpyr` (`https://vajbplvyvnimwnbwcpyr.supabase.co`)
  - **All 5 migrations applied & synced remotely** (`20261224173958` .. `20261225120000`)
  - **3 Edge Functions live:** `health`, `ingest-risk-event`, `review-incident`

## Exact Startup Commands (Local)
```powershell
# 1. Start Python CV + Digital Twin API (FastAPI + YOLO + SUMO/TraCI)
cd cv-engine
$env:CV_API_KEY="replace-with-local-secret"
uvicorn api:app --host 127.0.0.1 --port 8000

# 2. Run reproducible Acceptance & Evidence Suite (generates JSON/CSV/HTML + SHA-256)
python cv-engine\evaluation\run_acceptance_suite.py

# 3. Start Next.js 16 Command Centre
cd suraksha-app
npm run dev
```

## Persistent Worker Deployment Notes
- Host `cv-engine/Dockerfile` (protected by `.dockerignore`, runs as non-root `appuser`, includes `HEALTHCHECK`) on a persistent CPU/GPU container — **never** run continuous YOLO inference or SUMO inside serverless Edge Functions.
- Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `CV_API_KEY` as container secrets, and set `NEXT_PUBLIC_CV_SERVICE_URL` on Vercel.
