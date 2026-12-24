# Known Limitations — SURAKSHA-VRU

1. **No live YOLO weights bundled:** `cv-engine/` implements the full calibration, trajectory, conflict-zone, TTC/PET, risk-scoring, and Supabase ingestion layers; running live video detection requires installing `opencv-python-headless`, `numpy`, `ultralytics`, and licensed weights (e.g., review ITD v1.2 CC BY-NC 4.0 terms).
2. **No labelled Indian near-miss ground-truth dataset:** Public object-detection datasets (ITD, IDD) do not directly provide TTC/PET near-miss ground truth.
3. **Constant-velocity extrapolation:** Short-term linear projection degrades when pedestrians or two-wheelers abruptly swerve, brake, or accelerate.
4. **Night, rain, glare & occlusion:** Must be evaluated separately in controlled tests; the engine suppresses unsafe warnings (`UNKNOWN / DEGRADED`) when confidence falls below threshold.
5. **No physical warning hardware connected:** Alert lifecycle states stay truthful (`PENDING` / `UNACKNOWLEDGED`) until a real device confirms delivery.
6. **Edge Functions not yet deployed remotely:** Awaiting user confirmation to run `supabase functions deploy --yes`.
7. **No live frontend hosting URL yet:** `suraksha-app/` builds cleanly locally; deploy to Vercel/Node 22+ host and verify HTTPS + Supabase redirect URLs.
8. **Prototype cannot claim fatality reduction:** Impact claims require a longer, permissioned before/after field study with documented exposure counts.
9. **Pre-existing Supabase platform function warning:** `public.rls_auto_enable()` flagged as `WARN` by `supabase db advisors --remote`.
