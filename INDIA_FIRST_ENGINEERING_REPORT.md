# INDIA_FIRST_ENGINEERING_REPORT.md — SURAKSHA-VRU

- **Branch:** `feat/india-first-prediction-and-countermeasures` (branched from `origin/main@a82a924`; **NOT merged / NOT deployed without owner approval**)
- **Research Date:** 2026-12-25
- **Strategic Allocation:** ~80% India-specific mixed-traffic & VRU protection intelligence / ~20% globally interoperable architecture & standards.

## 1. Mandatory Capability Verification (Section 7 Matrix)

| Capability | Existing | Runtime Verified | Changes on This Branch / Remaining Gaps | Final Status |
| --- | :---: | :---: | --- | --- |
| Dataset management | Yes | Yes | Leak-free IDD `732/506/517` split verified (`0` overlap); `INDIAN_ROAD` quarantined | **Dataset-backed** |
| TTC/PET calculation | Yes | Yes | `cv_engine/ttc_pet.py` unit-tested & live on Railway `POST /analyze-tracks` | **Implemented & verified** |
| 3D simulation | Yes | Yes | `DigitalTwin3D.tsx` + `S01–S25` + V2X roadside props live on PR #40 (`a82a924`) | **Simulated** |
| Live camera processing | Partial | Partial | Browser webcam + local `worker.py` exist; hosted RTSP GPU gateway not yet provisioned | **Partially implemented** |
| Motorcycle prediction | **New** | Yes (unit tests) | Added `cv-engine/cv_engine/motorcycle_prediction.py` (`WRONG_SIDE_DRIVING`, `SUDDEN_BRAKING`, `SUDDEN_LATERAL_SWERVE`, `LANE_FILTERING`, `UNSAFE_OVERTAKING`, `VRU_CROSSING_CONFLICT`) | **Implemented & unit-tested (unvalidated on field video)** |
| Pedestrian intention prediction | **New** | Yes (unit tests) | Added `cv-engine/cv_engine/pedestrian_intention.py` (7 temporal states + `informal_crossing` + `NOT_A_CALIBRATED_PROBABILITY` label) | **Implemented & unit-tested (unvalidated on field video)** |
| Indian mixed-traffic modelling | Partial | Yes (sim) | `auto_rickshaw` & `two_wheeler_rider` detector classes (`F1=0.511` / `0.445`) + LHT motorcycle/pedestrian modules | **Partially implemented** |
| Real-world near-miss benchmarking | Partial | Partial | `conflict_evaluator.py` + `/dashboard/annotate` built; real Indian conflict GT still empty | **Blocked by GT labels** |
| Evidence-linked risk alerts | Yes | Yes (UI/DB) | Evidence Replay Modal + `risk_events` + Edge Functions live; ESP32 hardware `COM_PORTS=NONE` | **Partially implemented** |
| Before/after intervention analysis | **New** | Yes (sim) | Added `cv-engine/simulation/countermeasure_eval.py` (multi-seed deterministic comparison) | **Simulated** |
| Edge AI deployment | Partial | Partial | Local RTX 3050 (`3.8–7.3ms` inference); ESP32 firmware scaffold; Jetson field test pending | **Partially implemented** |
| Security hardening | Yes | Yes | JWT proxy `/api/cv/analyze` (`401`), Railway `CV_API_KEY` (`401`), CSP/HSTS/XFO live; old Supabase PAT rotation pending owner | **Verified (owner PAT action open)** |
| Independent field validation | No | No | Protocol drafted below (Section 5); external review not yet executed | **Not started** |

## 2. International Research Dataset Catalog & License Verification (2026-12-25)

| Dataset | Focus | Official License | Commercial Use | India Relevance |
| --- | --- | --- | :---: | --- |
| **IDD / IDD-3D / IDD-PeD** (IIIT Hyderabad) | Unstructured Indian traffic, 3D boxes & pedestrian intention | CC BY-NC 4.0 (verify upstream) | No | **Primary (already using IDD subset)** |
| **BDD100K** | Diverse weather, day/night driving & tracking | BSD 3-Clause | Yes | Supplemental (night/rain generalization) |
| **PIE** (York Univ.) | Pedestrian intention estimation + ego speed/GPS | MIT | Yes | Supplemental (crossing-intention benchmark) |
| **JAAD** (York Univ.) | Driver–pedestrian joint attention & actions | MIT | Yes | Supplemental (curb/gaze behaviour) |
| **inD** (RWTH Aachen) | Drone-captured intersection VRU trajectories | Custom Academic Non-Commercial | No | Methodological reference only |
| **INTERACTION** | Interactive multi-agent merging/crossing | CC BY-NC-SA 4.0 | No | Methodological reference only |

## 3. Competitor-to-Feature Traceability Matrix

| Competitor Reference | Feature | SURAKSHA-VRU Implementation | Gap / India Adaptation | Priority | Status |
| --- | --- | --- | --- | :---: | --- |
| **Derq / Miovision** | Events table + replay modal | `/dashboard/risk-events` (PR #40) | Attach real CCTV clips once RTSP worker runs | P1 | **Live (UI)** |
| **Derq / NoTraffic** | On-the-fly TTC/PET | `cv_engine/ttc_pet.py` + Railway | Field calibration required (`UNCALIBRATED_IMAGE_SPACE`) | P0 | **Live (API)** |
| **MicroTraffic / Miovision** | Before/after safety study | `simulation/countermeasure_eval.py` (this branch) | Add real field exposure adjustment after pilot | P2 | **Simulated** |
| **NoTraffic / Derq** | Two-wheeler & VRU behaviour | `cv_engine/motorcycle_prediction.py` (this branch) | Validate lane filtering & wrong-side rules on Indian video | P1 | **Unit-tested** |
| **PIE / JAAD / IDD-PeD** | Pedestrian crossing intention | `cv_engine/pedestrian_intention.py` (this branch) | Train/benchmark temporal classifier on IDD-PeD/PIE | P1 | **Unit-tested** |
| **GRIDSMART / Derq** | Turning-movement schematic | `intersection-movement-diagram.tsx` (PR #40) | Wire real directional counters (`N/A` currently) | P1 | **UI + Real counts** |
| **Derq V2X / RRFB** | Roadside flashing warning | `DigitalTwin3D.tsx` + `hardware/esp32_alert_beacon/` | Connect physical ESP32 (`COM_PORTS=NONE`) | P2 | **Simulated/Scaffold** |
| **FHWA SSAM / SUMO** | Deterministic conflict sim | `cv-engine/simulation/` + Eclipse SUMO 1.29 | Install SUMO optionally on larger worker | P2 | **Verified locally** |

## 4. Real Executed Countermeasure Simulation Sample (`S04`, seeds `42, 43, 44`)

> **Disclaimer:** *SIMULATION ONLY — Repeated deterministic runs compare surrogate conflict exposure under stated speed assumptions. Does NOT guarantee real-world crash or fatality reduction.*

| Intervention | Runs | HIGH_RISK Steps | CAUTION Steps | Δ vs Baseline | Min TTC (s) | Mean Min Sep (m) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `BASELINE` | 3 | 114 | 0 | `0.00%` | 0.0 | 17.822 |
| `SPEED_BREAKER_30` (0.68× speed) | 3 | 99 | 15 | `-13.16%` | 0.0 | 5.147 |
| `REFUGE_ISLAND_TIMING` (0.80× speed, 1.15× ped) | 3 | 108 | 6 | `-5.26%` | 0.0 | 9.652 |
| `FLASHING_PED_BEACON` (0.85× speed, TTC med 4.5s) | 3 | 111 | 3 | `-2.63%` | 0.0 | 10.449 |

*Scientific note:* Lower approach speed shifts vehicle arrival timing so the vehicle and crossing pedestrian remain closer for longer while reducing total `HIGH_RISK` steps (converting steps to `CAUTION`). That illustrates why surrogate metrics must always be inspected jointly (`TTC`, `PET`, separation, and exposure) rather than citing a single headline percentage.

## 5. Independent Field Validation Protocol (Pending Execution)

1. **Site Selection:** Select ≥2 geographically separated Indian intersections (e.g., one urban unsignalized crossing, one market/school corridor) with formal institutional authorization.
2. **Calibration:** Survey ≥4 non-collinear flat ground-plane points in metres; require mean reprojection error ≤ 0.5m (`CALIBRATED`).
3. **Privacy:** Restrict raw storage to private buckets, display public signage where legally required, and validate face/number-plate blurring before retention.
4. **Independent Ground Truth:** Two human annotators independently label conflict start/end timestamps & safe passes using `/dashboard/annotate`; measure inter-rater agreement (Cohen's κ).
5. **Acceptance Metrics:** Report detection (`mAP50`, `mAP50-95`), tracking (`HOTA`, `IDF1`, ID switches), trajectory (`ADE`/`FDE`), motorcycle & pedestrian intention (`P`/`R`/`F1`, lead time), and conflict metrics (`TP`/`FP`/`FN`, false alarms/hr) stratified by day/night/rain/occlusion.
6. **Non-Claim Rule:** Do not claim independent validation or crash-reduction percentages until external reviewers complete steps 1–5.
