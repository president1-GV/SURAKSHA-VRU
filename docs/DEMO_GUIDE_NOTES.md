# Technical Demo Guide & Rubric Notes — SURAKSHA-VRU

## Rubric Weight Note
The supplied rubric assigns 25% (Road-safety impact), 20% (Proof of concept), 10% (Novelty), 10% (Technical soundness), 10% (Problem evidence), 10% (Feasibility & pilot readiness), and 10% (Demo video) — totaling **95%** before the unweighted **Scalability and cost** criterion. Confirm the missing 5% with the organiser before computing final scores.

## Suggested 3-Minute Demo Flow
- **0:00–0:20** — Cite MoRTH 2024: 4,87,707 accidents, 1,77,175 deaths; two-wheelers 81,780 (46.2%), pedestrians 36,526 (20.6%), combined 118,306 (66.8%) — victim categories, not causation %.
- **0:20–0:45** — Show the selected crossing scenario and explain why VRU crossing conflicts matter.
- **0:45–1:30** — Show `suraksha-app/` `/dashboard/live` (opt-in preview) & explain `cv-engine/` YOLO + ByteTrack pipeline (show `python run_demo.py` offline reproduction).
- **1:30–2:00** — Show `/dashboard/sandbox` (`SIMULATED`) demonstrating why parallel proximity does NOT trigger a false alarm, while converging crossing computes exact TTC.
- **2:00–2:25** — Show `/dashboard/risk-events`, `/dashboard/incidents` review workflow, and Supabase RLS / audit logging.
- **2:25–2:45** — Demonstrate **failure / DEGRADED case**: uncheck calibration or lower confidence below 0.45 → system switches to `UNKNOWN / DEGRADED` and suppresses unsafe warnings.
- **2:45–3:00** — Present pilot partner plan, ₹2,500–₹7,400 demo BOM estimate (not a quote), and next validation sprint.

## Offline Reproduction
```bash
cd cv-engine
python -m unittest discover -s tests -v
python run_demo.py
```
