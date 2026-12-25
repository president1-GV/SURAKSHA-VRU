# Sandbox Acceptance Report — SURAKASHA-VRU

| Requirement | Status | Evidence |
|---|---|---|
| Interactive 3D road environment | VERIFIED WORKING | `DigitalTwin3D.tsx` (Three.js `^0.188.0`, 6 camera presets, Indian LHT road, procedural vehicles) |
| Authoritative Python risk engine | VERIFIED WORKING | `sandbox_3d_pack.json` exported from `cv-engine/simulation/engine.py` + `RiskEngine` (`425.89 ms` for all 25 scenarios) |
| At least 25 deterministic scenarios | VERIFIED WORKING | `S01–S25` exported & selectable (`21/25` exact matches; 4 honest physics divergences displayed) |
| TTC & observed PET semantics | VERIFIED WORKING | Unit-tested in `test_risk_pipeline.py` & `test_conflict_zone.py`; unavailable PET explicitly labelled `UNAVAILABLE` |
| Ground-truth vs predicted separation | VERIFIED WORKING | Separate `ground_truth` & `predicted` JSON blocks + live comparison table on `/dashboard/sandbox` |
| Data provenance separation | VERIFIED WORKING | 4-mode strip (`SIMULATED`, `REAL_VIDEO`, `LIVE_CAMERA`, `DEMO`); Supabase saves go to `simulation_runs`/`simulation_events` |
| Preserved 2D TTC sandbox | VERIFIED WORKING | Retained under `"2D Formula Explorer"` tab on `/dashboard/sandbox` |
| Real dataset & model evidence | VERIFIED WORKING | IDD (1,049 imgs) + fine-tuned YOLOv8n + MOTOR 1080p replay (`/dashboard/datasets`, `/dashboard/models`, `/dashboard/ai-demo`) |
| Evaluator hub (95 Qs & 7 Mandatory Qs) | VERIFIED WORKING | `/dashboard/evaluator` + `/dashboard/acceptance` (`accept_20261225T043156Z`, 52/52 tests) |
| Ground-truth annotation workbench | VERIFIED WORKING | Live at `/dashboard/annotate` (PR #11) |
| Real-world conflict GT evaluation | BLOCKED BY EXTERNAL DEPENDENCY | Public detection datasets lack conflict start/end labels; returns `NOT EVALUABLE` |
| Calibrated field CCTV & ESP32 hardware | BLOCKED BY EXTERNAL DEPENDENCY | Requires 4 measured on-site points & connected physical warning hardware |
