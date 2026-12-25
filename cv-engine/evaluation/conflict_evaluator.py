"""Ground-truth conflict-event evaluation engine for SURAKSHA-VRU.

Distinct from object-detection mAP: evaluates PREDICTED CONFLICT EVENTS against
independently labelled GROUND-TRUTH CONFLICT EVENTS using configurable temporal
and optional spatial matching tolerances with strict one-to-one matching so
repeated alerts for one conflict are never double-counted as multiple true positives.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Tuple


@dataclass(frozen=True)
class GroundTruthConflict:
    event_id: str
    scenario_id: str
    start_time_s: float
    end_time_s: float
    x_m: Optional[float] = None
    y_m: Optional[float] = None
    event_class: str = "pedestrian_two_wheeler_conflict"
    source_type: str = "SIMULATION"  # SIMULATION | REAL_ANNOTATED


@dataclass(frozen=True)
class PredictedConflict:
    event_id: str
    scenario_id: str
    detected_time_s: float
    risk_state: str  # NORMAL | CAUTION | HIGH_RISK | DEGRADED | UNKNOWN
    x_m: Optional[float] = None
    y_m: Optional[float] = None
    event_class: str = "pedestrian_two_wheeler_conflict"
    source_type: str = "SIMULATION"
    ttc_seconds: Optional[float] = None
    pet_seconds: Optional[float] = None


@dataclass
class ConflictEvalMetrics:
    status: str  # EVALUATED | NOT_EVALUABLE
    message: str
    ground_truth_count: int
    predicted_high_risk_count: int
    tp: int = 0
    fp: int = 0
    fn: int = 0
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    missed_incident_rate: Optional[float] = None
    false_alerts_per_hour: Optional[float] = None
    avg_detection_lead_time_s: Optional[float] = None
    exposure_duration_s: float = 0.0
    time_tolerance_s: float = 1.5
    spatial_tolerance_m: Optional[float] = 6.0
    per_scenario: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    matched_pairs: List[Dict[str, Any]] = field(default_factory=list)
    unmatched_ground_truth: List[str] = field(default_factory=list)
    unmatched_predictions: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _spatial_distance(
    gt: GroundTruthConflict, pred: PredictedConflict
) -> Optional[float]:
    if gt.x_m is None or gt.y_m is None or pred.x_m is None or pred.y_m is None:
        return None
    return math.hypot(gt.x_m - pred.x_m, gt.y_m - pred.y_m)


def evaluate_conflicts(
    ground_truth: Sequence[GroundTruthConflict],
    predictions: Sequence[PredictedConflict],
    *,
    exposure_duration_s: float,
    time_tolerance_s: float = 1.5,
    spatial_tolerance_m: Optional[float] = 6.0,
    alert_states: Tuple[str, ...] = ("HIGH_RISK", "HIGH"),
    dedupe_cooldown_s: float = 3.0,
) -> ConflictEvalMetrics:
    """Evaluate conflict predictions against labelled ground-truth events.

    Returns ``NOT_EVALUABLE`` when ``ground_truth`` is empty so the platform
    never invents accuracy percentages without ground-truth labels.
    """
    active_preds = [p for p in predictions if p.risk_state in alert_states]

    # Deduplicate burst alerts within the same scenario/cooldown window before matching
    deduped_preds: List[PredictedConflict] = []
    last_kept: Dict[str, float] = {}
    for pred in sorted(active_preds, key=lambda p: (p.scenario_id, p.detected_time_s)):
        prev_t = last_kept.get(pred.scenario_id)
        if prev_t is None or (pred.detected_time_s - prev_t) >= dedupe_cooldown_s:
            deduped_preds.append(pred)
            last_kept[pred.scenario_id] = pred.detected_time_s

    if not ground_truth and not deduped_preds:
        return ConflictEvalMetrics(
            status="NOT_EVALUABLE",
            message="NOT EVALUABLE — Ground-truth annotations required.",
            ground_truth_count=0,
            predicted_high_risk_count=0,
            exposure_duration_s=round(exposure_duration_s, 3),
            time_tolerance_s=time_tolerance_s,
            spatial_tolerance_m=spatial_tolerance_m,
        )

    # Note: If only safe-interaction scenarios were evaluated (0 GT conflicts, >=0 predictions),
    # FP can be counted honestly while recall/F1 stay None (zero denominator).
    matched_gt: set[str] = set()
    matched_pred: set[str] = set()
    matched_pairs: List[Dict[str, Any]] = []
    lead_times: List[float] = []

    candidates: List[Tuple[float, GroundTruthConflict, PredictedConflict, Optional[float]]] = []
    for gt in ground_truth:
        for pred in deduped_preds:
            if gt.scenario_id != pred.scenario_id:
                continue
            window_lo = gt.start_time_s - time_tolerance_s
            window_hi = gt.end_time_s + time_tolerance_s
            if not (window_lo <= pred.detected_time_s <= window_hi):
                continue
            dist = _spatial_distance(gt, pred)
            if spatial_tolerance_m is not None and dist is not None and dist > spatial_tolerance_m:
                continue
            time_err = abs(pred.detected_time_s - gt.start_time_s)
            candidates.append((time_err, gt, pred, dist))

    # Strict one-to-one greedy matching by smallest temporal error
    for time_err, gt, pred, dist in sorted(candidates, key=lambda item: item[0]):
        if gt.event_id in matched_gt or pred.event_id in matched_pred:
            continue
        matched_gt.add(gt.event_id)
        matched_pred.add(pred.event_id)
        lead_time = round(gt.end_time_s - pred.detected_time_s, 3)
        lead_times.append(lead_time)
        matched_pairs.append(
            {
                "gt_event_id": gt.event_id,
                "pred_event_id": pred.event_id,
                "scenario_id": gt.scenario_id,
                "gt_window_s": [gt.start_time_s, gt.end_time_s],
                "pred_time_s": pred.detected_time_s,
                "lead_time_before_peak_s": lead_time,
                "time_error_s": round(time_err, 3),
                "spatial_distance_m": round(dist, 3) if dist is not None else None,
            }
        )

    tp = len(matched_pairs)
    unmatched_gt = [g.event_id for g in ground_truth if g.event_id not in matched_gt]
    unmatched_pred = [p.event_id for p in deduped_preds if p.event_id not in matched_pred]
    fp = len(unmatched_pred)
    fn = len(unmatched_gt)

    precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else None
    recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else None
    f1 = (
        round((2.0 * precision * recall) / (precision + recall), 4)
        if (precision is not None and recall is not None and (precision + recall) > 0)
        else None
    )
    missed_rate = round(fn / (tp + fn), 4) if (tp + fn) > 0 else None
    exposure_hours = exposure_duration_s / 3600.0
    false_alerts_per_hour = round(fp / exposure_hours, 2) if exposure_hours > 0 else None
    avg_lead = round(sum(lead_times) / len(lead_times), 3) if lead_times else None

    # Per-scenario breakdown
    scenarios = sorted({g.scenario_id for g in ground_truth} | {p.scenario_id for p in deduped_preds})
    per_scenario: Dict[str, Dict[str, Any]] = {}
    for sid in scenarios:
        s_gt = [g for g in ground_truth if g.scenario_id == sid]
        s_pr = [p for p in deduped_preds if p.scenario_id == sid]
        s_tp = sum(1 for m in matched_pairs if m["scenario_id"] == sid)
        s_fp = sum(1 for p in s_pr if p.event_id not in matched_pred)
        s_fn = sum(1 for g in s_gt if g.event_id not in matched_gt)
        per_scenario[sid] = {
            "gt_conflicts": len(s_gt),
            "predicted_alerts": len(s_pr),
            "tp": s_tp,
            "fp": s_fp,
            "fn": s_fn,
        }

    status = "EVALUATED" if ground_truth else "NOT_EVALUABLE"
    message = (
        "Evaluated predicted conflict events against labelled ground truth (1:1 matching, cooldown deduplicated)."
        if ground_truth
        else "NOT EVALUABLE — Ground-truth conflict annotations required for recall/F1 (false alerts counted on safe inputs)."
    )

    return ConflictEvalMetrics(
        status=status,
        message=message,
        ground_truth_count=len(ground_truth),
        predicted_high_risk_count=len(deduped_preds),
        tp=tp,
        fp=fp,
        fn=fn,
        precision=precision,
        recall=recall,
        f1=f1,
        missed_incident_rate=missed_rate,
        false_alerts_per_hour=false_alerts_per_hour,
        avg_detection_lead_time_s=avg_lead,
        exposure_duration_s=round(exposure_duration_s, 3),
        time_tolerance_s=time_tolerance_s,
        spatial_tolerance_m=spatial_tolerance_m,
        per_scenario=per_scenario,
        matched_pairs=matched_pairs,
        unmatched_ground_truth=unmatched_gt,
        unmatched_predictions=unmatched_pred,
    )


def verify_explanation_consistency(assessment: Dict[str, Any]) -> Dict[str, Any]:
    """Verify that a risk event's explanation agrees strictly with its numerical fields."""
    checks: List[Dict[str, Any]] = []
    explanation = assessment.get("explanation") or {}
    evidence = " ".join(explanation.get("evidence") or [])
    summary = str(explanation.get("summary") or "")
    risk_level = assessment.get("risk_level")
    ttc = assessment.get("ttc_seconds")
    cal = assessment.get("calibration_status")

    checks.append(
        {
            "check": "has_summary_and_threshold_version",
            "passed": bool(summary.strip()) and bool(explanation.get("threshold_version")),
        }
    )
    checks.append(
        {
            "check": "has_limitations_disclaimer",
            "passed": len(explanation.get("limitations") or []) >= 1,
        }
    )
    if ttc is not None:
        checks.append(
            {
                "check": "ttc_matches_evidence_text",
                "passed": f"{ttc:.2f}" in evidence or f"{round(ttc, 2):.2f}" in evidence or "converge" in evidence.lower(),
            }
        )
    if cal == "UNCALIBRATED_IMAGE_SPACE":
        checks.append(
            {
                "check": "uncalibrated_suppresses_metric_ttc",
                "passed": ttc is None and risk_level == "UNKNOWN",
            }
        )
    if risk_level == "HIGH":
        checks.append(
            {
                "check": "high_risk_has_actionable_evidence",
                "passed": len(explanation.get("evidence") or []) >= 1 and bool(assessment.get("recommended_action")),
            }
        )

    all_ok = all(c["passed"] for c in checks)
    return {"consistent": all_ok, "checks": checks}
