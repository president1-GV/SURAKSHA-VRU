# COMPETITIVE_GAP_ANALYSIS.md — Global Road-Safety Benchmarking

- **Research Date:** 2026-12-25
- **Evidence Policy:** Official product documentation and credible research papers only. Vendor marketing claims are explicitly separated from independently verified results. No competitor statistics are invented.

## 1. Competitor Profiles & Sources

| Platform | Positioning & Deployments | Core Capabilities | Official / Credible Sources |
| --- | --- | --- | --- |
| **Derq (SENSE & INSIGHT)** | MIT-spinoff ITS AI platform; deployed across DOTs/cities in US, Canada, GCC (e.g., Florida DOT/TERL). SOC 2 Type II compliant. | Edge-AI video detection, VRU tracking, trajectory prediction, TTC/PET near-miss analytics, C-V2X & RRFB flashing beacon integration, web dashboard with event replay modal, heatmaps & turning-movement counts. *Vendor claims up to 90% crash drops at specific intersections (vendor-reported case studies).* | https://en.derq.com/ , https://www.itsinternational.com/ |
| **Miovision (CSM + MicroTraffic + Surtrac)** | Municipal Vision Zero & adaptive traffic platform (North America/global). MicroTraffic acquired for AI near-miss safety; Surtrac (CMU origin) for decentralized adaptive signals. | 24/7 privacy-safe video near-miss analytics, kinetic-energy conflict severity models, video-verified conflict clips, adaptive signal control. *Vendor marketing emphasizes rapid conflict diagnosis without waiting years for crash history.* | https://miovision.com/ |
| **NoTraffic** | Plug-and-play AI MobilityOS combining edge video + radar sensor fusion for signalized intersections. | Continuous multi-modal detection (vehicles, cyclists, pedestrians), on-the-fly TTC/PET near-miss tracking, before/after signal retiming safety evaluation. | https://notraffic.com/ , https://www.bts.gov/ |
| **GRIDSMART** | Single-point 180° fisheye "bell" camera intersection tracking (municipal deployments incl. US SS4A grant studies). | Trajectory capture, turning-movement counts, third-party analytics integration (e.g., near-miss hotspot studies). | https://www.a2gov.org/ (municipal usage), official GRIDSMART product ecosystem |
| **FHWA SSAM 3.0** | Free open-source US DOT Surrogate Safety Assessment Model analyzing trajectory outputs from microscopic simulations. | Automated TTC, PET, max speed, conflict classification from trajectory files (e.g., `.trj`). *Research/engineering tool, not a live camera dashboard.* | https://github.com/usdot-jpo-codehub/SSAM , FHWA Turner-Fairbank Highway Research Center |
| **Eclipse SUMO** | Open-source microscopic & continuous multi-modal traffic simulator (integrated in SURAKSHA-VRU locally!). | Vehicle/pedestrian physics, signal control, TraCI live API, Waymo2SUMO research bridging. *Simulation only — no real perception or weather optics.* | https://eclipse.dev/sumo/ , https://sumo.dlr.de/docs/TraCI.html |
| **Waymo Open Motion (WOMD / WOSAC)** | Autonomous driving open benchmark for motion forecasting & closed-loop sim agents. | Large-scale HD maps, multi-agent interaction & 8-second rollout realism benchmarks (ADE, FDE, collision/offroad rates). *Benchmark dataset, not a municipal road-safety SaaS.* | https://waymo.com/open/challenges/ |

## 2. Feature-by-Feature Comparison Matrix

| Capability | Derq | Miovision CSM | NoTraffic | GRIDSMART | FHWA SSAM | SUMO | **SURAKSHA-VRU Verdict** |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| India-specific classes (`auto_rickshaw`, `two_wheeler_rider`) | Unverified | Unverified | Unverified | Unverified | N/A | Configurable | **Ahead** (trained on IDD, 517-img held-out test: `auto_rickshaw F1=0.511`, `rider F1=0.445`) |
| 2W + Pedestrian TTC/PET explainable risk engine | Yes | Yes | Yes | Partnered | Offline sim | Via TraCI | **Comparable (math/API)**; **Behind** in field scale |
| Edge AI hardware + sensor fusion (Radar + Camera) | Yes | Yes | Yes (video+radar) | Fisheye cam | N/A | N/A | **Behind** (software-only CPU Railway + unverified ESP32 scaffold) |
| Enterprise dashboard (Events replay modal, heatmap, turning schematic) | Yes | Yes | Yes | Yes | Desktop | GUI | **Comparable (UI)** after this branch; **Behind** on live directional counters |
| 3D Digital Twin + V2X advisory visualization | Concept/Sim | No | No | No | No | 2D/3D basic | **Ahead (open interactive web 3D twin `S01–S25`)**; **Unverified** against real field trajectories |
| Video-verified real conflict clips (24/7 field) | Yes | Yes | Yes | Via partner | No | No | **Behind** (no live CCTV field feed yet) |
| SOC 2 Type II / municipal certifications | Yes (vendor-stated) | Enterprise | Enterprise | Enterprise | Gov tool | OSS | **Behind** (prototype security hardening complete, no formal audit) |
| Independent night/rain/occlusion field benchmark | Vendor claims | Case studies | Case studies | Limited | Sim only | Sim only | **Unverified** (public datasets lack weather/conflict GT) |
| Low-cost / open-architecture pilot reproducibility | Proprietary | Proprietary | Proprietary | Proprietary | Open | Open | **Ahead** (Next.js + Supabase + Railway + open Python engine) |
| Closed-loop crash reduction evidence | Case studies (vendor-cited) | Case studies | Case studies | Limited | Surrogate only | Surrogate only | **Out of Scope until field pilot** (explicitly disclaimed) |

## 3. Strategic Gaps to Close (Honest Priority Order)

1. **Real-world conflict GT & video-verified near-miss clips (P1):** Unlike Derq/Miovision, SURAKSHA-VRU does not yet ingest 24/7 calibrated Indian CCTV footage or store real annotated conflict clips.
2. **Directional lane-crossing counters (P1):** Needed to populate `NB/SB/EB/WB` turning-movement counts inside `IntersectionMovementDiagram`.
3. **Edge inference + hardware-in-the-loop beacon (P2):** Needs physical camera calibration, Jetson/Pi/GPU inference node, and connected ESP32 hardware returning true `ACKNOWLEDGED` receipts.
4. **Multi-seed countermeasure A/B evaluation (P2):** Extend the 3D/SUMO twin to compare baseline vs speed breaker / refuge island / signal retiming using statistical TTC/PET distributions.
5. **Formal compliance & penetration testing (P3):** DPDP Act 2023 legal review, multi-tenant cross-org RLS test automation, and independent security audit before any municipal deployment.
