# Collision Prediction Validation — SURAKASHA-VRU

## Mathematical Basis (`cv-engine/cv_engine/ttc_pet.py`)
1. **2D Time-to-Collision (TTC):** Exact first-contact solution of `|r + v*t|^2 = R^2` where `R = r_a + r_b + margin_m` (`0.5m`). Suppressed (`None`) on uncalibrated pixels, non-finite inputs, closing speed `< 0.3 m/s`, past CPA, CPA beyond `6.0s`, or clearing trajectories.
2. **Post-Encroachment Time (PET):** Observed strictly from `ConflictZone` polygon exit/entry timestamps (`t_enter_2 - t_exit_1`). Never fabricated as future predicted PET.
3. **Minimum Separation:** Closest projected Euclidean separation along constant-velocity paths; never used alone to trigger alerts.
4. **Heuristic Risk Score Disclaimer:** The 0–100 index is **NOT** a calibrated probability of collision.

## Ground-Truth vs Predicted Validation
- **Conflict-Event Evaluator (`cv-engine/evaluation/conflict_evaluator.py`):** 1:1 greedy matching with cooldown deduplication; computes `TP`, `FP`, `FN`, `Precision`, `Recall`, `F1`, `missed_incident_rate`, `false_alerts_per_hour`, and `avg_detection_lead_time_s`.
- **Latest Simulation GT Execution (`accept_20261225T043156Z`):** `TP=9, FP=3, FN=0, Precision=0.75, Recall=1.0, F1=0.8571` (honest FPs on `S02`/`S13`/`S17`).
- **Latest 25-Scenario 3D Pack (`sandbox_3d_pack.json`):** `21/25` exact expected-state matches (`425.89 ms` total compute across all 25 scenarios).
- **Real-World Conflict GT:** `NOT EVALUABLE — Ground-truth annotations required.` (use `/dashboard/annotate` to label independent real-world windows).
- **Homography Calibration:** Real field cameras remain `UNCALIBRATED_IMAGE_SPACE` until 4 real-world meter reference points are measured on site.
