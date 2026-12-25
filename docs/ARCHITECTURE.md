# Architecture — SURAKASHA-VRU

## End-to-End Platform Architecture

```text
DATA SOURCES
  ├─ Authorized CCTV / Local Webcam (worker.py + SSRF guard)
  ├─ Real Indian Road Footage (IDD 1,049 imgs, MOTOR 1080p@30fps MP4)
  └─ Digital Twin (Eclipse SUMO 1.29 + TraCI, S01–S20 deterministic engine)
              │
              ▼
PERCEPTION & CALIBRATION (cv-engine/)
  ├─ Video Quality Gate (OpenCV Laplacian blur, brightness, glare, contrast)
  ├─ YOLOv8n Detector (fine-tuned suraksha_vru_yolov8n.pt + TorchScript export)
  ├─ ByteTrack Multi-Object Tracking (ephemeral track IDs, staleness checks)
  └─ Homography Road-Plane Calibration (CALIBRATED | PARTIAL | UNCALIBRATED_IMAGE_SPACE)
              │
              ▼
PREDICTIVE RISK & EVALUATION ENGINE
  ├─ Trajectory & Constant-Velocity Forecast (uncertainty radius growth)
  ├─ 2D CPA TTC + Polygon Conflict-Zone PET
  ├─ Explainable Risk Engine (NORMAL | CAUTION | HIGH_RISK | DEGRADED | UNKNOWN)
  ├─ Ground-Truth Conflict Evaluator (1:1 matching, TP/FP/FN/P/R/F1/lead time)
  └─ Acceptance & Evidence Suite (JSON, CSV, HTML, SHA-256 checksums)
              │
       ┌──────┴──────┐
       ▼             ▼
ALERT LIFECYCLE   SUPABASE BACKEND (vajbplvyvnimwnbwcpyr)
  (PENDING →         ├─ PostgreSQL 17 + 5 migrations (all RLS enforced, anon revoked)
   QUEUED →          ├─ Auth (@supabase/ssr + app_metadata.role)
   SENT →            ├─ Private Storage (video-uploads, incident-evidence, safety-reports)
   ACK / FAILED)     ├─ Realtime subscriptions
                     └─ 3 Deno 2 Edge Functions (health, ingest-risk-event, review-incident)
              │
              ▼
NEXT.JS 16 COMMAND CENTRE (https://suraksha-vru.vercel.app)
  ├─ Overview, Live Monitoring (stale/disconnected detection), Hotspot Map
  ├─ Digital Twin Simulation (/dashboard/simulation), Demo Console, TTC Sandbox
  ├─ Dataset Intelligence (/dashboard/datasets), Calibration, AI Model Demo
  ├─ Model Monitoring (/dashboard/models), Risk Events, Incident Review
  ├─ Testing Lab (/dashboard/testing), Evaluator Acceptance (/dashboard/acceptance)
  └─ Cameras, Alert Devices, Video Processing, Reports & CSV Export, Health, Settings
```
