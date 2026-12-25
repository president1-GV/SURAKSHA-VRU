# Implementation Status Matrix — SURAKSHA-VRU

**Date:** 2026-12-25  
Allowed statuses: `VERIFIED_WORKING` | `IMPLEMENTED_NOT_VALIDATED` | `PARTIALLY_IMPLEMENTED` | `SIMULATED_ONLY` | `MISSING` | `BLOCKED_EXTERNAL_DEPENDENCY` | `FIXED_AND_VERIFIED`

| Feature | Expected | Existing Status | Evidence | Changes Made | Final Status |
|---|---|---|---|---|---|
| Public landing & research portal | MoRTH 2024 evidence & scope | Live (`HTTP 200`) | `https://suraksha-vru.vercel.app/` | Audited live headers & copy | VERIFIED_WORKING |
| Auth & fail-closed proxy | Redirect unauth `/dashboard/**` | Live (`HTTP 307`) | `src/lib/middleware.ts` | Verified fail-closed env check | VERIFIED_WORKING |
| Open-redirect guard | Block `//` and `/\` redirects | Live (`HTTP 307` → login) | `src/lib/security.ts` | Tested live on `/auth/callback` | VERIFIED_WORKING |
| Edge Functions (`health`, `ingest-risk-event`, `review-incident`) | Strict auth & validation | Active on Supabase | Live `HTTP 200` / `401` / `401` | Audited code; noted non-atomic review insert (P2) | VERIFIED_WORKING |
| Supabase RLS & migrations (5/5) | Zero anon access, RLS on all tables | 5/5 applied remotely | `supabase migration list --remote`, `anon` `HTTP 401` | Made `20261225080000` idempotent & added `20261225120000` | VERIFIED_WORKING |
| Multi-tenant org isolation (`SEC-08`) | Strict per-org row isolation | Auth-only `SELECT` on `organisations`/`calibrations` | `20261224181000_orgs_and_calibrations.sql` | Documented honestly as single-owner prototype gap | PARTIALLY_IMPLEMENTED |
| Docker container image (`cv-engine`) | Builds & starts `api.py` cleanly | Missing `simulation/` & `evaluation/` COPY | `cv-engine/Dockerfile` | Added `COPY simulation`, `evaluation`, `datasets`, `worker.py`, `train_yolo.py` | FIXED_AND_VERIFIED |
| 2D TTC / PET / homography engine | Mathematically valid + degraded gates | 53/53 unit tests PASS | `cv-engine/cv_engine/{ttc_pet,calibration,risk_engine}.py` | Verified converging/parallel/diverging/uncalibrated cases | VERIFIED_WORKING |
| Eclipse SUMO 1.29 + TraCI Digital Twin | Real compiled network + TraCI telemetry | 70 frames, 13 tracks, 12 conflicts | `digital_twin_telemetry.json` | Built & fixed coordinate offset & route sorting | VERIFIED_WORKING |
| Three.js WebGL 3D Digital Twin | Interactive 3D scene + 6 views | Live on `/dashboard/simulation` | `DigitalTwin3D.tsx`, `BUILD_EXIT=0` | Added 6 camera presets, Indian vehicle meshes, weather, overlays | VERIFIED_WORKING |
| Scenarios `S01`–`S25` | Reproducible deterministic suite | 25/25 implemented | `scenarios.py`, `digital-twin-engine.ts` | Expanded `S01`–`S20` → `S01`–`S25` + tests | VERIFIED_WORKING |
| Baseline A/B/C vs SURAKSHA-VRU | Comparative FP/FN benchmark | Executed on `S01`–`S25` | `baseline_comparison.json` | Cut FP `13 → 4`, F1 `0.6061 → 0.8333` (`SIMULATION_BENCHMARK`) | SIMULATED_ONLY |
| Evaluator Command Centre | 10-card hub + 95 Qs + 7 Qs | Live on `/dashboard/evaluator` | `src/app/dashboard/evaluator/page.tsx` | Added 95-Q bank, CSV export, 14-step demo launcher | VERIFIED_WORKING |
| Dataset Intelligence Centre | Real Indian dataset QA & quarantine | 1,049 IDD imgs, 4 MOTOR MP4s, 4 quarantined | `/dashboard/datasets`, `pipeline_summary.json` | Verified provenance, checksums & quarantined auto-labels | VERIFIED_WORKING |
| Trained YOLOv8n detector | Real Indian road fine-tuned weights | F1 `0.2339 → 0.3187` (150 held-out imgs) | `models/trained/suraksha_vru_yolov8n.pt` | Tested live `/api/infer-image`; recall `0.203` needs GPU 640px retrain | IMPLEMENTED_NOT_VALIDATED |
| Live roadside CCTV stream | Continuous RTSP camera feed | Not connected | `/api/health` (`cv_service_configured: false`) | UI displays honest disconnected/empty state | BLOCKED_EXTERNAL_DEPENDENCY |
| Physical warning hardware (ESP32 LED/buzzer) | Confirmed physical alert delivery | Not connected | `/dashboard/devices` (`DISCONNECTED`) | Alert state machine tested via `S15` (`Failed`) | BLOCKED_EXTERNAL_DEPENDENCY |
| Automated face / number-plate blurring | Redact PII prior to upload | Documented policy only | `docs/KNOWN_LIMITATIONS.md` | Not implemented in upload pipeline | MISSING |
| Real-world conflict GT & fatality reduction proof | Field pilot evaluation | Zero fabricated claims | `acceptance_report.json` (`NOT EVALUABLE`) | Needs 200+ hand-labeled real clips & approved pilot | BLOCKED_EXTERNAL_DEPENDENCY |
