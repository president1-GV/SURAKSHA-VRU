# Existing Architecture — SURAKASHA-VRU

## Verified Repository Layout

- `suraksha-app/` — Next.js 16.5.3 (App Router, React 19.3.1, TypeScript 5, Tailwind CSS v4, Leaflet, Zod, `@supabase/ssr`) deployed on Vercel (`https://suraksha-vru.vercel.app`).
- `supabase/` — Primary backend platform (`vajbplvyvnimwnbwcpyr`, Postgres 17):
  - `migrations/` — 3 additive SQL migrations defining 13 RLS-protected tables (`organisations`, `profiles`, `cameras`, `camera_calibrations`, `video_sources`, `processing_jobs`, `detections`, `trajectories`, `devices`, `risk_events`, `alerts`, `incidents`, `audit_logs`), `suraksha_private` helper schema, private Storage buckets (`video-uploads`, `incident-evidence`, `safety-reports`), Realtime publication, and `v_location_risk_summary` (`security_invoker = true`).
  - `functions/` — 3 Deno 2 Edge Functions using `npm:@supabase/server@1`: `health` (`auth: 'none'`), `ingest-risk-event` (`auth: 'secret'`), `review-incident` (`auth: 'user'` with `issuer` pinned).
  - `config.jsonc` — Platform config with `verify_jwt = false` on `health` and `ingest-risk-event`, `verify_jwt = true` on `review-incident`, and Vercel redirect URLs configured (currently uncommitted local modification).
- `cv-engine/` — Modular Python computer-vision & surrogate safety engine:
  - `cv_engine/config.py` — Configurable road-user class mapping (`pedestrian`, `two_wheeler`, `bicycle`, `car`, `bus`, `truck` + dynamic registration e.g. `auto_rickshaw`) and versioned thresholds.
  - `cv_engine/calibration.py` — Homography-based pixel-to-ground projection (`CALIBRATED`, `PARTIAL`, `UNCALIBRATED_IMAGE_SPACE`).
  - `cv_engine/trajectory.py` — Rolling track history buffer with constant-velocity estimation and variance tracking.
  - `cv_engine/ttc_pet.py` — 2D closest-point-of-approach TTC and conflict-zone occupancy PET.
  - `cv_engine/conflict_zone.py` — Ray-casting polygon conflict-zone tracker for PET events.
  - `cv_engine/risk_engine.py` — Explainable heuristic risk engine (`LOW`, `MEDIUM`, `HIGH`, `UNKNOWN`), degraded-state suppression, and alert cooldown.
  - `cv_engine/pipeline.py` — Truthful runtime capability checker for OpenCV, NumPy, Ultralytics, and weights (`opencv_installed: true`, `numpy_installed: true`, `ultralytics_installed: false` locally).
  - `cv_engine/video_quality.py` — Real OpenCV/NumPy frame quality analyzer (brightness, contrast, glare, blur via Laplacian variance).
  - `cv_engine/orchestrator.py` — `RoadSafetyOrchestrator` combining video quality, tracking, trajectory prediction, conflict-zone PET, TTC, hybrid 0–100 risk index, and explanations.
  - `cv_engine/demo_scenarios.py` — 10 reproducible offline `SIMULATED` test scenarios.
  - `cv_engine/supabase_bridge.py` — Server-to-server HTTP bridge posting to `ingest-risk-event` via `SUPABASE_SECRET_KEY`.
  - `api.py` — Optional FastAPI wrapper (`/health`, `/status`, `/config/classes`, `/analyze-tracks`).
  - `run_demo.py` — Offline reproducible `SIMULATED` 5-scenario benchmark.
  - `Dockerfile` — Container definition (untracked local file; missing `.dockerignore`).
- Legacy & research files (preserved): `README.md`, `RESEARCH_AND_PDF_ANALYSIS.md`, `SafeCross-AI-Research-Report.*`, `SURAKSHA-VRU-Research-Library.*`, `safecross-dashboard/index.html`, `docs/`.

## Alignment with Target Architecture

| Target Layer | Existing Implementation | Decision |
|---|---|---|
| Frontend | Next.js 16 + TypeScript + Tailwind + Leaflet/OSM | **Retain & repair** (already live on Vercel) |
| Primary Backend / Auth / DB / Realtime / Storage | Supabase Postgres 17 + Auth + RLS + Edge Functions + Storage | **Retain & harden** (no duplicate backend needed) |
| AI/CV & Risk Engine | Python `cv-engine/` + optional FastAPI | **Retain, fix concurrency/security bugs & bound memory** |
| Alert Hardware | Schema & truthful lifecycle (`PENDING`..`ACKNOWLEDGED`/`FAILED`) | **Keep truthful; no fake hardware delivery** |
| Video Inference (YOLO + ByteTrack) | Optional dependency wrapper (`pipeline.py`) | **Document as `NOT CONFIGURED` until weights/deps installed** |

## Current Data Flow

```text
Browser (suraksha-vru.vercel.app)
  ├─ Supabase Auth (@supabase/ssr + proxy.ts + layout.tsx)
  ├─ PostgREST + RLS (cameras, risk_events, incidents, alerts, devices, video_sources, v_location_risk_summary)
  ├─ Supabase Realtime (risk_events changes)
  ├─ Private Storage (video-uploads bucket, max 200 MB)
  └─ Next.js /api/health

Python CV Service (cv-engine/ - local/container)
  ├─ Optional FastAPI (/health, /status, /config/classes, /analyze-tracks)
  └─ SupabaseIngestClient -> POST /functions/v1/ingest-risk-event (apikey: SUPABASE_SECRET_KEY)
                                 ├─ Insert risk_events (idempotency_key dedup)
                                 └─ Insert alerts (PENDING / UNACKNOWLEDGED on HIGH non-suppressed)
```
