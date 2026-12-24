# AI/ML & Computer Vision Pipeline — SURAKSHA-VRU

Location: [`cv-engine/`](../cv-engine)

## Pipeline Architecture

```text
Authorized Camera / Video
  → YOLO Detection (optional ultralytics + licensed weights)
  → ByteTrack Tracking (ephemeral track IDs)
  → Road-Plane Homography Calibration (calibration.py)
  → Rolling Track History & Velocity Estimation (trajectory.py)
  → 2D Constant-Velocity TTC & Conflict-Zone PET (ttc_pet.py)
  → Explainable Risk Assessment Engine + Cooldown (risk_engine.py)
  → Supabase Edge Function Bridge (supabase_bridge.py → ingest-risk-event)
```

## Module Summary

- `cv_engine/config.py` — Configurable road-user classes (`pedestrian`, `two_wheeler`, `bicycle`, `car`, `bus`, `truck`) and versioned `RiskThresholds` (`1.0.0-draft`). Supports runtime registration of classes like `auto_rickshaw` without modifying tracking or risk code.
- `cv_engine/calibration.py` — `RoadPlaneCalibrator` computes RANSAC homography via OpenCV when installed; otherwise returns pixel coordinates tagged `UNCALIBRATED_IMAGE_SPACE` so metric TTC is never fabricated.
- `cv_engine/trajectory.py` — Rolling 6-sample smoothed velocity, heading, speed variance, confidence averaging, and staleness/occlusion cutoff (`max_age_s = 1.5s`).
- `cv_engine/ttc_pet.py` — Exact 2D first-contact TTC against combined collision envelope `(r_a + r_b + margin)`. Returns `ttc_s = None` when uncalibrated, diverging, negligible relative speed, outside horizon, or clearing safely. PET requires both entry/exit timestamps.
- `cv_engine/risk_engine.py` — Assigns `LOW | MEDIUM | HIGH | UNKNOWN` (`DEGRADED` system state for low confidence or uncalibrated views), heuristic score (explicitly NOT a calibrated crash probability), evidence bullets, limitations, and 5s pair cooldown deduplication.
- `cv_engine/pipeline.py` — `check_runtime_capabilities()` truthfully checks whether OpenCV, NumPy, Ultralytics, and licensed YOLO weights exist.
- `api.py` — Optional FastAPI wrapper exposing `/health`, `/status`, `/config/classes`, and `/analyze-tracks`.

## Verified Unit Tests (9/9 Passing)

Run with Python 3.14 standard library (no external installs required):

```bash
cd cv-engine
python -m unittest discover -s tests -v
```

Results (2026-12-25): `Ran 9 tests in 0.003s — OK`.
