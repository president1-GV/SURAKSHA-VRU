# IMPLEMENTATION_ROADMAP.md — SURAKSHA-VRU

## Phase Priorities

### P0 — Critical Security & Trust (Immediate)
1. **Owner:** Revoke classic Supabase PAT (`sbp_...`) at `https://supabase.com/dashboard/account/tokens`.
2. **Owner:** Confirm `CV_API_KEY` parity between Railway and Vercel via authenticated `POST /api/cv/analyze` (`200`).
3. **Engineering:** Add automated cross-user / cross-org RLS isolation tests against a staging Supabase branch.
4. **Owner:** Review & approve merging `feat/enterprise-ui-competitive-audit` before any production Vercel deployment.

### P1 — Competitive Readiness (1–4 Weeks)
1. **Real-world Indian conflict ground truth:** Annotate ≥100 conflict & safe interactions on authorized Indian video clips via `/dashboard/annotate`; run `conflict_evaluator.py` for honest real-world TP/FP/FN.
2. **Field homography calibration:** Measure 4 non-collinear ground-plane points (metres) at a pilot site; populate `configs/camera_calibration_local.json` and log reprojection error ≤ 0.5m.
3. **Directional lane-crossing counters:** Extend `cv-engine/worker.py` to count `NB/SB/EB/WB` crossings per class and feed `IntersectionMovementDiagram`.
4. **GPU worker hosting:** Provision a persistent GPU worker (or Jetson Orin Nano / local RTX 3050 tunnel) running `suraksha_vru_yolov8n_50ep_gpu` + ByteTrack/BoT-SORT for asynchronous uploaded-video processing + clip extraction.

### P2 — Differentiation & Validation (1–3 Months)
1. **Countermeasure A/B simulation runner:** Run multi-seed SUMO/3D twin batches comparing baseline vs speed breakers, refuge islands, flashing beacons, and signal timing changes (report TTC/PET distributions + assumptions).
2. **Hardware-in-the-loop ESP32 beacon:** Connect real ESP32 (`COM*` port), flash `hardware/esp32_alert_beacon/esp32_alert_beacon.ino`, verify real `ACKNOWLEDGED` & `COOLDOWN_SUPPRESSED` receipts.
3. **Low-bandwidth edge mode & offline store-and-forward:** Upload only JSON event metadata + anonymized 5–10s evidence clips instead of continuous 1080p video.
4. **Night/Rain/Occlusion stratified evaluation:** Collect legally authorized Indian night & monsoon clips; publish stratified detection/tracking/conflict metrics.

### P3 — Future Research (3+ Months)
1. Uncertainty-aware learned trajectory prediction (benchmark ADE/FDE vs constant-velocity baseline).
2. Multi-camera corridor tracking & calibrated real-to-sim trajectory replay.
3. Independent municipal pilot & DPDP Act 2023 compliance assessment.

## Estimated Monthly Operating Cost (Prototype → Small Pilot)

| Component | Prototype / Current | Small Pilot (1–5 Sites) |
| --- | --- | --- |
| Vercel (Next.js frontend) | Free / Hobby ($0) | Pro (~$20/mo) |
| Supabase (Postgres + Auth + Storage) | Free tier ($0) | Pro (~$25/mo) |
| Railway (`cv-engine` CPU FastAPI) | Usage-based (~$5/mo) | ~$10–$20/mo |
| Edge GPU inference node (optional) | Existing RTX 3050 laptop ($0) | 1× Jetson Orin Nano / site (~$250–$500 one-time) |

*(Estimates only — verify current provider pricing before budgeting.)*

## Rollback Plan

- Branch `feat/enterprise-ui-competitive-audit` is isolated from `main` (`f0179d0`) and has **not** been deployed to production.
- To revert any UI change after merge: `git revert <merge_commit_sha>` and redeploy previous Vercel rollback candidate (`dpl_AqWLSpa27TnYkPYytcSoYzyKMD3U` or latest verified `main` deploy).
- Database schema: **zero destructive migrations** were added on this branch.
