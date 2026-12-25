# REPOSITORY_AUDIT.md — SURAKSHA-VRU

- **Audit Date:** 2026-12-25
- **Base Commit (`origin/main`):** `f0179d0e7470f2220c30e746e2ec171099a4b112` (PR #39 merged)
- **Working Branch:** `feat/enterprise-ui-competitive-audit` (separate branch; NOT deployed to production without owner approval)
- **Repository:** https://github.com/president1-GV/SURAKSHA-VRU
- **Live Production (prior `main`):** https://suraksha-vru.vercel.app/
- **CV Engine Service (Railway):** https://cv-engine-production-d7c3669d.up.railway.app

## 1. Repository Structure (Verified)

| Area | Path | Verified Contents |
| --- | --- | --- |
| Frontend (Next.js 16 + TypeScript + Tailwind) | `suraksha-app/` | 32 `page.tsx` routes (5 public + 3 auth + 24 dashboard), 2 API routes (`/api/health`, `/api/cv/analyze`), 7-group enterprise shell (`dashboard-shell.tsx`), Three.js `DigitalTwin3D.tsx`, Leaflet/OSM `hotspot-map.tsx` |
| Backend CV & Risk Engine (Python / FastAPI) | `cv-engine/` | `api.py`, `worker.py`, `Dockerfile` (non-root, deduplicated `COPY`), `cv_engine/` (calibration, conflict_zone, orchestrator, pipeline, risk_engine, supabase_bridge, trajectory, ttc_pet, video_quality), `simulation/` (Eclipse SUMO 1.29 + TraCI + S01–S25 + `export_sandbox_3d_pack.py`), `evaluation/` (`conflict_evaluator.py`, `baseline_comparison.py`, `run_acceptance_suite.py`), 53 unittest tests |
| Supabase Database & Edge Functions | `supabase/` | 6 SQL migrations (`20261224173958` .. `20261225180000`), 3 Edge Functions (`health`, `ingest-risk-event`, `review-incident`) |
| ML Training & Evaluation | `training/` | `evaluate_detector.py`, `train_detector.py`, `export_model.py`, `SURAKSHA_VRU_GPU_Training.ipynb`, real 50-epoch RTX 3050 GPU checkpoint (excluded from git) & held-out 517-image test metrics |
| Hardware Scaffold | `hardware/esp32_alert_beacon/` | `esp32_alert_beacon.ino` + `README.md` (`NOT_HARDWARE_VERIFIED` — no ESP32 connected) |
| Documentation (root) | `/` | Clean pruned root (`README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `RESEARCH_AND_PDF_ANALYSIS.md`) + 6 new audit reports on this branch |

## 2. Verified Live Production vs Git Source

| Surface | Status | Evidence |
| --- | --- | --- |
| Vercel `/api/health` | `200 OK` | `supabase_configured: true`, `cv_service_configured: true` |
| Vercel `/api/cv/analyze` | `401 Unauthorized` (unauth) | Added in PR #35; enforces Supabase JWT + server-only `CV_API_KEY` |
| Railway `/health` | `200 OK` | `service: suraksha-vru-cv-engine`, `auth_key_enabled: true` |
| Railway `POST /analyze-tracks` | `401 Unauthorized` (unauth) | Confirmed live; CORS allows `https://suraksha-vru.vercel.app` |
| Railway `/status` | `200 OK` | `opencv_installed: true`, `geometry_risk_engine_ready: true`, `ultralytics_installed: false`, `weights_present: false` |
| Authenticated Browser Audit | **Blocked** | Browser subagent hit `flash` quota limit (`429`) before this turn; unauthenticated checks + source audit performed instead |

## 3. Verified Real ML & Simulation Evidence

- **Dataset Split (leak-free):** `train=732`, `val=506`, `test=517` (`0` overlap between splits, `leakage_check_passed=true`). `INDIAN_ROAD` mirror quarantined due to noisy machine-generated labels.
- **50-Epoch GPU Detector (`suraksha_vru_yolov8n_50ep_gpu`, RTX 3050, `imgsz=512`, `IoU>=0.50`, 517 held-out test images):**
  - Pretrained COCO YOLOv8n: `P=0.6132`, `R=0.1922`, `F1=0.2927` (`auto_rickshaw F1=0.0`, `two_wheeler_rider F1=0.0`)
  - Fine-Tuned SURAKSHA-VRU: `P=0.7340`, `R=0.3463`, `F1=0.4706`, `mAP@50=0.3890`, `mAP@50-95=0.2396` (`delta F1=+0.1779`)
  - Promotion status: `PENDING_HUMAN_REVIEW`.
- **3D Digital Twin Pack (`S01–S25`):** `25` deterministic scenarios exported by `cv-engine/simulation/export_sandbox_3d_pack.py`; `21/25` exact expected-state matches (4 honest divergences retained: `S02`, `S13`, `S17`, `S23`).
- **Python Test Suite:** `53/53 OK` (last verified run).

## 4. Confirmed Remaining Blockers

1. Classic Supabase PAT (`sbp_...`) previously shared in chat must be revoked by owner at `https://supabase.com/dashboard/account/tokens`.
2. `CV_API_KEY` parity between Vercel and Railway must be verified via an authenticated `POST /api/cv/analyze` call (`200` = match, `502` = mismatch).
3. Physical 4-point meter homography calibration (`configs/camera_calibration_local.json`) remains `UNCALIBRATED_IMAGE_SPACE`.
4. Physical ESP32 LED/buzzer hardware is absent (`COM_PORTS=NONE`).
5. Human-reviewed real-world Indian conflict ground truth (`datasets/annotations/`) is empty; public IDD/MOTOR datasets do not provide conflict GT.
6. Railway container intentionally excludes PyTorch/`ultralytics` weights (lightweight CPU geometry/risk engine only).
