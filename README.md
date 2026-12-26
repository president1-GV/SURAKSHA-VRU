# SURAKSHA-VRU

## Project Overview

SURAKSHA-VRU is a computer-vision and road-safety analytics platform targeting pedestrian and motorized two-wheeler interactions in India. It combines object detection, multi-object tracking, calibrated surrogate safety indicators (TTC/PET), uncertainty-aware risk states, an interactive 3D simulation environment, and a secured Supabase-backed operator dashboard.

## Official Demo Video (120s · 1080p · 30 FPS)

[![SURAKSHA-VRU Official 120s Demo — Auto-Playing Preview (Click for Full 1080p MP4 with Female Narration)](demo/SURAKSHA_VRU_Demo_120s_AutoPlay.gif)](https://github.com/president1-GV/SURAKSHA-VRU/releases/download/v1.0-demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4)

- **Auto-play note:** GitHub strips `<video autoplay>` tags and blocks auto-playing audio inside `README.md` for security, so the **full 120-second demo runs automatically above as a looping preview** (`720×405`, `6.05 MB`). Click it (or the link below) for the **full 1080p 30 FPS MP4 with Indian English female narration**.
- **Full MP4 with Audio (20.5 MB):** [GitHub Release (`v1.0-demo`)](https://github.com/president1-GV/SURAKSHA-VRU/releases/download/v1.0-demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4) · [Repository file (`demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4`)](demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4)
- **Editing Breakdown & Compliance Report:** [demo/SURAKSHA_VRU_Official_Demo_Report.md](demo/SURAKSHA_VRU_Official_Demo_Report.md)
- Built strictly from genuine screen recordings of the live website (`https://suraksha-vru.vercel.app/`), with Indian English female narration (`en-IN-NeerjaExpressiveNeural`), zero background music, and zero stock or AI-generated scenes.

## Problem Statement

According to the Ministry of Road Transport and Highways (*Road Accidents in India 2024*), India recorded 4,87,707 reported road accidents and 1,77,175 fatalities, including 81,780 two-wheeler deaths (46.2%) and 36,526 pedestrian deaths (20.6%). MoRTH impacting-vehicle tables also report two-wheelers as the impacting vehicle in approximately 28.4% of pedestrian fatalities. SURAKSHA-VRU focuses specifically on detecting developing pedestrian–two-wheeler conflicts at uncontrolled crossings and mixed-traffic sites rather than claiming to prevent all road fatalities.

## Core Features

- Authenticated operator dashboard consolidated into seven primary categories preserving all 24 routes (`Command Center`, `Live Monitoring`, `Risk Intelligence`, `3D Simulation Lab`, `Data & Analytics`, `Alerts & Devices`, `Administration`).
- Modular Python detection, tracking, road-plane homography calibration, 2D constant-velocity TTC, and conflict-zone PET risk engine.
- Uncertainty-aware risk classification (`LOW`, `MEDIUM`, `HIGH`, `UNKNOWN` / `DEGRADED`) suppressing warnings when calibration or visibility is insufficient.
- Local OpenCV privacy anonymization module (`cv-engine/cv_engine/privacy.py`) for Gaussian and pixelate ROI blurring prior to clip retention.
- Headless Eclipse SUMO 1.29 + TraCI trace integration and Three.js WebGL 3D Digital Twin (`S01`–`S25`, six camera presets, Baseline A/B/C comparisons).
- Officer incident review workflow (`OPEN`, `UNDER_REVIEW`, `CONFIRMED_NEAR_MISS`, `FALSE_POSITIVE`, `DISMISSED`, `CLOSED`) with append-only audit logging.
- Dataset QA and split-leakage verification interface, Leaflet/OpenStreetMap hotspot map over real event rows, and formula-safe CSV export separating `REAL` and `SIMULATED` records.

## System Architecture

```text
Authorized Camera / Uploaded Video / SUMO Trace
  -> Python CV & Risk Engine (cv-engine/)
       OpenCV quality checks -> YOLO + ByteTrack -> Homography -> TTC/PET -> RiskEngine
       Optional local privacy blur (cv_engine/privacy.py)
  -> Supabase Backend (supabase/)
       PostgreSQL 17 (RLS) + Auth + Private Storage + Realtime + Deno Edge Functions
  -> Next.js 16 Operator Dashboard (suraksha-app/)
       7 primary categories (24 preserved routes) + Three.js 3D Digital Twin + Leaflet/OSM
```

## Technology Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Three.js, Leaflet, OpenStreetMap.
- **Backend & Database:** Supabase (PostgreSQL 17, Row Level Security, Auth, private Storage, Realtime, Deno 2 Edge Functions with `@supabase/server@1`).
- **CV, Risk & Simulation:** Python 3.12/3.14, FastAPI, Pydantic, NumPy, OpenCV headless, Ultralytics YOLOv8n, ByteTrack, Eclipse SUMO 1.29 + TraCI.
- **Hardware Interface (scaffold only):** ESP32 alert beacon firmware (`hardware/esp32_alert_beacon/`).

## System Workflow

1. **Ingestion:** Authorized video file, camera source, or simulated SUMO/TraCI track stream enters validation (SSRF checks in `worker.py`).
2. **Quality & Perception:** Frame quality metrics flag dark, blurred, or obstructed frames; detector and ByteTrack emit tracked road-user boxes.
3. **Calibration & Kinematics:** Ground-plane homography maps image coordinates to metres; uncalibrated views remain explicitly `UNCALIBRATED_IMAGE_SPACE`.
4. **Conflict & Risk Assessment:** `ttc_pet.py` calculates 2D closest-point-of-approach TTC and observed conflict-zone PET; `risk_engine.py` classifies risk with reason codes and cooldown deduplication.
5. **Storage & Delivery:** Events persist via `ingest-risk-event` into PostgreSQL with idempotency keys; alert lifecycle tracks `PENDING`, `QUEUED`, `SENT`, `ACKNOWLEDGED`, `FAILED`, and `EXPIRED`.
6. **Review & Analytics:** Operators review events via `review-incident`, inspect spatial hotspots, and export separated CSV logs.

## Frontend

`suraksha-app/` implements the public research pages (`/`, `/technology`, `/research`, `/privacy`, `/terms`), authentication routes (`/auth/*`), and 24 authenticated `/dashboard/*` routes grouped under seven primary sidebar categories with contextual sub-navigation tabs, breadcrumbs, collapsible desktop sidebar, quick-jump slug/label search, and responsive mobile drawer.

## Backend

- **Supabase (`supabase/`):** 5 applied migrations (core schema, hardened RLS, organisations/calibrations, ML pipeline/datasets, digital twin simulation), 1 staged multi-tenant RLS migration (`20261225180000_multi_tenant_org_rls.sql`), and 3 deployed Edge Functions (`health`, `ingest-risk-event`, `review-incident`).
- **Python CV Service (`cv-engine/`):** FastAPI service (`api.py`), video/stream worker (`worker.py`), calibration, trajectory, TTC/PET, conflict-zone, privacy blur, and SUMO adapters.
- **Next.js API Routes:** `/api/health` and `/api/cv/analyze`.

## AI/ML and Risk Engine

- **Detector:** Ultralytics `YOLOv8n` fine-tuned for 50 epochs on an NVIDIA RTX 3050 (`imgsz=640`, 8 Indian traffic classes including `auto_rickshaw` and `two_wheeler_rider`). Held-out 517-image test metrics: precision `0.6024 -> 0.7564`, recall `0.2234 -> 0.3882`, micro F1 `0.3259 -> 0.5131`, `mAP@50 = 0.4308`, `mAP@50-95 = 0.2693`, `26.81 FPS`.
- **Surrogate Safety Measures:** 2D constant-velocity TTC requires valid calibration and closing speed above `0.3 m/s`. PET is reported only when both conflict-zone entry and exit timestamps are observed. Risk scores are heuristic indices (`0–100`), not calibrated crash probabilities.
- **Simulation Benchmark:** Controlled `S01`–`S25` suite (`SIMULATION_BENCHMARK`, not real-world road accuracy) compares Baseline A (`F1=0.6061`, `FP=13`), B (`F1=0.6250`, `FP=12`), C (`F1=0.6667`, `FP=10`), and proposed engine (`F1=0.8333`, `FP=4`).

## Security and Authentication

- **Auth & Sessions:** Supabase Auth with `@supabase/ssr`; fail-closed middleware (`src/lib/middleware.ts`) redirects unauthenticated or misconfigured `/dashboard/**` requests to `/auth/login`.
- **Authorization & RLS:** Postgres RLS enabled on exposed tables using `TO authenticated` and `app_metadata.role` (never `user_metadata`). Anonymous REST access is revoked (`HTTP 401`).
- **Redirect & Input Guards:** `safeInternalPath` blocks external, `//`, `/\`, and control-character redirects. Edge Functions validate UUIDs, finite numbers, enums, and array bounds.
- **API & Container Hardening:** `cv-engine/api.py` uses constant-time `hmac.compare_digest` for `X-API-Key`, request-scoped configuration, and fails closed (`HTTP 503`) if `CV_ENV=production` lacks `CV_API_KEY`. `Dockerfile` uses non-root `appuser`, `HEALTHCHECK`, and hardened `.dockerignore`.
- **HTTP Headers:** Full `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` in `suraksha-app/next.config.ts`.
- **CSV Export Safety:** Formula-injection neutralization via `escapeCsvCell`.

## Dataset Integration

Raw datasets and model weights are excluded from Git via `.gitignore`; lightweight manifests, split checks, and preview assets remain tracked.

- **IDD (`izzako/IDD_Detection_CPPE5` subset / IIIT Hyderabad):** 1,755 clean images, 20,313 annotations across sequence-grouped splits (`732` train / `506` val / `517` test, leakage check passed).
- **MOTOR riding video:** Permitted replay clips used for ByteTrack verification (`suraksha-app/public/pipeline/motor_demo.mp4`).
- **ITD v1.2 (IIT Roorkee):** Reference repository & sample images; full dataset requires author request (`CC BY-NC 4.0` pretrained weights).
- **INDIAN_ROAD subset:** Machine-generated labels quarantined pending human QA.
- **SIDDI:** Access-gated; documented in `docs/DATASET_CATALOG.md`.

## Repository Structure

```text
SURAKSHA-VRU/
├── ai_engine/
├── cv-engine/
│   ├── cv_engine/            # calibration, config, conflict_zone, privacy, risk_engine, trajectory, ttc_pet, video_quality
│   ├── evaluation/           # baseline_comparison, benchmark_privacy_blur, conflict_evaluator, run_acceptance_suite
│   ├── simulation/           # SUMO network builder, TraCI adapter, S01-S25 scenario engine
│   └── tests/                # 59 unittest cases
├── datasets/
│   ├── manifests/
│   └── reports/
├── docs/                     # Canonical technical documentation
├── hardware/
│   └── esp32_alert_beacon/   # Firmware scaffold (not physically connected)
├── safecross-dashboard/      # Preserved static prototype
├── scripts/
├── supabase/
│   ├── functions/            # health, ingest-risk-event, review-incident
│   └── migrations/           # 5 applied + 1 staged multi-tenant RLS migration
├── suraksha-app/
│   ├── public/pipeline/      # Metrics JSONs, plots, gallery previews, motor_demo.mp4
│   └── src/                  # Next.js 16 app, components, lib
├── training/
├── .env.example
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
├── Makefile
├── RESEARCH_AND_PDF_ANALYSIS.md
├── SECURITY.md
└── README.md
```

## API Documentation

- `GET /api/health` (Next.js): Public status returning `{status, service, supabase_configured, cv_service_configured, timestamp}`.
- `POST /api/cv/analyze` (Next.js): Authenticated server proxy to the CV engine.
- `GET /functions/v1/health` (Supabase Edge): Public Edge Function health probe.
- `POST /functions/v1/ingest-risk-event` (Supabase Edge): Secret-authenticated ingestion endpoint with schema and UUID validation.
- `POST /functions/v1/review-incident` (Supabase Edge): User-JWT authenticated review endpoint restricted to officer/analyst/admin roles.
- `GET /health`, `GET /status`, `GET /config/classes`, `POST /analyze-tracks` (FastAPI `cv-engine/api.py`): Track analysis secured with `X-API-Key` header.

## Research References

- [MoRTH — Road Accidents in India 2024](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf)
- [MoRTH — Official Reports Archive](https://morth.gov.in/reports)
- [ITD — Indian Traffic Dataset v1.2 (COMSNETS 2024)](https://github.com/tsim-iitr/ITD-Indian-traffic-dataset)
- [IDD — India Driving Dataset (IIIT Hyderabad)](https://idd.insaan.iiit.ac.in/)
- [IDD-PeD — Pedestrian Intention & Trajectory](https://cvit.iiit.ac.in/research/projects/cvit-projects/iddped)
- [Chennai Vehicle Trajectory Dataset (Zenodo, CC BY 4.0)](https://doi.org/10.5281/zenodo.18341896)
- [IIT Delhi TRIPC — Road Safety Data to Action](https://tripc.iitd.ac.in/assets/publication/Road%20Safety%20Data%20to%20Action%20report.pdf)
- [Integrated VISSIM–SSAM Crossing Study (2024)](https://doi.org/10.1016/j.cstp.2024.101153)
- [Pedestrian–Vehicle Interaction at Unsignalised Intersections](https://pubmed.ncbi.nlm.nih.gov/31677475/)
- [FHWA — Surrogate Safety Assessment Model (SSAM)](https://www.fhwa.dot.gov/publications/research/safety/08051/)
- [ByteTrack Paper](https://arxiv.org/abs/2110.06864)
- [OpenCV Documentation](https://docs.opencv.org/4.x/)

## Deployment

- **Frontend:** Deployed on Vercel at https://suraksha-vru.vercel.app (root directory: `suraksha-app`).
- **Backend:** Linked Supabase project `vajbplvyvnimwnbwcpyr` with 5 applied migrations and 3 deployed Edge Functions.
- **CV Engine:** Containerized via `cv-engine/Dockerfile` (`uvicorn api:app --host 0.0.0.0 --port 8000`). Set `CV_ENV=production` and `CV_API_KEY` for authenticated deployments.

## Limitations

- Pedestrian recall on held-out 640px IDD test images is `0.2698` (up from `0.2080` at 512px); expanded Indian datasets and further fine-tuning are required before field use.
- Physical ESP32 warning hardware and authorized roadside RTSP CCTV streams are not connected.
- Headless OpenCV in the test environment lacks Haar XML cascades (`FACE_CASCADE_UNAVAILABLE`, `PLATE_CASCADE_UNAVAILABLE`); detector-ROI pixelate blurring (`8.3 ms` mean, `120.48 FPS`) requires manual QA and Indian HSRP plate validation.
- Multi-tenant organisation RLS (`supabase/migrations/20261225180000_multi_tenant_org_rls.sql`) is staged but not applied; live DB currently has 0 organisations and 2 `VIEWER` profiles with `organisation_id = null`.
- Remote `rls_auto_enable()` permissions (`SEC-09`) and remote Supabase Auth policies (`SEC-10`) require owner dashboard inspection.
- No real-world conflict ground-truth evaluation (`200+` field clips) or fatality-reduction claim is established.
