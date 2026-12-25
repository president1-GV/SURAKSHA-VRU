# Dataset Provenance — SURAKASHA-VRU

**Snapshot Date:** 2026-12-25  
**Quality Report Source:** `datasets/reports/dataset_quality_report.json`

| Dataset | Status | Verified Counts | License / Access Note | Notes |
|---|---|---|---|---|
| **IDD (India Driving Dataset — IIIT Hyderabad)** | **DOWNLOADED & VALIDATED** | **1,049** unique valid images, **12,636** valid bboxes (`motorcycle: 2,812`, `two_wheeler_rider: 2,766`, `car: 2,654`, `pedestrian: 2,211`, `auto_rickshaw: 884`, `truck: 766`, `bus: 543`) | Academic/non-commercial — verify terms at `idd.insaan.iiit.ac.in` | 13 near-duplicate dhash frames removed; **zero-leakage sequence split passed** |
| **MOTOR (Indian traffic video clips)** | **VALIDATED (4 MP4s)** | `06_004.mp4` (1s), `07_030.mp4` (1s), `10_047.mp4` (1s), `10_074.mp4` (10s, 1920x1080@30fps) | Verify source license before redistribution | Used for real ByteTrack replay (`motor_demo.mp4`) |
| **INDIAN_ROAD** | **QUARANTINED** | 299 accepted candidates | Pending re-annotation | Visual QA detected misaligned auto-labels (sky/foliage boxes); **excluded from training** |
| **ITD v1.2 (IIT Roorkee)** | CATALOGED / RAW | See `cv-engine/datasets/registry.json` | CC BY-NC 4.0 weights | Non-commercial license; review before commercial pilot |
| **SIDDI (IIIT Sri City)** | MANUAL ACCESS | External Google Drive folder | Access-restricted | Never bypassed; requires authorized manual download |
| **MoRTH *Road Accidents in India 2024*** | RESEARCH BASELINE | 4,87,707 accidents; 1,77,175 deaths (81,780 2W, 36,526 ped) | Official GoI publication | Macro statistics only — not ML training data |

## Critical Limitation
Public Indian detection datasets (IDD, ITD) provide **2D bounding-box object labels**, NOT **ground-truth conflict/near-miss TTC/PET labels**. Real-world conflict-event evaluation therefore remains honestly marked `NOT_EVALUABLE` until independently annotated conflict clips are added.
