# Research and PDF Analysis — SURAKSHA-VRU

This document consolidates the findings from the three project research documents inspected in this repository:

1. **SURAKSHA-VRU: AI-Powered Vulnerable Road User Collision Prevention System** (14-page attached PDF — full text preserved in [`README.md`](README.md)).
2. **SafeCross AI: Predictive Pedestrian–Two-Wheeler Conflict Warning System** ([`SafeCross-AI-Research-Report.pdf`](SafeCross-AI-Research-Report.pdf), 6 pages).
3. **SURAKSHA-VRU Research & Dataset Library** ([`SURAKSHA-VRU-Research-Library.pdf`](SURAKSHA-VRU-Research-Library.pdf), 3 pages, & [`SURAKSHA-VRU-Research-Library.html`](SURAKSHA-VRU-Research-Library.html)).

> **Availability note:** The original 14-page PDF file attached in conversation is not stored as a binary in this repository folder; its complete extracted text and tables are preserved in `README.md`. All statistics below retain their reporting scope and caveats.

---

## Verified vs Unverified Statistics

| Statistic | Reported Value | Source & Scope | Verification Status |
|---|---|---|---|
| Total reported road accidents (India, 2024) | 4,87,707 | MoRTH *Road Accidents in India 2024* (police-reported national stats) | Cited in primary report PDF — verify exact table in official PDF before final submission |
| Total road deaths (India, 2024) | 1,77,175 | MoRTH 2024 | Cited in primary report PDF |
| Total road injuries (India, 2024) | 4,71,441 | MoRTH 2024 | Cited in primary report PDF |
| Two-wheeler occupant deaths (2024) | 81,780 (46.2% share, +5.5% YoY) | MoRTH 2024 victim category (NOT crash-causation %) | Cited in both PDFs; matches 81,780 / 177,175 ≈ 46.16% |
| Pedestrian deaths (2024) | 36,526 (20.6% share, +3.7% YoY) | MoRTH 2024 victim category | Cited in both PDFs; matches 36,526 / 177,175 ≈ 20.62% |
| Combined two-wheeler + pedestrian deaths | 118,306 (66.8% share) | Sum of above two categories | Arithmetic verified (81,780 + 36,526 = 118,306; 66.77%) |
| National Highway fatalities (2024) | 29,191 two-wheeler (+8.9% YoY), 11,386 pedestrian | MoRTH 2024 | Cited in primary report PDF |
| Ages 18–45 fatality share | ~66.1% | Cited in *SafeCross AI* secondary summary only | **UNVERIFIED** — confirm original MoRTH table/denominator before citing officially |

---

## Research Traceability Matrix

| Research finding | Original source | Proposed feature | Implementation status | Validation |
|---|---|---|---|---|
| 66.8% of reported road deaths are two-wheelers + pedestrians | [MoRTH 2024 Report](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf) | Focus strictly on pedestrian–two-wheeler crossing conflicts (PS 2) | IMPLEMENTED (scope + landing/research pages) | Source PDF URL linked; verify table pp. 61–65 |
| Proximity alone causes false alarms; TTC & PET required | [FHWA SSAM](https://www.fhwa.dot.gov/publications/research/safety/08051/), [VISSIM-SSAM Kolkata 2024](https://www.sciencedirect.com/science/article/pii/S2213624X24000087) | 2D converging-path TTC + conflict-zone PET calculator | IMPLEMENTED (`cv-engine/cv_engine/ttc_pet.py`) | Unit-tested on converging, parallel, diverging, and uncalibrated cases |
| Pixel distances ≠ metres without calibration | [OpenCV Docs](https://docs.opencv.org/), both PDFs | Homography ground-plane calibration module with `UNCALIBRATED_IMAGE_SPACE` flag | IMPLEMENTED (`cv-engine/cv_engine/calibration.py`) | Tested — uncalibrated mode explicitly blocks real-world speed/TTC claims |
| Track stability / occlusion / ID switches matter | [ByteTrack Paper](https://arxiv.org/abs/2110.06864) | Track history buffer, staleness & occlusion detection, degraded state | IMPLEMENTED (`cv-engine/cv_engine/trajectory.py`) | Unit-tested for stale/low-confidence tracks |
| Indian heterogeneous traffic detection requires Indian data | [ITD v1.2](https://github.com/tsim-iitr/ITD-Indian-traffic-dataset), [IDD](https://idd.insaan.iiit.ac.in/) | Configurable class mapping (e.g., `auto_rickshaw` added via config) | IMPLEMENTED (`cv-engine/cv_engine/config.py`) | Unit-tested; model weights NOT bundled/trained yet |
| Degraded state must suppress unsafe warnings | SURAKSHA-VRU 14-page PDF §2 | `UNKNOWN` / `DEGRADED` risk state when confidence/visibility/calibration is poor | IMPLEMENTED (`cv-engine/cv_engine/risk_engine.py`) | Unit-tested |
| Competitors focus on violation detection/ANPR, not pre-conflict warning | [Vehant VIDES](https://www.vehant.com/solutions/vides-video-incident-detection-enforcement-system/), [Vehant Traffic AI](https://www.vehant.com/traffic-ai/) | Preventive local warning + operator audit loop, no automated challans/face recognition | IMPLEMENTED (architecture & scope) | Documented positioning hypothesis |
| Privacy & written permissions mandatory | SURAKSHA-VRU 14-page PDF §7.4 | Private storage buckets, RLS, audit logs, minimal metadata retention | IMPLEMENTED (schema/RLS/docs) | Requires institutional/legal sign-off before field deployment |
| Local hardware warning delivery must be confirmed | SURAKSHA-VRU 14-page PDF §2, SafeCross PDF §9 | Alert states `PENDING/QUEUED/SENT/ACKNOWLEDGED/FAILED/EXPIRED` | IMPLEMENTED (DB schema + Edge Function) | Hardware not physically connected yet |
| Earlier planning budgets differ across PDFs | SafeCross PDF: ₹22,000–₹58,000; SURAKSHA-VRU PDF: ₹2,500–₹7,400 (laptop-based MVP) | Documented transparently as planning estimates, not quotes | DOCUMENTED | Supplier quotes required before pilot |
| Road-safety KPIs require real exposure data | Both PDFs | Real Supabase queries + explicit empty states (no fake fatality reduction claims) | IMPLEMENTED (`suraksha-app/`) | Requires real pilot data |

---

## Differences Reconciled Across Documents

1. **Project name:** The original PDF/repo uses **SURAKSHA-VRU**; the earlier prototype was titled **SafeCross AI** (`safecross-dashboard/`, `SafeCross-AI-Research-Report.*`). We keep the unified product name **SURAKSHA-VRU** while preserving all `SafeCross AI` legacy files untouched.
2. **Budget estimates:** SafeCross AI estimated ₹22,000–₹58,000 (including edge computer & optional radar); SURAKSHA-VRU estimated ₹2,500–₹7,400 incremental hardware assuming an existing laptop. Both are assumptions, not vendor quotes.
3. **Vehant VIDES URL:** Two variants appeared across the PDFs (`.../solutions/vides/video-incident-...` vs `.../solutions/vides-video-incident-...`). Confirm live availability when submitting final references.
