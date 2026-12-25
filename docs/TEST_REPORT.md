# Test Report — SURAKASHA-VRU

**Executed Run ID:** `accept_20261225T043156Z`  
**Total Python Tests Executed:** **52** (`PASSED: 52`, `FAILED: 0`, `SKIPPED: 0`, `BLOCKED: 0`)

## Test Suites Verified
- `test_api_integration.py` — `/health`, `/status`, `/api/demo/*`, `/api/infer-image` API key `401`, `415`, `413`, and real trained YOLOv8n inference `200`.
- `test_conflict_evaluator.py` — empty GT `NOT_EVALUABLE`, 1:1 matching & cooldown dedup (`TP/FP/FN/P/R/F1/missed rate/false alerts/hr`), explanation consistency checker.
- `test_conflict_zone.py` — polygon ray-casting & occupancy PET.
- `test_dataset_pipeline.py` — bbox clamping, class mapping, **ZipSlip path traversal blocked**.
- `test_dataset_prep.py` — duplicate/empty filtering & zero-leakage sequence splitting.
- `test_digital_twin.py` — **S01–S20** catalog, S01/S04/S07/S11/S13/S14/S15/S16/S17/S19/S20, controls lifecycle, and **real Eclipse SUMO 1.29 + TraCI integration**.
- `test_orchestrator_and_quality.py` — 10 demo scenarios, missing frame & OpenCV dark-frame quality degradation.
- `test_risk_pipeline.py` — TTC converging/parallel/diverging/uncalibrated/low-confidence/stale/PET/auto-rickshaw/cooldown.
- `test_security_and_bridge.py` — unconfigured bridge, insecure HTTP URL rejection, non-finite & future observation guards, conflict-zone capping/pruning.
- `test_worker_pipeline.py` — real OpenCV MP4 inspection & **SSRF blocking** (metadata/loopback/unapproved private IP).

## Raw Machine-Readable Evidence
- `evidence/runs/accept_20261225T043156Z/test_report.json`
- `suraksha-app/public/pipeline/test_report.json` (rendered live in `/dashboard/testing`)
