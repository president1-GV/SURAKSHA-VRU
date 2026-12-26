# SURAKSHA-VRU

### AI-Powered Road Safety Intelligence for Vulnerable Road Users

**Tagline:** Predicting Risk. Protecting Lives.

SURAKSHA-VRU is a computer-vision, surrogate safety analytics, and simulation platform focused on identifying developing conflicts involving **pedestrians and motorized two-wheeler riders** in Indian mixed traffic. It combines object detection, multi-object tracking, ground-plane homography calibration, Time-to-Collision (TTC), Post-Encroachment Time (PET), uncertainty-aware risk scoring, an interactive Three.js + Eclipse SUMO 3D Digital Twin, and a secured Supabase-backed operator dashboard.

| Resource | Status / Link |
|---|---|
| **Hackathon / PoC Status** | Software Proof of Concept **Implemented & Live** · Hardware Integration **Pending** |
| **Live Website** | [https://suraksha-vru.vercel.app/](https://suraksha-vru.vercel.app/) |
| **GitHub Repository** | [https://github.com/president1-GV/SURAKSHA-VRU](https://github.com/president1-GV/SURAKSHA-VRU) |
| **CV & SUMO Worker** | Railway (`ONLINE_SUMO_TRACI` · Eclipse SUMO `1.29.0` · authenticated API) |
| **Official 120s Demo Video** | [GitHub Release (`v1.0-demo`)](https://github.com/president1-GV/SURAKSHA-VRU/releases/download/v1.0-demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4) · [Auto-Playing Preview below](#9-demo-video-and-pitch-deck) |
| **Pitch Deck** | External deck link **Pending** *(in-app 6-slide blueprint available at `/dashboard/evaluator#pitch-kit`)* |

[![SURAKSHA-VRU Official 120s Demo — Auto-Playing Preview (Click for Full 1080p MP4 with Female Narration)](demo/SURAKSHA_VRU_Demo_120s_AutoPlay.gif)](https://github.com/president1-GV/SURAKSHA-VRU/releases/download/v1.0-demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4)

> *Note: GitHub strips `<video autoplay>` tags and blocks auto-playing audio in Markdown for security. The looping preview above (`720×405`, `6.05 MB`) plays automatically; click it for the full `1920×1080` `30 FPS` MP4 with Indian English female narration.*

---

## 1. Theme and Problem Statement

### Theme
**Road Safety — Protecting Two-Wheeler Riders and Pedestrians (PS 2).**

### Problem Statement
India's mixed-traffic road environment exposes pedestrians and two-wheeler riders to high collision risk due to unpredictable crossing behavior, mixed vehicle speeds, visual occlusion (parked vehicles, buses, roadside activity), and poor lighting or rain. Existing road safety management frequently relies on historical accident records and post-crash investigation, limiting opportunities for proactive intervention. SURAKSHA-VRU targets the detection and analysis of developing pedestrian–two-wheeler conflicts *before* they potentially result in collisions, without claiming to prevent all road fatalities.

### Key Challenges
- Vulnerable road users carry a disproportionate share of reported road fatalities in India.
- Dangerous pedestrian–motorcycle interactions occur rapidly and are hard to monitor manually across uncontrolled crossings.
- Conventional CCTV systems often count violations or rely on proximity alone rather than converging-path conflict metrics.
- Traffic authorities need explainable, evidence-linked risk assessments rather than opaque scores.
- Indian mixed-traffic conditions (auto-rickshaws, scooters, riders, pedestrians) require locally relevant datasets and careful QA.

### Official Evidence Baseline (MoRTH 2024)
Per the Ministry of Road Transport and Highways ([*Road Accidents in India 2024*](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf)):

| Metric | Reported Value | Notes |
|---|---:|---|
| Reported road accidents | **4,87,707** | National total (2024) |
| Total road fatalities | **1,77,175** | National total (2024) |
| Two-wheeler fatalities | **81,780 (46.2%)** | Share of total fatalities (victim category) |
| Pedestrian fatalities | **36,526 (20.6%)** | Share of total fatalities (victim category) |
| Pedestrian fatalities involving two-wheelers | **~28.4%** | MoRTH impacting-vehicle classification (directly relevant subset) |

> *Honesty boundary:* SURAKSHA-VRU does **not** claim it can prevent 66.8% of Indian road deaths. It addresses a specific subset of uncontrolled crossing and mixed-traffic conflicts and requires controlled field validation.

---

## 2. Solution Overview

SURAKSHA-VRU transforms authorized traffic video or simulation telemetry into **calibrated, explainable conflict risk intelligence**. It combines:

- Computer vision, object detection (`YOLOv8n`), and multi-object tracking (`ByteTrack`)
- Road-plane homography calibration and trajectory extraction
- Surrogate safety measures (**2D TTC** and conflict-zone **PET**)
- Uncertainty-aware, explainable risk scoring (`LOW`, `MEDIUM`, `HIGH`, `UNKNOWN` / `DEGRADED`)
- Interactive **Three.js + Eclipse SUMO 1.29** 3D Digital Twin and TTC Sandbox
- Incident evidence storage, officer review workflows, and analytics dashboards

### Intended Users
- Traffic police officers and command-centre operators
- Road safety authorities and municipal corporations
- Traffic management agencies and PWDs
- Road safety researchers, analysts, and urban mobility planners

SURAKSHA-VRU is a **human-in-the-loop decision-support platform**: it flags potential hazards with supporting evidence and audit logs to assist trained officers and engineers rather than replacing human judgment or automated enforcement.

---

## 3. Proof of Concept Status

SURAKSHA-VRU is architected as an integrated software + hardware system. Current implementation status verified against the repository and live deployment:

| Component | Status | Details |
|---|---|---|
| Web application (`suraksha-app/`) | **Implemented** | Next.js 16 dashboard live on Vercel (7 primary categories, 24 routes) |
| Backend and database (`supabase/`) | **Implemented** | PostgreSQL 17, RLS, Auth, private Storage, Realtime, 3 Deno Edge Functions |
| Computer vision pipeline (`cv-engine/`) | **Implemented** | FastAPI service, YOLOv8n + ByteTrack, homography, privacy blur (`privacy.py`), SSRF guards |
| Risk assessment engine (`ttc_pet.py`, `risk_engine.py`) | **Implemented** | 2D TTC, conflict-zone PET, uncertainty gating, reason codes, cooldown deduplication |
| 3D traffic simulation (`DigitalTwin3D.tsx`, `simulation/`) | **Implemented** | Three.js Indian crossing & 9-stage city twin + headless Eclipse SUMO `1.29.0` worker |
| Simulation-based evaluation (`S01–S25`) | **Available** | Baseline A / B / C comparisons recorded in `baseline_comparison.json` |
| Incident review dashboard (`/dashboard/incidents`) | **Implemented** | Workflow UI + audit logging (`0` live field rows currently stored) |
| Inline video replay (`/dashboard/ai-demo`) | **Implemented** | H.264 YOLOv8n + ByteTrack and raw `MOTOR` replay (`DATASET REPLAY`) |
| Hardware firmware scaffold (`hardware/esp32_alert_beacon/`) | **Available** | `esp32_alert_beacon.ino` marked `NOT_HARDWARE_VERIFIED` |
| Physical hardware deployment | **Pending** | `0` physical ESP32 LED/buzzer beacons connected or verified |
| Authorized roadside camera integration | **Pending** | `0` live roadside RTSP/CCTV cameras registered |
| Real-world field validation | **Pending** | Requires multi-period controlled site trial with traffic authorities |

### Software Proof of Concept
The live software PoC demonstrates authenticated multi-module monitoring, real Indian-traffic dataset replay (`MOTOR` `10_074.mp4`), simulated road-user interactions (`S01–S25` and 9-stage City Emergency), TTC/PET conflict scoring, dataset provenance QA, held-out model evaluation, and officer review workflows without exposing real road users to risk.

### Hardware Proof of Concept
The repository includes an unverified **ESP32 alert beacon firmware scaffold** (`hardware/esp32_alert_beacon/esp32_alert_beacon.ino`) supporting newline-delimited JSON commands and `ACKNOWLEDGED` serial responses. **No physical camera, traffic-police infrastructure, or warning beacon is currently connected.** Operational hardware integration requires:

1. Written authorization from traffic police or relevant road safety authorities
2. Registration of approved roadside cameras
3. Secure camera onboarding and authentication (with SSRF allowlisting)
4. Four-point ground-plane camera calibration and site configuration
5. Network, edge-compute, and power connectivity
6. Installation of weatherproof, approved warning indicators
7. Controlled field testing and false-alert evaluation
8. Independent safety validation prior to operational deployment

---

## 4. How the System Works

### Processing Pipeline
1. **Input validation:** Authorized traffic footage, uploaded video, or simulated SUMO/TraCI tracks pass strict protocol/DNS/SSRF validation (`cv-engine/worker.py`).
2. **Quality assessment:** OpenCV checks flag dark, blurred, or obstructed frames before inference.
3. **Detection:** Fine-tuned `YOLOv8n` detects pedestrians, motorcycles, riders, auto-rickshaws, cars, buses, and trucks.
4. **Tracking:** `ByteTrack` maintains ephemeral track IDs across frames to build movement trajectories.
5. **Calibration:** 4-point ground-plane homography converts image coordinates to metres; uncalibrated feeds remain explicitly labeled `UNCALIBRATED_IMAGE_SPACE`.
6. **Conflict indicators:** `ttc_pet.py` calculates **2D Time-to-Collision (TTC)** and conflict-zone **Post-Encroachment Time (PET)**.
7. **Risk classification:** `risk_engine.py` evaluates thresholds, confidence, and cooldown deduplication, emitting explainable reason codes or `UNKNOWN / DEGRADED`.
8. **Evidence & persistence:** Events flow via `ingest-risk-event` into Supabase PostgreSQL with idempotency keys and private Storage references.
9. **Human review:** Authorized officers review incidents (`OPEN` → `UNDER_REVIEW` → `CONFIRMED_NEAR_MISS` / `FALSE_POSITIVE` / `DISMISSED` / `CLOSED`) via `review-incident`.
10. **Analytics & export:** Real site-level hotspots, risk distributions, and formula-safe CSV exports separate `REAL` and `SIMULATED` data.

### Safety Indicators
- **Time-to-Collision (TTC):** Estimates seconds until a potential collision assuming current 2D velocity vectors converge inside the conflict envelope.
- **Post-Encroachment Time (PET):** Measures the observed time gap between the first road user leaving a shared conflict zone and the second entering it.
- **Heuristic Risk Score:** Combines TTC/PET thresholds, trajectory convergence, track persistence, and frame-quality confidence with explicit reason codes. It is **not** presented as a statistically calibrated crash probability.
- **Uncertainty Handling:** Poor lighting, blur, occlusion, missing tracks, or uncalibrated image-space input trigger `UNKNOWN` or `DEGRADED` states instead of overconfident alerts.

### Architecture Diagram

```mermaid
flowchart LR
    CAM["Authorized Camera / Video Upload"] --> CV["Python CV Engine (cv-engine/)"]
    SIM["Eclipse SUMO 1.29 + TraCI"] --> TWIN["3D Digital Twin (Three.js)"]
    SIM --> RISK

    subgraph CORE["Perception, Calibration & Risk Pipeline"]
        CV --> QA["OpenCV Quality Checks & Privacy Blur"]
        QA --> DET["YOLOv8n + ByteTrack"]
        DET --> CAL["4-Pt Homography Calibration"]
        CAL --> TTC["2D TTC / PET (ttc_pet.py)"]
        TTC --> RISK["Uncertainty-Aware RiskEngine"]
    end

    RISK --> EDGE["Supabase Edge Functions (ingest-risk-event)"]
    EDGE --> DB[("PostgreSQL 17 + RLS + Private Storage")]
    DB --> UI["Next.js 16 Operator Dashboard (7 Groups / 24 Routes)"]
    UI --> REV["Officer Incident Review (review-incident)"]
    REV --> DB
    DB --> TWIN
    RISK -. "Planned hardware trigger (JSON/Serial)" .-> ESP["ESP32 Alert Beacon (Pending)"]
    ESP -. "Planned ACKNOWLEDGED status" .-> DB
```

---

## 5. Technology Stack

### Implemented Software Technologies
- **Frontend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, Three.js `0.188.0`, Leaflet `1.9.4` + OpenStreetMap, Zod `4.6.7`
- **Backend & Database:** Supabase (PostgreSQL 17, Row Level Security, Auth, private Storage, Realtime, Deno 2 Edge Functions with `@supabase/server@1`)
- **CV, Risk & API:** Python `3.12+` / `3.14`, FastAPI `>=0.115`, Pydantic `>=2.7`, Uvicorn, NumPy, OpenCV headless, Ultralytics `YOLOv8n`, `ByteTrack`
- **Simulation:** Eclipse SUMO `1.29.0`, `TraCI`, `sumolib`, Three.js WebGL procedural Indian road environment
- **Hosting & CI:** Vercel (frontend), Railway (Dockerized `cv-engine` + SUMO), GitHub Actions (Next.js lint/build, Python unit tests, secret pattern check)

### Proposed / Planned Hardware Technologies (Not Yet Connected)
- ESP32 microcontroller (`esp32_alert_beacon.ino` scaffold)
- Weatherproof IP-rated roadside CCTV camera & dedicated edge compute (Jetson / mini-PC)
- Amber/red LED warning beacon & buzzer driver circuit, vandal-resistant enclosure, power/solar supply

---

## 6. Setup and Run

### Prerequisites
- Node.js `20+` and `npm`
- Python `3.12+` (optional `pip` packages for live CV/SUMO)
- Supabase project (for Auth/Database/Edge Functions)

### 1. Clone the Repository
```bash
git clone https://github.com/president1-GV/SURAKSHA-VRU.git
cd SURAKSHA-VRU
```

### 2. Environment Configuration
Copy placeholder templates and supply your own values (never commit real secrets):
```bash
cp .env.example .env
cp suraksha-app/.env.example suraksha-app/.env.local
cp cv-engine/.env.example cv-engine/.env
```

### 3. Frontend Setup (`suraksha-app/`)
```bash
cd suraksha-app
npm install
npm run dev        # Starts Next.js dev server at http://localhost:3000
npm run lint       # ESLint check
npm run build      # Production build verification
```

### 4. Backend / CV Engine Setup (`cv-engine/`)
```bash
cd cv-engine
python -m venv .venv
# Linux/macOS: source .venv/bin/activate | Windows: .venv\Scripts\activate
pip install -r requirements.txt
# Uncomment numpy, opencv-python-headless, ultralytics in requirements.txt for live video inference
python api.py      # Starts FastAPI CV & SUMO worker service
```

### 5. Supabase Database & Edge Functions
Migrations live under `supabase/migrations/` (core schema, RLS hardening, orgs/calibrations, ML pipeline, digital twin, staged multi-tenant RLS, atomic incident review RPC). Edge Functions live under `supabase/functions/` (`health`, `ingest-risk-event`, `review-incident`). Apply migrations via Supabase CLI (`supabase db push`) or the Supabase SQL Editor after reviewing staged policy notes inside `20261225180000_multi_tenant_org_rls.sql`.

### 6. Run Tests & Automation (`Makefile`)
```bash
cd cv-engine && python -m unittest discover -s tests -p "test_*.py" -v
# Or from repository root using GNU Make:
make test          # Python unit, API, security & simulation tests
make dev           # Start Next.js dashboard
make inference     # Start FastAPI CV engine
```

---

## 7. Datasets and Hardware Components

### Dataset Resources
Raw datasets and large trained weights are **excluded from Git** and referenced through SHA-256-verified manifests under `datasets/manifests/` and `suraksha-app/public/pipeline/pipeline_summary.json`.

| Dataset | Source / Access | License / Restrictions | Usage & Status |
|---|---|---|---|
| **IDD (`IDD_Detection_CPPE5`)** | [IIIT Hyderabad IDD](https://idd.insaan.iiit.ac.in/) / HF subset | Verify upstream non-commercial terms before commercial use | `1,755` valid images, `20,313` YOLO boxes (sequence-grouped `732 / 506 / 517` train/val/test split) |
| **ITD v1.2** | [tsim-iitr/ITD-Indian-traffic-dataset](https://github.com/tsim-iitr/ITD-Indian-traffic-dataset) | CC BY-NC 4.0 (weights); full `9,200+` set requires author request | Sample images & reference metadata only |
| **MOTOR Riding Clips** | External dataset (`10_074.mp4` replay) | Verify upstream dataset terms | `120` processed frames, `31` ByteTrack IDs (`suraksha-app/public/pipeline/motor_demo.mp4` + `motor_replay_annotated.mp4`) |
| **INDIAN_ROAD subset** | HF mirror (`addu1209/indian-road-dataset`) | CC BY 4.0 (machine labels) | **Quarantined** — visual QA found noisy auto-labels (~0.65 conf on foliage/sky); excluded from training |
| **SIDDI** | IIIT Sri City (EIDS Lab) | Author / manual Drive access required | Cataloged; not bundled |
| **SUMO 1.29 Synthetic Traces** | Local `cv-engine/simulation/` | Project-owned | `S01–S25` deterministic benchmark + `crossing.net.xml` |

Training, evaluation, and export scripts live in `training/` (`train_detector.py`, `evaluate_detector.py`, `export_model.py`, `SURAKSHA_VRU_GPU_Training.ipynb`) and `scripts/datasets/` (see `docs/DATASET_DOWNLOAD_GUIDE.md` and `docs/TRAINING_GUIDE.md`).

### Planned Hardware Components (Unverified / Pending)
Indicative **bench prototype BOM** extracted from `/dashboard/impact` (for lab testing only — **not** a complete roadside installation price):

| Component | Purpose | Status | Indicative Min–Max (₹) | Dependency |
|---|---|---|---:|---|
| Wide-angle USB Camera | Bench video capture | Proposed / Pending | ₹1,000 – ₹3,000 | Lab PC / edge host |
| ESP32 Microcontroller | Local beacon controller (`esp32_alert_beacon.ino`) | Scaffold only (`NOT_HARDWARE_VERIFIED`) | ₹300 – ₹800 | USB/serial or Wi-Fi link |
| Amber/Red LED Warning Light | Visual crossing hazard alert | Proposed / Pending | ₹500 – ₹1,500 | ESP32 GPIO + resistor |
| Buzzer / Speaker Module | Audible high-risk cue | Proposed / Pending | ₹200 – ₹600 | Transistor/MOSFET driver |
| Wiring & Mounting | Bench enclosure & leads | Proposed / Pending | ₹500 – ₹1,500 | Lab setup |
| **Indicative Bench Prototype Total** | *Lab demo only* | **Pending** | **₹2,500 – ₹7,400** | *Obtain vendor quotes for field units* |

*Real-world roadside deployment additionally requires weatherproof IP cameras, dedicated edge compute (Jetson / mini-PC), vandal-resistant enclosures, power/solar supply, 4G/fiber connectivity, site calibration, and municipal/police approvals.*

---

## 8. Results and Evaluation

### A. Object Detection Testing Results (Strictly Held-Out IDD Test Split — `517` Images)
Run: `suraksha_vru_yolov8n_640_50ep_gpu` (`50` epochs @ `640px`, `NVIDIA GeForce RTX 3050 Laptop GPU`, `55,937.6 s`, weights `6.5 MB`, `IoU ≥ 0.50`, `conf ≥ 0.25`, `approval_status: PENDING_HUMAN_REVIEW`).

| Model | Precision (micro) | Recall (micro) | F1 (micro) | mAP@50 | mAP@50:95 | Avg Latency | FPS |
|---|---:|---:|---:|---:|---:|---:|---:|
| Pretrained YOLOv8n (COCO baseline) | 0.6024 | 0.2234 | 0.3259 | N/A | N/A | 51.83 ms | 19.30 |
| **Fine-Tuned SURAKSHA-VRU YOLOv8n** | **0.7564** | **0.3882** | **0.5131** | **0.4308** | **0.2693** | **37.30 ms** | **26.81** |

- **Dataset Video Replay (`MOTOR 10_074.mp4`, `1920×1080`, `120` frames):** `31` unique ByteTrack IDs, `28.71 ms` avg latency (`34.84 FPS`), labeled `UNCALIBRATED_IMAGE_SPACE`.

### B. Synthetic Simulation Benchmark (`S01–S25`, `25` Scenarios, `10` GT Conflicts, `209 s` Exposure)
*These results evaluate conflict-logic false-alert suppression in simulation only — they do **not** represent real-world Indian road precision or crash-reduction claims.*

| Method | Precision | Recall | F1 | Simulated False Alerts / hr |
|---|---:|---:|---:|---:|
| Baseline A — Detection only | 0.4348 | 1.0000 | 0.6061 | 223.9 |
| Baseline B — Proximity only (`< 10 m`) | 0.4545 | 1.0000 | 0.6250 | 206.7 |
| Baseline C — Raw TTC only (`≤ 2.0 s`) | 0.5000 | 1.0000 | 0.6667 | 172.2 |
| **Proposed SURAKSHA-VRU** | **0.7143** | **1.0000** | **0.8333** | **68.9** |

### C. Automated Unit & Security Tests
- `cv-engine`: **`Ran 73 tests in 2.931s — OK (skipped=1)`** (includes TTC/PET `NaN`/`Inf` safety, DNS-based SSRF blocking, credential redaction, API key auth, and SUMO concurrency/validation guards).
- GitHub Actions CI: `Next.js Lint & Build`, `Python CV & Risk Engine Tests`, and `Secret Pattern Check` run on every PR and push to `main`.

### D. Real-World Field Validation
- **Status: Pending** — `0` live roadside cameras attached and `0` real field crash/near-miss events recorded in production yet.

### Limitations
- Pedestrian recall remains modest (`0.3882` overall micro recall on held-out IDD images; requires larger curated pedestrian/night data).
- Night, glare, rain, fog, and severe occlusion degrade detection confidence.
- Real-world metric speed/TTC requires site-specific 4-point homography calibration.
- Synthetic `S01–S25` and SUMO benchmarks cannot substitute for real Indian road trials.
- Physical ESP32 warning beacons, authorized police CCTV feeds, and staged remote multi-tenant Supabase migrations remain pending.

---

## 9. Demo Video and Pitch Deck

| Asset | Link / Location | Status |
|---|---|---|
| **Live Website** | [https://suraksha-vru.vercel.app/](https://suraksha-vru.vercel.app/) | Live |
| **Official 120s Demo Video (MP4, 1080p 30 FPS)** | [GitHub Release (`v1.0-demo`)](https://github.com/president1-GV/SURAKSHA-VRU/releases/download/v1.0-demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4) · [`demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4`](demo/SURAKSHA_VRU_Official_120s_Demo_Female.mp4) | Live |
| **Auto-Playing README Demo Preview (GIF)** | [`demo/SURAKSHA_VRU_Demo_120s_AutoPlay.gif`](demo/SURAKSHA_VRU_Demo_120s_AutoPlay.gif) | Live |
| **Demo Report & Timestamp Breakdown** | [`demo/SURAKSHA_VRU_Official_Demo_Report.md`](demo/SURAKSHA_VRU_Official_Demo_Report.md) | Live |
| **3D Simulation & TTC Sandbox** | [`https://suraksha-vru.vercel.app/dashboard/simulation`](https://suraksha-vru.vercel.app/dashboard/simulation) · [`/dashboard/sandbox`](https://suraksha-vru.vercel.app/dashboard/sandbox) | Live (auth required) |
| **AI Video Intelligence Demo** | [`https://suraksha-vru.vercel.app/dashboard/ai-demo`](https://suraksha-vru.vercel.app/dashboard/ai-demo) | Live (auth required) |
| **Research Reports (PDF)** | [`SURAKSHA-VRU-Research-Library.pdf`](SURAKSHA-VRU-Research-Library.pdf) · [`SafeCross-AI-Research-Report.pdf`](SafeCross-AI-Research-Report.pdf) | In repo |
| **External Pitch Deck Link** | *Pending — in-app 6-slide PPT blueprint located at `/dashboard/evaluator#pitch-kit`* | Pending |

---

## 10. Team and Individual Contributions

| Team Member | Role | Confirmed Contributions |
|---|---|---|
| **Varun Vishwakarma** | **Lead Full-Stack & AI Systems Engineer** | End-to-end website development, frontend & backend engineering, full-stack architecture, production & deployment engineering (Vercel / Railway / Supabase), research engineering, system integration, application infrastructure, database & RLS integration, testing, security hardening, and optimization. |
| **Vinit Chaudhary** | **Research, Data Engineering & Presentation Lead** | Research documentation, dataset research, data collection & organization, dataset preparation & management, data-related engineering, research analysis, technical documentation, presentation development, pitch deck preparation, and project representation. |

---

## 11. Repository Structure

```text
SURAKSHA-VRU/
├── .github/                  # CI workflows, Dependabot, PR/issue templates
├── ai_engine/
│   └── inference/            # Demo visual inference runner (run_demo_visuals.py)
├── cv-engine/                # FastAPI CV & SUMO worker, Dockerfile, unit tests
│   ├── cv_engine/            # Calibration, tracking, TTC/PET, risk engine, privacy blur
│   ├── evaluation/           # Synthetic benchmark evaluation scripts
│   ├── simulation/           # Eclipse SUMO network, scenarios, TraCI adapter
│   └── tests/                # 73 Python unit, API, security & simulation tests
├── datasets/
│   ├── manifests/            # Dataset provenance & split manifests (no raw private data)
│   └── reports/              # QA and summary reports
├── demo/                     # Official 120s MP4, auto-playing GIF, poster & report
├── docs/                     # Architecture, security audit, dataset, model & pilot docs
├── hardware/
│   └── esp32_alert_beacon/   # Unverified ESP32 warning beacon firmware scaffold
├── safecross-dashboard/      # Early standalone HTML prototype reference
├── scripts/
│   ├── datasets/             # Download, extraction, checksum & dataset build scripts
│   └── suraksha_cli.py       # Project automation CLI
├── supabase/
│   ├── functions/            # Deno Edge Functions: health, ingest-risk-event, review-incident
│   └── migrations/           # Core schema, RLS, calibrations, ML, twin & staged org RLS
├── suraksha-app/             # Next.js 16 operator dashboard (7 groups, 24 routes)
│   ├── public/pipeline/      # Pipeline metrics JSONs, plots, gallery & H.264 replay MP4s
│   └── src/                  # App Router pages, Three.js 3D twin, auth, API routes
├── training/                 # YOLOv8n training, evaluation, export scripts & notebook
├── .env.example              # Safe environment variable template
├── Makefile                  # Root automation commands
└── README.md                 # Project PoC documentation
```

---

## 12. Security, Privacy and Responsible AI

- **Authentication & RBAC:** Supabase Auth JWT sessions with server-side and database role checks (`app_metadata.role`, never user-editable `user_metadata`).
- **Database Security:** Row Level Security enabled across application tables; anonymous REST access restricted; append-only audit logs and idempotency keys. *(Note: staged strict multi-tenant RLS migration `20261225180000_multi_tenant_org_rls.sql` and atomic RPC `20261226190000_atomic_incident_review_rpc.sql` are committed in repo awaiting owner SQL apply & two-org test.)*
- **API & Worker Hardening:** Constant-time `X-API-Key` validation, DNS-based SSRF blocking with credential redaction (`cv-engine/worker.py`), streaming body size caps, distributed Upstash Redis rate-limiter support (fallback in-memory when unconfigured), and production CSP without `'unsafe-eval'` (`suraksha-app/next.config.ts`).
- **Privacy-Preserving Processing:** Local OpenCV anonymization module (`cv-engine/cv_engine/privacy.py`) blurs face/plate ROIs prior to clip retention. Demo recordings exclude login credentials/PIN prompts and blur account emails.
- **Human-in-the-Loop & Explainability:** Officers review incidents manually before action; no automated ticketing or enforcement is performed.
- **Compliance Note:** This project does **not** claim formal government certification or regulatory compliance; real-world deployment requires written authority approvals, privacy impact review, and field validation. Full audit history: [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md).

---

## 13. Future Development

The following items are **planned future work** (not yet implemented or deployed):

- Physical ESP32 warning beacon assembly, field wiring, and `ACKNOWLEDGED` delivery verification
- Written traffic police / municipal authorization and secure RTSP camera onboarding
- Dedicated edge-compute hardware testing (Jetson / mini-PC) and weatherproof enclosures
- Expanded Indian mixed-traffic, night, glare, and monsoon datasets to lift pedestrian recall
- Controlled multi-period pilot deployment and independent near-miss / yielding-rate evaluation

---

## 14. References and Credits

- [MoRTH — *Road Accidents in India 2024*](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf)
- [MoRTH — Official Reports Archive](https://morth.gov.in/reports)
- [IDD — India Driving Dataset (IIIT Hyderabad)](https://idd.insaan.iiit.ac.in/)
- [ITD — Indian Traffic Dataset v1.2 (COMSNETS 2024)](https://github.com/tsim-iitr/ITD-Indian-traffic-dataset)
- [IDD-PeD — Pedestrian Intention & Trajectory](https://cvit.iiit.ac.in/research/projects/cvit-projects/iddped)
- [Chennai Vehicle Trajectory Dataset (Zenodo, CC BY 4.0)](https://doi.org/10.5281/zenodo.18341896)
- [IIT Delhi TRIPC — Road Safety Data to Action](https://tripc.iitd.ac.in/assets/publication/Road%20Safety%20Data%20to%20Action%20report.pdf)
- [FHWA — Surrogate Safety Assessment Model (SSAM)](https://www.fhwa.dot.gov/publications/research/safety/08051/)
- [Integrated VISSIM–SSAM Crossing Study (2024)](https://doi.org/10.1016/j.cstp.2024.101153)
- [ByteTrack Paper](https://arxiv.org/abs/2110.06864)
- [Ultralytics YOLO](https://docs.ultralytics.com/) · [OpenCV](https://docs.opencv.org/4.x/) · [Eclipse SUMO](https://eclipse.dev/sumo/) · [Supabase](https://supabase.com/docs) · [Next.js](https://nextjs.org/docs) · [Three.js](https://threejs.org/docs/)

---

*Licensed under the repository [`LICENSE`](LICENSE).*
