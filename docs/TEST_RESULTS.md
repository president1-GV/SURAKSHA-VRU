# SURAKSHA-VRU Test Results (Verified Executed Runs)

Date: 2026-12-25 · Python 3.14.3 · CUDA 12.8 (`torch 2.11.0+cu128`, RTX 3050 4 GB) · Next.js 16.5.3

| Test Case | Expected | Actual | Status | Evidence | Fix Applied |
|---|---|---|---|---|---|
| Free open-access `IDD` full shard extraction | Extract all rows without gated/restricted sources | `1,841` raw → **`1,755` unique clean images, `20,313` human-annotated boxes** | **PASS** | `datasets/manifests/dataset_version_v2.json` | Quarantined noisy `INDIAN_ROAD` auto-labels |
| Sequence-grouped split leakage check | Zero shared scene IDs across train/val/test | `leakage_check_passed: true` | **PASS** | `datasets/manifests/dataset_split_manifest.json` | None |
| **50-Epoch RTX 3050 GPU Training (`imgsz=512`)** | Real CUDA training, converging losses, saved `.pt` | **`2,247.55s`, 50/50 epochs, `val mAP@50=0.391`, `mAP@50-95=0.243`, `6.48 MB` `.pt`** | **PASS** | `training/experiments/latest_experiment.json` | Installed isolated `.venv-gpu` with `torch 2.11.0+cu128` |
| TorchScript Export (`imgsz=512`) | Valid `.torchscript` + SHA-256 registry entry | **`12.94 MB`** exported (`ba040d25dc2ed1a5`) | **PASS** | `training/evaluation/model_registry.json` | Fixed relative path bug in `export_model.py` |
| Held-Out Test Comparison (200 imgs / 517 native) | Measure COCO vs 50-ep GPU fine-tuned | **`+0.1236 P`, `+0.1649 R`, `+0.1874 F1`**, native **`mAP@50=0.3890`**, `7.1 ms/img` | **PASS** | `training/evaluation/model_comparison.json` | None |
| Real Video Demo (`MOTOR 10_074.mp4`, 1080p) | Live YOLO + ByteTrack tracking overlay | `120` frames @ **`34.84 FPS`**, **`31` unique track IDs**, `auto_rickshaw=200` | **PASS** | `datasets/reports/video_intelligence_4panel.jpg` | Eliminated false billboard box |
| Step 3 Live Camera Worker (Webcam 0, GPU) | Capture & process real local camera frames | `30/30` frames, `0` dropped, **`8.83 FPS`**, `UNCALIBRATED_IMAGE_SPACE` | **PASS** | `datasets/reports/live_camera_worker_gpu.json` + Supabase `system_health` | Fixed UTF-16 BOM read in `push_camera_heartbeat.py` |
| Supabase Live ML Sync | Upsert datasets, versions, models, metrics, evals | `7` datasets, `INDIAN-VRU-v2`, `50` epoch rows, held-out eval synced | **PASS** | `scripts/datasets/sync_to_supabase.py` | None |
| Full Python test suite (CV + Dataset + API + Sim) | All tests pass | **`53/53` OK in `7.128s`** | **PASS** | `cv-engine/tests/` | Updated `test_api_integration.py` for GPU model |
| FastAPI `POST /api/infer-image` | Real inference HTTP 200; 401/413/415 guards | Verified with `suraksha_vru_yolov8n_50ep_gpu.pt` | **PASS** | `cv-engine/tests/test_api_integration.py` | Upgraded weights preference to 50-ep GPU |
