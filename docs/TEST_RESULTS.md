# SURAKSHA-VRU Test Results (Verified Executed Runs)

Date: 2026-12-25 · Python 3.14.3 · Next.js 16.5.3

| Test Case | Expected | Actual | Status | Evidence | Fix Applied |
|---|---|---|---|---|---|
| Dataset SHA-256 integrity (`verify_checksums.py`) | Downloaded raw shards match recorded hashes | `7/7` verified `OK` | **PASS** | `datasets/reports/checksum_verification.json` | None |
| Archive ZipSlip protection (`test_zipslip_path_traversal_blocked`) | Block `../` and absolute paths | Raises `ValueError` | **PASS** | `cv-engine/tests/test_dataset_pipeline.py` | None |
| Unified class mapping & bbox clamping | Reject degenerate boxes; map IDD classes cleanly | All assertions pass | **PASS** | `cv-engine/tests/test_dataset_pipeline.py` | None |
| Sequence-grouped split leakage check | Zero shared scene IDs across train/val/test | `leakage_check_passed: true` | **PASS** | `datasets/manifests/dataset_split_manifest.json` | Quarantined noisy `INDIAN_ROAD` auto-labels |
| YOLOv8n real fine-tuning (`train_detector.py`) | Converging losses, rising mAP, saved `.pt` | 8 epochs, `275.83s`, `6.46 MB` `.pt` | **PASS** | `training/experiments/latest_experiment.json` | CPU fallback auto-selected (`torch+cpu`) |
| TorchScript export (`export_model.py`) | Valid TorchScript artifact + SHA-256 | `12.9 MB` exported in `3.0s` | **PASS** | `training/evaluation/model_registry.json` | None |
| Held-out test evaluation (`evaluate_detector.py`) | Baseline vs fine-tuned comparison on 150/314 imgs | `+0.1449 P`, `+0.0575 R`, `+0.0848 F1`, `mAP@50=0.2186` | **PASS** | `training/evaluation/model_comparison.json` | None |
| FastAPI `POST /api/infer-image` (real IDD JPEG) | HTTP 200 with real boxes & latency; 401/413/415 guards | Initially failed with Windows `PermissionError` on `NamedTemporaryFile` | **FIXED -> PASS** | `cv-engine/tests/test_api_integration.py` | Passed PIL `RGB` image directly to `model.predict()` |
| CV Engine + Dataset + API test suite | All 36 tests pass | **`36/36` tests OK** (run after `demo_4_critical` assertion fix) | **PASS** | `cv-engine/tests/` | Fixed `highest_risk_level == 'CRITICAL'` & `opencv_installed` assertions |
| Next.js TypeScript & production build | Zero compile/type errors | `32/32` routes compiled cleanly | **PASS** | `npm run build` exit `0` | Fixed missing `confusion_matrix_normalized.png` link |
| Vercel production deployment | Live HTTP 200 on core routes & real media | `9/9` endpoints returned HTTP `200` | **PASS** | `dpl_E9XDHqjXCnTsikkhjBbJVLxRVX88` | None |
| Supabase remote migration push | Apply ML pipeline tables | MCP returned `-32600` permission denied | **BLOCKED (Auth)** | `supabase/migrations/20261225080000_ml_pipeline_and_datasets.sql` | Owner runs `supabase db push` |
| Live RTSP / physical CCTV camera | Continuous live stream | No authorized physical CCTV connected | **NOT RUN** | `cv-engine/worker.py` ready | Connect authorized site camera |
