# Risk Engine & Mathematical Specification — SURAKASHA-VRU

## Risk States
`NORMAL` · `CAUTION` · `HIGH_RISK` · `DEGRADED` · `UNKNOWN`

## Metrics Computed (`cv-engine/cv_engine/ttc_pet.py`, `risk_engine.py`)
1. **2D Time-to-Collision (TTC):**
   - Solves exact first-contact time of constant-velocity trajectories against combined collision envelope `r_a + r_b + margin_m` (`0.5m`).
   - Suppressed (`ttc_s = None`) when: non-finite values exist, camera is `UNCALIBRATED_IMAGE_SPACE`, closing speed < `0.3 m/s`, closest point of approach is in the past or beyond `6.0s` horizon, or projected separation clears the envelope.
2. **Post-Encroachment Time (PET):**
   - Computed **only** from observed `ConflictZone` polygon exit and entry timestamps (`t_enter_second - t_exit_first`). Simultaneous occupancy gives `0.0s`; missing/invalid timestamps return `None`.
3. **Explainable Output:**
   - Every assessment emits `threshold_version`, human-readable `summary`, numerical `evidence` bullets, `limitations` (explicitly noting heuristic score ≠ calibrated crash probability), `system_state` (`ACTIVE`/`DEGRADED`), and `recommended_action`.
   - Verified automatically by `verify_explanation_consistency()` in `cv-engine/evaluation/conflict_evaluator.py`.
4. **Degraded-State Safety:**
   - Confidence < `0.45`, camera failure, or uncalibrated image space forces `UNKNOWN` / `DEGRADED` and suppresses automated warnings.
5. **Deduplication & Bounded Memory:**
   - Per-pair cooldown (`alert_cooldown_s = 5.0s` default; `4.0s` in Digital Twin), expired cooldown pruning, capped `ConflictZone.completed_events` (`max_completed_events = 500`), and `prune_stale_entries()`.

## Ground-Truth Conflict Evaluator (`cv-engine/evaluation/conflict_evaluator.py`)
- Strict 1:1 greedy temporal/spatial matching (prevents double-counting burst alerts as multiple TPs).
- Computes `TP`, `FP`, `FN`, `Precision`, `Recall`, `F1`, `missed_incident_rate`, `false_alerts_per_hour`, and `avg_detection_lead_time_s`.
- Returns `status: "NOT_EVALUABLE"` (`"NOT EVALUABLE — Ground-truth annotations required."`) when ground truth is empty.
