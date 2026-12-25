# SURAKSHA-VRU

**AI-Powered Vulnerable Road User Collision Prevention System**

> **Selected theme:** PS 2 — Protecting Two-Wheeler Riders and Pedestrians  
> **Geographic scope:** India | **Production website:** https://suraksha-vru.vercel.app  
> **Status:** Active prototype (`READY_WITH_DOCUMENTED_LIMITATIONS` — not certified for unattended public-road deployment)

**Core proposal:** A low-cost roadside computer-vision system that detects and tracks pedestrians and two-wheelers, estimates potential movement conflicts using calibrated TTC/PET, and activates a local visual/audio warning when a defined risk condition is met.

---

## Repository Contents & Implemented Architecture

| Path | Description |
| --- | --- |
| [`suraksha-app/`](suraksha-app/) | **Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui** web app live on `https://suraksha-vru.vercel.app`: public research portal, Supabase Auth, protected `/dashboard` redesigned into **7 primary navigation options** preserving **all 24 screens**, Three.js 3D Digital Twin, Leaflet/OSM hotspot map, and safe CSV exports. |
| [`supabase/`](supabase/) | Linked Supabase project (`vajbplvyvnimwnbwcpyr`, Postgres 17): **5 applied migrations** (+ 1 staged multi-tenant RLS migration `20261225180000_multi_tenant_org_rls.sql`), RLS-protected tables, private Storage buckets, Realtime publication, and **3 live Edge Functions** (`health`, `ingest-risk-event`, `review-incident`). |
| [`cv-engine/`](cv-engine/) | Python 3.14 modular computer-vision & explainable risk engine: configurable road-user classes (`auto_rickshaw` supported via config), homography calibration, ByteTrack tracking, 2D TTC/PET calculator, local OpenCV privacy blurring (`cv_engine/privacy.py`), Eclipse SUMO 1.29 + TraCI Digital Twin, FastAPI server, and **59/59 passing tests**. |
| [`hardware/`](hardware/) | ESP32 alert beacon scaffold (`hardware/esp32_alert_beacon/`). Physical hardware is **not yet connected**. |
| [`docs/`](docs/) | Dashboard feature mapping & redesign report, security remediation report, 3D simulation research & validation, regression test results, owner action runbook, and final implementation report. |
| [`RESEARCH_AND_PDF_ANALYSIS.md`](RESEARCH_AND_PDF_ANALYSIS.md) | Research traceability matrix reconciling all 3 project reports & verified statistics. |
| [`safecross-dashboard/index.html`](safecross-dashboard/index.html) | Original SafeCross AI static prototype (preserved). |
| [`SURAKSHA-VRU-Research-Library.pdf`](SURAKSHA-VRU-Research-Library.pdf) / [HTML](SURAKSHA-VRU-Research-Library.html) | Detailed research references, Indian traffic datasets, and technical resources (3 pages). |
| [`SafeCross-AI-Research-Report.pdf`](SafeCross-AI-Research-Report.pdf) / [HTML](SafeCross-AI-Research-Report.html) | Original SafeCross AI technical, research, feasibility, and evaluator analysis (6 pages). |

### Current Live Implementation Status (Verified 2026-12-25)

- **Production Website (`https://suraksha-vru.vercel.app`):** **LIVE** (`HTTP 200`, `/api/health` reports `supabase_configured: true`, `cv_service_configured: true`).
- **Supabase PostgreSQL, RLS, Storage, Realtime & 3 Edge Functions:** **LIVE** on `vajbplvyvnimwnbwcpyr` (`health`, `ingest-risk-event`, `review-incident` deployed; anonymous REST denied `HTTP 401`).
- **Python TTC/PET/Risk Engine, SUMO 1.29 Digital Twin & Privacy Blur:** **59/59 tests passing** (`accept_20261225T082604Z`).
- **Fine-Tuned YOLOv8n (50 epochs, RTX 3050 GPU, 512px):** Held-out 517-image test `F1: 0.2927 → 0.4706`, `mAP@50 = 0.389`, `31.84 FPS` (pedestrian recall `0.2080` — higher-res retraining needed).
- **Dashboard Navigation:** Redesigned into **7 primary options** preserving all 24 existing routes and workflows.
- **`.gemini/` directory:** **Not tracked on GitHub `main`** (only local workspace `.gemini/settings.json` containing a non-secret MCP URL).
- **Physical warning hardware & live roadside CCTV:** Not connected (`DISCONNECTED` / documented external blockers).

### Key Engineering & Audit Reports

- [Dashboard Feature Mapping](docs/DASHBOARD_FEATURE_MAPPING.md) · [Dashboard Redesign Report](docs/DASHBOARD_REDESIGN_REPORT.md)
- [Security Remediation Report](docs/SECURITY_REMEDIATION_REPORT.md) · [Owner Action Runbook](docs/OWNER_ACTION_RUNBOOK.md)
- [3D Simulation Research](docs/3D_SIMULATION_RESEARCH.md) · [3D Simulation Validation](docs/3D_SIMULATION_VALIDATION.md)
- [Regression Test Results](docs/REGRESSION_TEST_RESULTS.md) · [Final Implementation Report](docs/FINAL_IMPLEMENTATION_REPORT.md)

### Quick Start

```bash
# 1. Run Python TTC / PET / Privacy / Digital Twin / API test suite
cd cv-engine
python -m unittest discover -s tests -v

# 2. Configure env vars (copy from .env.example — never commit secrets)
#    suraksha-app/.env.local -> NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 3. Run the Next.js 16 frontend & dashboard
cd ../suraksha-app
npm install
npm run dev

# 4. Verify lint & production build
npm run lint && npm run build
```

---

# Full 14-Page India Road Safety Research Report

---

## Table of Contents

- [Executive Summary](#executive-summary)
- [1. Problem Definition and Indian Evidence](#1-problem-definition-and-indian-evidence)
- [2. Proposed Solution and System Workflow](#2-proposed-solution-and-system-workflow)
- [3. Technical Feasibility and Architecture](#3-technical-feasibility-and-architecture)
- [4. Competitor and Existing-System Analysis](#4-competitor-and-existing-system-analysis)
- [5. Data, Research Papers and Evidence Plan](#5-data-research-papers-and-evidence-plan)
- [6. Impact Measurement and Validation](#6-impact-measurement-and-validation)
- [7. Feasibility, Deployment and Cost](#7-feasibility-deployment-and-cost)
- [8. AI-Buildability Split: 20/80](#8-ai-buildability-split-2080)
- [9. Judge Q&A; Stress Test](#9-judge-qa-stress-test)
- [10. Execution Roadmap and Demo Plan](#10-execution-roadmap-and-demo-plan)
- [11. Evaluation Strategy and Final Recommendation](#11-evaluation-strategy-and-final-recommendation)
- [12. References and Research Links](#12-references-and-research-links)

---

## Executive Summary

**Recommendation: proceed with PS 2.** The Ministry of Road Transport and Highways (MoRTH) reports that two-wheeler occupants accounted for **46.2%** of road deaths in 2024 (**81,780** deaths), while pedestrians accounted for **20.6%** (**36,526** deaths). Together these categories represent **66.8%** of reported road deaths. This creates a strong India-specific public-safety case for focusing on vulnerable road users.

The proposed SURAKSHA-VRU concept is a targeted intervention, not a generic traffic dashboard. It uses a roadside camera, object detection, multi-object tracking and trajectory-based surrogate safety measures to identify potentially dangerous pedestrian–vehicle interactions. When a risk condition is met, the system triggers a local warning and records an anonymised event for later analysis.

> **Critical qualification:** the system cannot claim that it predicts every crash or reduces fatalities until it has been tested in a real pilot. The first demonstrable outcome should be reliable detection, risk-estimation performance, low alert latency and measurable changes in yielding behaviour or near-miss indicators.

### Decision snapshot

| Decision area | Recommendation |
| --- | --- |
| Selected theme | PS 2 — Protecting Two-Wheeler Riders and Pedestrians |
| Primary scenario | Pedestrian crossing or moving near a road while a two-wheeler approaches |
| First deployment setting | One controlled crossing, school zone, bus stop or semi-urban junction |
| Core technical proof | Detection → tracking → calibrated trajectories → TTC/PET or conflict logic → warning |
| Primary users | Road-owning authority, municipal body, school/campus operator or traffic police |
| Main risk | False alarms and unreliable trajectory/risk estimation in heterogeneous traffic |

### What success looks like

- A live camera feed detects and tracks pedestrians and two-wheelers.
- The risk engine calculates a documented, reproducible conflict indicator.
- A warning is triggered under controlled, pre-defined conditions.
- The system reports misses, false alarms, latency and degraded conditions honestly.
- A small pilot plan identifies a responsible operator, site permissions, cost and maintenance.

---

## 1. Problem Definition and Indian Evidence

India recorded **4,87,707** reported road accidents, **1,77,175** deaths and **4,71,441** injuries in 2024, according to MoRTH's *Road Accidents in India 2024* report. The figures are police-reported national statistics and should be cited with their reporting scope.

| Road-user category | Deaths in 2024 | Share of total deaths | Change from 2023 |
| --- | --- | --- | --- |
| Two-wheelers | 81,780 | 46.2% | +5.5% |
| Pedestrians | 36,526 | 20.6% | +3.7% |
| **Combined** | **118,306** | **66.8%** | — |

### Why this matters

The two categories are not interchangeable: a two-wheeler rider is exposed because the vehicle offers limited external protection, while a pedestrian has no vehicle enclosure at all. The MoRTH report also notes that, on National Highways in 2024, two-wheelers accounted for **29,191** deaths and pedestrians for **11,386** deaths. It further reports that two-wheeler fatalities on National Highways rose **8.9%** compared with 2023.

### Root causes to investigate at the selected site

- Mixed traffic and unpredictable lateral movements, including filtering, turning and overtaking.
- Pedestrian crossings that are absent, poorly placed, obstructed or ignored.
- High approach speeds near settlements, schools, markets and bus stops.
- Occlusion by buses, parked vehicles, roadside stalls and larger vehicles.
- Poor night-time contrast, inadequate street lighting, glare and rain-related visibility loss.
- Limited use of safe pedestrian infrastructure and inconsistent yielding behaviour.
- Weak site-specific evidence about near-misses; official crash records alone do not reveal every conflict.

### Problem statement in two sentences

> Pedestrians and two-wheeler occupants account for a large share of road deaths in India, yet dangerous interactions at crossings and roadside activity points may occur before a crash is recorded. SURAKSHA-VRU will test whether a low-cost roadside vision system can identify selected pedestrian–two-wheeler conflicts early enough to issue a useful warning and generate evidence for targeted safety improvements.

### Scope boundary

The first version should focus on one clearly defined conflict scenario and a small number of road-user classes. It should not attempt to solve all road-safety problems, automate challans, identify individuals, or claim national coverage.

---

## 2. Proposed Solution and System Workflow

SURAKSHA-VRU is a roadside perception and warning prototype. It is designed to support—not replace—road engineering, enforcement, public education or human supervision.

| Stage | Function | Output |
| --- | --- | --- |
| 1. Video input | Fixed roadside camera; defined field of view | Live frames with timestamps |
| 2. Detection | Detect pedestrian, motorcycle/two-wheeler and relevant surrounding classes | Bounding boxes and confidence scores |
| 3. Tracking | Associate detections across frames | Track IDs and trajectories |
| 4. Calibration | Map image coordinates to a site-specific road plane where feasible | Approximate ground-plane positions |
| 5. Conflict analysis | Estimate direction, speed, conflict point, TTC/PET or other selected measure | Risk state with uncertainty |
| 6. Alert | Trigger LED/sign/speaker only when validated rule is met | Local warning event |
| 7. Logging | Store event metadata and anonymised snapshots if permitted | Audit trail and analytics |
| 8. Dashboard | Show events, operating state and aggregate hotspot trends | Operator view |

### Recommended MVP scenario

A pedestrian approaches or enters a marked/known crossing zone while a two-wheeler approaches on a defined road path. The system detects both, estimates whether their projected paths intersect within a defined time window, and issues a warning if the measured risk crosses a site-calibrated threshold.

### Risk logic: do not rely on proximity alone

A pedestrian and motorcycle appearing close in one video frame does not prove a collision risk. The system needs temporal information, movement direction, a plausible conflict point and a defined measure of interaction. Time-to-collision (TTC) and post-encroachment time (PET) are established surrogate safety measures in traffic-conflict research. Their thresholds must be calibrated to the selected site and scenario.

| Indicator | Meaning | Use and limitation |
| --- | --- | --- |
| TTC | Estimated time remaining before two projected paths would collide if current motion continued | Useful for approaching conflicts; sensitive to noisy speed/direction estimates. |
| PET | Time gap between one road user leaving a conflict area and another arriving at it | Useful for crossing conflicts; generally measured after the interaction point is traversed. |
| Minimum distance | Closest estimated separation between tracked road users | Can flag proximity but can over-alert when paths do not conflict. |
| Warning latency | Time from qualifying risk state to alert output | Directly testable end-to-end system metric. |

### Recommended risk states

| State | Meaning | System action |
| --- | --- | --- |
| Normal | No defined conflict detected | Continue tracking; no alert |
| Caution | Potential conflict, uncertain or developing | Optional low-intensity visual cue / operator log |
| High risk | Predefined TTC/conflict rule met with sufficient confidence | Trigger warning and log event |
| Degraded | Occlusion, low confidence, camera failure or severe visibility loss | Suppress unsafe automated claims; display degraded status |

> A degraded state is essential: a system that cannot see reliably must not silently behave as if it can.

---

## 3. Technical Feasibility and Architecture

| Layer | Suggested technology | Notes |
| --- | --- | --- |
| Computer vision | YOLO-family detector / OpenCV | Benchmark against the Indian target scene; model choice should follow measured performance. |
| Tracking | ByteTrack or another multi-object tracker | Track stability and ID switches matter for trajectory quality. |
| Risk engine | Python; geometry and trajectory calculations | Keep rules interpretable; version and test thresholds. |
| Backend | FastAPI | Expose device health, events and configuration. |
| Database | PostgreSQL | Store timestamps, site ID, event metrics and model/version metadata. |
| Frontend | React + TypeScript | Operator dashboard; avoid making it the core product. |
| Map | Leaflet + OpenStreetMap | Show site and aggregate event locations only where appropriate. |
| Edge compute | Existing laptop first; evaluate edge device later | Do not buy costly hardware before proving the pipeline. |
| Warning | LED panel / beacon / buzzer / speaker | Use safe, non-distracting, locally approved warning design. |

### Prototype feasibility

A hackathon prototype is feasible if it is restricted to one camera view, a small number of classes and one conflict scenario. A credible demonstration can run on a laptop with a USB camera or a carefully selected test video, with a physical or simulated warning output. A live test should be conducted only in a controlled area with permission and without placing participants in danger.

### Main technical blockers

- **Camera calibration:** image pixels do not directly equal metres or km/h. A site-specific calibration method is needed for speed and distance estimates.
- **Occlusion and dense traffic:** vehicles, pedestrians and roadside objects can hide one another.
- **Night, rain and glare:** detector confidence and track continuity can deteriorate.
- **Perspective:** distant objects appear smaller; a single pixel threshold is not valid across the whole frame.
- **False alerts:** excessive warnings can cause users to ignore the system.
- **Warning safety:** alerts must not distract, startle or create new hazards.
- **Operational reliability:** power, weatherproofing, connectivity, camera cleaning and maintenance matter.

### Testing matrix

| Condition | Test requirement | Report |
| --- | --- | --- |
| Daylight | Different clothing, vehicle types, traffic densities | Detection recall, precision, track continuity |
| Low light | Streetlights, headlamps, dark clothing | Detection/track degradation and false negatives |
| Rain / wet road | Rainfall or safe recorded rain footage; reflections | Detection, alert errors and degraded-state behaviour |
| Occlusion | Pedestrian partly hidden; motorcycle behind larger vehicle | Track loss, recovery time, missed conflicts |
| Dense mixed traffic | Auto-rickshaws, cars, buses and two-wheelers | Class confusion and processing latency |
| Camera movement / failure | Vibration, obstruction, network/power interruption | Fault detection and safe shutdown/degraded state |

---

## 4. Competitor and Existing-System Analysis

The competitive landscape already includes AI traffic enforcement and monitoring products. SURAKSHA-VRU must not claim that AI vehicle detection or roadside video analytics are new. The differentiation must be the specific preventive pedestrian–two-wheeler conflict workflow, its warning mechanism and measured safety outcomes.

| Existing system / provider | Publicly described capability | Implication for SURAKSHA-VRU |
| --- | --- | --- |
| Vehant OKEAN TrafficMon VIDES | Video-based violation detection including over-speeding, red-light jumping, wrong-way/lane violations, triple riding, no-helmet and ANPR; edge processing and ATMS integration. | Acknowledge established enforcement capabilities. Differentiate through conflict trajectory analysis and local preventive warning—not generic violation detection. |
| Vehant traffic analytics / ATMS | Traffic monitoring, enforcement and analytics modules. | Do not position as a replacement for ATMS. Propose a focused add-on or low-cost site-level intervention. |
| Government road-safety infrastructure | Traffic police, road-owning agencies and highway operators use a mix of engineering, enforcement and monitoring systems. | Deployment requires agency permission, operational ownership and integration planning. |
| mParivahan / transport portals | Transport and vehicle-related citizen services. | Not a direct competitor for roadside real-time conflict detection. |

### Competitor gap to validate—not assume

- Is the chosen location already covered by a capable ATMS or smart-camera installation?
- Does the existing operator have a pedestrian/cyclist conflict-warning function?
- Are warnings delivered to drivers, pedestrians or only a control room?
- What is the installed and recurring cost per location?
- What are the documented false-alarm and availability rates?
- Can the system operate without facial recognition or number-plate identification?

### Differentiation statement

> SURAKSHA-VRU is a focused, low-cost roadside conflict-warning prototype for vulnerable road users. Rather than merely recording violations, it combines tracked movement, interpretable surrogate safety indicators and a local preventive alert, then measures whether the intervention changes yielding behaviour or observed conflict patterns.

### Novelty risks

The concept is not globally unprecedented: pedestrian detection, collision warning and TTC/PET analysis are established research and product areas. The novelty must therefore be framed as a context-specific integration and validation contribution for Indian heterogeneous traffic, not as invention of the underlying algorithms.

---

## 5. Data, Research Papers and Evidence Plan

### 5.1 Public Indian traffic dataset

The Indian Traffic Dataset (ITD v1.2) repository describes **9,200+** annotated images, **280,000+** labelled objects and coverage across **25+** locations in **14** Indian states/UTs. Listed classes include two-wheelers, pedestrians and multiple vehicle categories. The repository describes day/night, urban, highway and expressway scenes.

The repository reports YOLOv8 benchmark values of **mAP@50 0.91**, **precision 0.87** and **recall 0.86**. These are the repository's reported results; they are not guaranteed performance for SURAKSHA-VRU, and should not be repeated as your own model results. Check the dataset's exact train/test protocol, per-class metrics and current data access before use.

> **Licensing:** the repository states that the pretrained models are under **CC BY-NC 4.0** and may be shared/adapted for research and non-commercial purposes with attribution. Verify whether the dataset assets have the same terms before redistribution or commercial use.

### 5.2 MoRTH official data

Use the MoRTH 2024 report for the national baseline and clearly identify whether a statistic refers to road-user victim category, impacting vehicle, road type, or crash cause. These are different measures. For example, 46.2% refers to people killed who were two-wheeler users; it does not mean that two-wheelers caused 46.2% of all crashes.

### 5.3 Relevant Indian research

| Study | Finding / method | How it informs this project |
| --- | --- | --- |
| Integrated VISSIM–SSAM approach for pedestrian crossings (Kolkata; 2024) | Uses calibrated traffic simulation, TTC and PET to identify pedestrian-vehicle conflicts and simulate mitigation measures. Reports >90% conflict-frequency prediction accuracy within its study setup and simulated conflict reductions of 26–51%. | Strong Indian precedent for surrogate safety measures. Do not transfer the study's accuracy or simulated reductions to your own system. |
| Pedestrian–vehicle interaction dynamics at unsignalised intersections (India; 2019) | Uses trajectory-based interaction patterns and surrogate safety measures including speed, TTC and gap/PET profiles across Indian intersections. | Supports behaviour-aware conflict analysis rather than proximity-only alerts. |
| ITD: Indian Traffic Dataset for Intelligent Transportation Systems (COMSNETS 2024) | Indian traffic dataset for heterogeneous traffic analytics; repository includes object categories and TTC-related use cases. | Useful detection/traffic-scene starting point; not by itself a labelled near-miss ground-truth dataset. |

### 5.4 Data gap

A key gap is a representative Indian dataset of pedestrian–two-wheeler near-miss events with reliable trajectories, conflict-point annotations, TTC/PET values and contextual labels for night, rain and occlusion. Public object-detection images cannot alone validate a collision-risk model.

### 5.5 Data acquisition plan

- Use ITD for initial detector benchmarking after checking download and licensing terms.
- Record controlled, permissioned video in a safe test area; do not stage dangerous interactions on public roads.
- Annotate track IDs, road-user classes, crossing/conflict zones and event timestamps.
- Have at least two annotators review a subset and resolve disagreements.
- Keep a held-out test set from different times/conditions and avoid train/test leakage from adjacent video frames.
- Record camera location, height, angle, frame rate, calibration and weather/lighting conditions.
- Use synthetic data only for stress tests and label it clearly; never represent it as real crash evidence.

---

## 6. Impact Measurement and Validation

> The system's first-stage impact should be evaluated using surrogate safety and behaviour measures. A hackathon prototype cannot establish a statistically credible reduction in fatalities. Fatality reduction would require a longer, appropriately designed field evaluation with a comparison condition and enough exposure data.

| Metric | Definition / measurement | Why it matters |
| --- | --- | --- |
| Pedestrian recall | Share of annotated pedestrian instances detected | Missed pedestrians can invalidate risk calculations. |
| Two-wheeler recall | Share of annotated two-wheeler instances detected | Missed motorcycles create blind spots. |
| Precision / false-positive rate | Share of detections/alerts that are correct under defined labels | Too many false alerts reduce trust. |
| Track continuity / ID switches | Stability of object identity across frames | Trajectory estimates depend on stable tracks. |
| TTC/PET error | Difference between system estimate and manually annotated reference | Validates the risk engine, not just detection. |
| Alert latency | Time from qualifying risk state to warning output | Warning must arrive early enough to be useful. |
| Yielding response | Observed driver slowing/stopping or pedestrian waiting after alert | Measures behavioural response to intervention. |
| Near-miss frequency | Conflicts per defined exposure unit, such as crossing events or observation hours | Can indicate change in conflict patterns; requires careful study design. |
| System availability | Operating time excluding planned maintenance | Important for real deployment. |

### Suggested prototype targets (hypotheses only)

Set provisional targets only after establishing a baseline and test protocol. Example targets for a controlled daytime test could include **≥90% recall** for the selected classes, end-to-end alert latency **under 1 second** after the risk rule is met, and a pre-agreed maximum false-alert rate. These are engineering targets, not current results. Night and rain targets should be reported separately and may be lower.

### Pilot design

- Select one site with the road-owning authority and document the conflict scenario.
- Collect a baseline period without active warning, using privacy-respecting observation.
- Install the warning in a controlled, approved manner and collect a comparable intervention period.
- Measure exposure (crossings, vehicle passes, operating hours), warning counts, false alerts and yielding.
- Compare like-for-like time periods and account for traffic volume, weather, school schedules and road works.
- Use an independent reviewer for event annotation and publish limitations.

---

## 7. Feasibility, Deployment and Cost

### 7.1 Six-person team structure

| Role | Ownership |
| --- | --- |
| 1. Team lead / system architect | Problem scope, interfaces, integration, risk decisions and evaluator defence. |
| 2. AI/ML engineer | Detector selection, fine-tuning if needed, per-class evaluation. |
| 3. Computer-vision / tracking engineer | Tracking, camera calibration, trajectories and TTC/PET validation. |
| 4. Backend engineer | FastAPI, event schema, database, device health and logging. |
| 5. Frontend engineer | Operator dashboard, event review and aggregate visualisation. |
| 6. Hardware / field testing / research | Camera and alert device, safe test setup, permissions, annotations, cost and pilot documentation. |

### 7.2 Indicative MVP hardware budget

| Item | Planning range (INR) | Assumption |
| --- | --- | --- |
| USB camera | ₹1,000–₹3,000 | Basic indoor/controlled prototype camera; outdoor-rated equipment costs more. |
| LED / warning light | ₹500–₹1,500 | Small demonstration unit, not a certified roadside sign. |
| Buzzer / speaker | ₹200–₹600 | Bench demonstration only; alert sound must be assessed for safe use. |
| Microcontroller | ₹300–₹800 | For simple alert output. |
| Mounting / power / wiring | ₹500–₹1,500 | Basic prototype setup. |
| **Total incremental hardware** | **₹2,500–₹7,400** | Assumes existing laptop; excludes edge computer, outdoor enclosure, installation and field permissions. |

*These are planning estimates, not supplier quotations. A real roadside deployment will require weatherproof cameras, mounting, power backup, secure communications, protective enclosure, maintenance and possibly edge compute. Costs can rise substantially.*

### 7.3 Likely deployment partners

- Municipal corporation or local road-owning agency.
- Traffic police for site selection and operational coordination.
- School, college or campus operator for a controlled crossing pilot.
- State PWD / highway authority where the selected road falls under its jurisdiction.
- Research institution or road-safety NGO for independent evaluation.

### 7.4 Privacy, permissions and safety governance

- Obtain written permission from the road/site owner before installing or operating cameras or warning devices.
- Use a camera field of view limited to the necessary road area; avoid audio recording unless clearly necessary and authorised.
- Prefer on-device processing and store event metadata rather than continuous identifiable footage.
- Blur faces and number plates in any retained research/demo footage unless retention is lawful and specifically authorised.
- Display required notices and follow applicable law, institutional policy and authority instructions.
- Define retention periods, access controls, encryption, incident handling and deletion procedures.
- Do not issue automatic challans or make legal determinations from an experimental model.
- Do not activate roadside warnings on public roads without approval and a safety review.

### 7.5 Commercial / operating model

Potential customers include municipal bodies, school/campus operators, highway concessionaires and road authorities. A practical model could combine one-time installation with annual maintenance and optional analytics. Before proposing pricing, obtain actual supplier quotations and calculate total cost of ownership per site, including power, connectivity, replacement, cleaning, calibration and operator time.

---

## 8. AI-Buildability Split: 20/80

| AI tools can accelerate | Engineering judgment remains essential |
| --- | --- |
| Dashboard scaffolding and charts | Whether the dashboard metrics are meaningful and correctly computed. |
| FastAPI routes and database boilerplate | Reliable event schema, fault handling, security and data retention. |
| Pretrained detector integration | Model validation on the target Indian scene and class imbalance handling. |
| Basic tracking integration | Track stability, ID switches and trajectory uncertainty. |
| Synthetic test video generation | Clear separation of simulated results from real-world evidence. |
| Documentation and diagrams | Correct safety claims, assumptions, limitations and deployment responsibilities. |

### Risk of AI-only development

An AI-generated interface can make an unvalidated risk score look authoritative. The most serious failure would be to equate object detection with collision prediction. The team must be able to explain the coordinate system, calibration, assumptions, TTC/PET computation, threshold selection, alert latency and failure behaviour without relying on a code assistant.

### Architecture stress-test

> **Judge request:** add a new road-user class (for example, auto-rickshaw) without rewriting the entire system. A well-structured implementation should support model class configuration, class mapping and risk-rule configuration separately. Demonstrate the change on a test clip; do not claim live retraining.

---

## 9. Judge Q&A; Stress Test

| Likely question | Strong answer | Follow-up risk |
| --- | --- | --- |
| How do you know a collision will occur? | We do not claim certainty. We estimate a potential conflict using tracked trajectories and validated surrogate indicators such as TTC/PET, with explicit uncertainty and alert thresholds. | What if the pedestrian changes direction? Explain continuous re-estimation and degraded/uncertain states. |
| How is this different from traffic AI products? | We acknowledge existing violation detection and monitoring. Our focus is a specific pedestrian–two-wheeler conflict workflow with local preventive warnings and measured yielding outcomes. | Could an incumbent add it? Yes; our case is focused affordability, validation and deployment fit, not an impossible-to-copy algorithm. |
| What happens at night or in rain? | We test and report those conditions separately. If visibility or confidence degrades, the system indicates degraded operation rather than presenting an unreliable risk score. | Would you use thermal cameras? Only if a cost-benefit pilot justifies them. |
| Can you prove fewer deaths? | Not from a hackathon prototype. We first measure detection, risk-estimation error, latency, yielding and near-miss indicators. Fatality impact requires a longer controlled field study. | What if drivers ignore alerts? Measure response and redesign alert placement/intensity. |
| Who pays and maintains it? | Potential operators are local authorities, schools/campuses and road agencies. We will provide a site-specific bill of materials and recurring maintenance estimate. | Why choose you over an established vendor? Demonstrate targeted capability and independently measured outcomes at a lower-cost pilot site. |

---

## 10. Execution Roadmap and Demo Plan

| Phase | Work package | Exit criteria |
| --- | --- | --- |
| A. Research and scope | Confirm one site scenario; review MoRTH, ITD and relevant studies; define safety use case. | One-page problem definition, evidence table, risk scenario and data plan. |
| B. Dataset and baseline | Obtain permitted data; build annotations; benchmark detection. | Per-class precision/recall and documented test split. |
| C. Tracking and calibration | Track objects; calibrate a controlled camera view; estimate trajectories. | Stable track IDs and repeatable coordinate transformation. |
| D. Risk engine | Implement and validate TTC/PET or selected conflict rule. | Reference annotations, error analysis and threshold rationale. |
| E. Warning and dashboard | Connect warning output, backend and operator dashboard. | End-to-end demo from camera to warning to event log. |
| F. Robustness testing | Night, rain-like conditions, occlusion, dense traffic and camera failure. | Condition-wise results, false-alert analysis and degraded-state behaviour. |
| G. Pilot readiness | Cost, permission, privacy, maintenance and evaluation plan. | Deployment proposal with responsible operator and bill of materials. |

### Suggested 3-minute demonstration video

- **0:00–0:20** — State the Indian road-safety problem with the official MoRTH numbers.
- **0:20–0:45** — Show the target crossing and explain who is protected.
- **0:45–1:30** — Show live detection and stable tracking of a pedestrian and two-wheeler.
- **1:30–2:00** — Show the risk calculation, assumptions and trigger threshold.
- **2:00–2:25** — Show the physical/simulated warning and event logging.
- **2:25–2:45** — Show test metrics, including at least one failure case.
- **2:45–3:00** — Explain pilot operator, approximate cost and next validation step.

### Repository reproducibility checklist

- [x] README with setup context, research scope and architecture overview.
- [ ] Model weights and dataset references with exact licenses and attribution.
- [ ] Configuration file for camera, classes, thresholds and warning output.
- [ ] Sample permitted test video and expected output for offline reproduction.
- [ ] Evaluation scripts and saved metrics, not only screenshots.
- [x] No credentials, API keys or private footage committed to the repository.
- [ ] Demo video must show the same code and build that are available in the repository.

---

## 11. Evaluation Strategy and Final Recommendation

> The supplied judging rubric assigns **25%** to road-safety impact and **20%** to proof of concept. Those two areas together account for **45%** of the explicitly weighted score. The listed weights total **95%** before the unweighted 'Scalability and cost' line; confirm the missing 5% with the organiser before calculating a final score.

| Criterion supplied | Weight | What SURAKSHA-VRU must prove |
| --- | --- | --- |
| Road-safety impact | 25% | A clear chain from conflict detection to warning to measurable safety behaviour. |
| Proof of concept | 20% | Working end-to-end camera → tracking → risk → alert demo. |
| Novelty and innovation | 10% | Specific Indian VRU conflict-warning focus, not generic YOLO detection. |
| Technical soundness | 10% | Calibration, interpretable risk logic, uncertainty and failure handling. |
| Problem understanding and evidence | 10% | MoRTH data, local observation and accurately defined user groups. |
| Feasibility and pilot readiness | 10% | Site owner, permissions, cost, maintenance and deployment plan. |
| Demo video | 10% | Reproducible, concise and honest demonstration. |
| Scalability and cost | Not specified | Show a modular multi-site path and total cost of ownership. |

### Major red flags to avoid

- Claiming 95–99% collision prediction accuracy without a properly labelled test set.
- Using uncalibrated pixel distance as real-world speed or collision time.
- Showing only bounding boxes and calling it a collision-warning system.
- Reporting synthetic test results as real Indian road outcomes.
- Ignoring night, rain, occlusion and false alerts.
- Claiming fatalities will fall by a fixed percentage without a field evaluation.
- Collecting identifiable video or installing roadside hardware without permission.
- Adding blockchain, AR/VR or unrelated features that do not improve the safety intervention.

### Final verdict

> **GREEN LIGHT — Select PS 2.** The strongest reason is that it combines a major Indian road-fatality burden with a prototype that can be demonstrated as a complete preventive intervention. The project remains conditional on proving that the risk logic is reliable enough to trigger useful warnings, rather than simply detecting objects.

### Recommended next decision

Before full development, conduct a short feasibility sprint: choose one representative crossing scenario, inspect the ITD dataset and license, collect a small permissioned video sample, benchmark pedestrian/two-wheeler detection, and manually verify whether TTC/PET can be estimated from the selected camera view. If this fails, simplify the scenario or change camera placement before building the dashboard.

---

## 12. References and Research Links

### Primary Indian evidence

1. Ministry of Road Transport and Highways, Government of India. *Road Accidents in India 2024*. Official report.  
   https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf
2. MoRTH 2024 report, Section 4, Table 4.4 and Table 4.5: road-user fatality categories and impacting-vehicle matrix. See especially report pages 61–65.

### Datasets and software research

3. Agarwal, A., Thombre, A., Kedia, K. & Ghosh, I. (2024). “ITD: Indian Traffic Dataset for Intelligent Transportation Systems.” *16th International Conference on COMmunication Systems & NETworkS (COMSNETS)*, Bengaluru. DOI: `10.1109/COMSNETS59351.2024.10427394`.  
   Repository: https://github.com/tsim-iitr/ITD-Indian-traffic-dataset
4. ITD repository README and model metrics/licensing.  
   https://github.com/tsim-iitr/ITD-Indian-traffic-dataset/blob/main/README.md  
   *(Repository currently reports 9,200+ annotated images, 280,000+ labels, 25+ locations across 14 states/UTs, and YOLOv8 mAP@50 0.91, precision 0.87 and recall 0.86. These are repository-reported figures, not independently reproduced project results.)*

### Indian pedestrian conflict research

5. “An integrated VISSIM-SSAM approach to predicting and mitigating pedestrian crashes and severity along urban crossings.” *Case Studies on Transport Policy*, Volume 15, March 2024, Article 101153. DOI: `10.1016/j.cstp.2024.101153`.  
   https://www.sciencedirect.com/science/article/pii/S2213624X24000087
6. “Evaluating pedestrian vehicle interaction dynamics at un-signalized intersections: A proactive approach for safety analysis.” PubMed record:  
   https://pubmed.ncbi.nlm.nih.gov/31677475/

### Competitor / market research

7. Vehant Technologies, OKEAN TrafficMon VIDES — official product description.  
   https://www.vehant.com/solutions/vides/video-incident-detection-enforcement-system/
8. Vehant Technologies, Traffic AI — official solution description.  
   https://www.vehant.com/traffic-ai/

### Other useful resources

9. OpenStreetMap — road and crossing context, subject to local mapping completeness and ODbL attribution requirements.  
   https://www.openstreetmap.org/
10. Government of India Gazette / applicable local permissions and privacy requirements should be checked before any camera deployment. Do not treat this report as legal advice; obtain written site-owner and authority approval.

---

> **Research integrity note:** Product capabilities are summarised from public vendor descriptions and are not independent performance audits. Dataset metrics are repository-reported. Proposed targets, costs and system architecture are planning assumptions that must be tested and verified by the project team.
