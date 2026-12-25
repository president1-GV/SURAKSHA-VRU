# SURAKSHA-VRU Inference, Risk Engine & Worker Architecture

## End-to-End Inference Pipeline
```text
Authorized Source (Dataset Replay / Uploaded Image / Webcam / Authorized RTSP)
  -> SSRF Guard & Source Type Validation (cv-engine/worker.py)
  -> OpenCV Frame Decoding + Monotonic Timestamping + Quality Check (video_quality.py)
  -> Trained YOLO Detector (models/trained/suraksha_vru_yolov8n.pt)
  -> ByteTrack Persistent Multi-Object Tracking
  -> Road-Plane Homography Calibration (explicit UNCALIBRATED_IMAGE_SPACE if absent)
  -> Track Velocity & Constant-Velocity Trajectory Projection
  -> Conflict-Zone PET (observed passage only) + 2D First-Contact TTC
  -> Explainable Risk Engine (NORMAL | CAUTION | HIGH RISK | DEGRADED)
  -> Supabase ingest-risk-event Edge Function (idempotency-keyed)
```

## FastAPI Inference Service (`cv-engine/api.py`)
- `GET /health` — liveness & auth status
- `GET /status` — runtime CV dependency capabilities
- `GET /config/classes` — active road-user taxonomy
- `POST /analyze-tracks` — evaluate tracked kinematics with RiskEngine (`X-API-Key` when `CV_API_KEY` set)
- `POST /api/infer-image?conf=0.25` — real trained YOLO inference on JPEG/PNG/WEBP ≤ 8 MB
- `GET /api/demo/scenarios` & `POST /api/demo/run` — 10 deterministic synthetic scenarios
- `GET /api/models` — registered model status & capabilities

## Safety & Calibration Rules
- Without verified site homography calibration, physical distances (m), speeds (km/h), and metric TTC are **never** emitted.
- Low-quality/underexposed/blurred frames or low detector confidence trigger `DEGRADED` state rather than false warnings.
- Recorded dataset clips are always watermarked `DATASET REPLAY` and never silently substituted for a failed live camera.
