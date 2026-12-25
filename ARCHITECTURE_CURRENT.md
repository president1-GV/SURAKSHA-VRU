# ARCHITECTURE_CURRENT.md — SURAKSHA-VRU

## 1. Deployed System Architecture (Verified 2026-12-25)

```mermaid
flowchart LR
  subgraph Client["Browser Client"]
    UI["Next.js 16 + TypeScript + Tailwind<br/>7-Group Enterprise Command Shell"]
    DT["Three.js 3D Digital Twin<br/>(S01-S25, V2X Visual Layer)"]
    MAP["Leaflet + OpenStreetMap<br/>Hotspot Map"]
  end

  subgraph Vercel["Vercel Production (iad1)"]
    MW["Middleware (Fail-Closed Auth)"]
    HEALTH["GET /api/health"]
    PROXY["GET/POST /api/cv/analyze<br/>(JWT + Server-Only CV_API_KEY)"]
    PACK["/pipeline/*.json & *.png<br/>(Real Snapshots)"]
  end

  subgraph Supabase["Supabase PostgreSQL + Auth + Storage"]
    AUTH["Supabase Auth (JWT)"]
    DB["PostgreSQL 17 + RLS<br/>(6 Migrations)"]
    STG["Private Video Storage"]
    EF["Edge Functions:<br/>health, ingest-risk-event, review-incident"]
  end

  subgraph Railway["Railway Container (iad, non-root)"]
    CV["FastAPI cv-engine<br/>(X-API-Key enforced)"]
    RE["TTC / PET / RiskEngine<br/>(OpenCV + NumPy, no YOLO weights)"]
  end

  subgraph LocalGPU["Local / Offline ML & Sim"]
    YOLO["RTX 3050 (.venv-gpu)<br/>YOLOv8n 50ep (mAP50=0.389)"]
    SUMO["Eclipse SUMO 1.29 + TraCI"]
    ESP["ESP32 Scaffold<br/>(NOT CONNECTED)"]
  end

  UI --> MW
  MW --> AUTH
  UI --> DB
  UI --> STG
  UI --> EF
  UI --> PROXY
  UI --> DT
  UI --> MAP
  UI --> PACK
  PROXY -->|"X-API-Key"| CV
  CV --> RE
  YOLO -.->|"Static snapshot export"| PACK
  SUMO -.->|"Deterministic S01-S25 pack"| PACK
  RE -.->|"Unverified scaffold"| ESP
```

## 2. Core Data-Processing & Provenance Pipeline

```mermaid
flowchart TD
  SRC["Source: REAL_VIDEO | LIVE_CAMERA | SIMULATED | DEMO"] --> VAL["Validation & Provenance Tag"]
  VAL --> DET["YOLOv8n Detection (local GPU / offline)"]
  DET --> TRK["Multi-Object Tracking (track_id + history)"]
  TRK --> CAL["RoadPlaneCalibrator<br/>(CALIBRATED vs UNCALIBRATED_IMAGE_SPACE)"]
  CAL --> TRAJ["Trajectory Estimation & Projection"]
  TRAJ --> SSM["TTC / Observed PET / Min Separation"]
  SSM --> RISK["Explainable RiskEngine<br/>(LOW / MEDIUM / HIGH / UNKNOWN)"]
  RISK --> EV["Structured Evidence + Limitations"]
  EV --> DB["Supabase risk_events & incidents"]
  DB --> UI["Events Modal / Analytics / Hotspot Map"]
```

## 3. Core Database Entities (`supabase/migrations/`)

```mermaid
erDiagram
  profiles ||--o{ cameras : creates
  cameras ||--o{ video_sources : ingests
  video_sources ||--o{ processing_jobs : runs
  cameras ||--o{ risk_events : emits
  risk_events ||--o{ incidents : reviewed_as
  risk_events ||--o{ alerts : triggers
  devices ||--o{ alerts : receives
  cameras ||--o{ camera_calibrations : calibrated_by
  simulation_runs ||--o{ simulation_events : records
```

## 4. Separation of Provenance Modes

| Mode | Data Source | Never Mixed With |
| --- | --- | --- |
| `REAL` | Authorized camera or uploaded road video | Synthetic scenarios / demo snapshots |
| `SIMULATED` | Deterministic 3D Digital Twin / SUMO S01–S25 | Real-world safety KPIs |
| `DEMO` | Pre-configured demo runner scenarios | Real incident counts |

## 5. Proposed Next Evolution (Non-Destructive)

1. Asynchronous persistent GPU worker (Celery/Queue or dedicated GPU host) running `ultralytics` + ByteTrack/BoT-SORT for uploaded videos.
2. Directional intersection line-crossing counters feeding real `NB/SB/EB/WB` turning-movement counts into `IntersectionMovementDiagram`.
3. Multi-seed countermeasure A/B runner storing baseline vs intervention TTC/PET distributions.
4. Hardware-in-the-loop ESP32 beacon adapter reporting true serial/HTTP `ACKNOWLEDGED` receipts only.
