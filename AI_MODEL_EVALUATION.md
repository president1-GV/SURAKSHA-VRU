# AI / ML & Surrogate Safety Evaluation — SURAKASHA-VRU

**Date:** 2026-12-25  
**Scope Note:** No real-world Indian road video dataset or YOLO model weights are bundled in this workspace. All numbers below strictly distinguish **offline synthetic geometry unit tests (`SIMULATED`)** from **unperformed real-world evaluations (`UNVERIFIED`)**.

## 1. Surrogate Safety & Risk Engine (Verified Offline — `SIMULATED`)

| Check | Status | Details |
|---|---|---|
| 2D constant-velocity TTC math | PASS | Verified on converging crossing, parallel non-conflicting, diverging paths, uncalibrated image space, and non-finite kinematics |
| Conflict-zone occupancy PET | PASS | Verified on valid exit/entry pairs, overlapping occupancy, missing timestamps, invalid exit-before-entry, event capping, and stale entry pruning |
| Explainable Risk Engine | PASS | Produces `LOW`, `MEDIUM`, `HIGH`, `UNKNOWN` with evidence, limitations, and explicit non-probability disclaimer |
| Degraded-state safety | PASS | Suppresses warnings (`UNKNOWN` / `DEGRADED`) on uncalibrated cameras or confidence < 0.45 |
| Alert cooldown deduplication | PASS | Suppresses repeated `HIGH` alerts within `alert_cooldown_s` (5.0s) and prunes expired map keys |
| Configurable road-user classes | PASS | Verified adding `auto_rickshaw` purely via config without modifying detection/risk code |

| Video quality intelligence (`video_quality.py`) | PASS | Real OpenCV/NumPy Laplacian blur, brightness, contrast, glare, and dark-frame checks verified (`test_real_opencv_dark_frame_flagged_degraded`, `test_missing_frame_is_unusable`) |
| Road-safety orchestrator (`orchestrator.py`) | PASS | 10 reproducible offline `SIMULATED` demo scenarios verified (`test_all_10_demo_scenarios_run_and_return_expected_band`) |

> **Important:** The heuristic `risk_score` (0–100) is an interpretable surrogate safety index, **NOT** a calibrated collision probability.

## 2. Real-World Computer Vision Metrics (`NOT RUN / NOT CONFIGURED`)

| Metric | Status | Blocker |
|---|---|---|
| Precision / Recall / F1 / mAP (YOLO detector) | NOT CONFIGURED | `opencv-python-headless` & `numpy` are installed locally, but `ultralytics` and licensed weights (e.g., review ITD v1.2 CC BY-NC 4.0) are not installed |
| Class-wise performance (two-wheeler, pedestrian, auto-rickshaw) | NOT RUN | Requires licensed weights + held-out Indian dataset |
| ByteTrack ID switches / tracking continuity | NOT RUN | Requires video sequences + ground-truth track annotations |
| Daylight / night / rain / occlusion evaluation | NOT RUN | Requires controlled, authorized multi-condition Indian road footage |
| TTC / PET estimation error vs ground truth | NOT RUN | Requires calibrated field footage with manual/sensor reference timings |
| Real-world crash / fatality reduction | NOT CLAIMED | Cannot be claimed without a properly designed, permissioned before/after field study with exposure counts |

## 3. Dataset Provenance Summary

Preserved verbatim from `RESEARCH_AND_PDF_ANALYSIS.md` and `docs/DATASET_AND_RESEARCH_REFERENCES.md`:

- **MoRTH *Road Accidents in India 2024*** — National victim baseline (not used for ML training).
- **ITD v1.2 (IIT Roorkee, COMSNETS 2024)** — Candidate dataset (`CC BY-NC 4.0` weights — **not downloaded/used in this workspace**).
- **IDD (IIIT Hyderabad)** — Candidate unstructured road-scene dataset (**not downloaded/used; no TTC/PET near-miss labels**).
- **FHWA SSAM & VISSIM-SSAM Kolkata 2024** — Methodology references only; published metrics belong strictly to original authors.
