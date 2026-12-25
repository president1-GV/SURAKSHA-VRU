# Final Engineering Acceptance Report — SURAKASHA-VRU

**Executed Run ID:** `accept_20261225T043156Z`  
**Automated Test Suite:** **52/52 PASSED** (`failed=0`, `skipped=0`)  
**Evidence Bundle:** `evidence/runs/accept_20261225T043156Z/` (`report.json`, `test_report.json`, `config_snapshot.json`, `metrics.csv`, `report.html`, `checksums.sha256`)

| ID | Mandatory Question | Status | Verified Evidence |
|---|---|---|---|
| **Q1** | Can it detect an actual developing conflict? | **VERIFIED** | `S04` reached `HIGH_RISK` via 2D TTC using real `RiskEngine` (SIMULATION); real Eclipse SUMO + TraCI episode detected conflicts |
| **Q2** | Can it explain why the risk is high? | **VERIFIED** | 100% of `HIGH_RISK` assessments across S01–S20 matched numerical evidence (`summary`, `threshold_version`, TTC/PET, `limitations`) |
| **Q3** | Can it distinguish safe movement from dangerous movement? | **VERIFIED** | Safe/yielding/staggered scenarios (`S01`, `S03`, `S14`, `S19`, `S20`) produced **0** false `HIGH_RISK` alerts while `S04` triggered `HIGH_RISK` |
| **Q4** | Can it operate with real Indian traffic footage? | **IMPLEMENTED_UNVERIFIED** | Real IDD (1,049 imgs, 12,636 boxes) + fine-tuned YOLOv8n (held-out F1=`0.3187`, mAP50=`0.2186`) + real MOTOR 1080p@30fps replay verified; roadside homography calibration & GPU high-res retraining pending |
| **Q5** | Can it demonstrate a reproducible simulation? | **VERIFIED** | Eclipse SUMO 1.29 + TraCI executed + identical-seed `S04` runs matched exactly |
| **Q6** | Can it measure missed incidents and false alarms? | **IMPLEMENTED_UNVERIFIED** | Conflict evaluator verified on **SIMULATION GT** (`TP=9, FP=3, FN=0, P=0.75, R=1.0, F1=0.8571` — honest FPs on `S02`/`S13`/`S17`); real-world conflict GT honestly reports `NOT EVALUABLE — Ground-truth annotations required.` |
| **Q7** | Can it produce evidence from an actual execution? | **VERIFIED** | JSON, CSV, HTML, config snapshot & SHA-256 checksums generated and served in `/dashboard/acceptance` |
