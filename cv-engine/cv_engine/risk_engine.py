"""Central explainable Risk Assessment Engine for SURAKSHA-VRU.

Produces interpretable heuristic risk assessments (NOT calibrated collision
probabilities) with explicit uncertainty, limitations, recommended actions,
and alert cooldown deduplication.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Literal, Optional, Tuple

from .calibration import CalibrationStatus
from .config import PipelineConfig
from .trajectory import KinematicState
from .ttc_pet import ConflictZoneEvent, compute_pet, compute_ttc_2d

RiskLevel = Literal["LOW", "MEDIUM", "HIGH", "UNKNOWN"]


@dataclass(frozen=True)
class RiskAssessment:
    """Structured, explainable conflict risk event ready for Supabase storage."""

    event_type: str
    involved_track_ids: List[str]
    object_classes: List[str]
    risk_level: RiskLevel
    risk_score: Optional[float]  # 0-100 heuristic index (NOT a crash probability)
    ttc_seconds: Optional[float]
    pet_seconds: Optional[float]
    confidence: float
    calibration_status: CalibrationStatus
    processing_mode: str
    recommended_action: str
    explanation: Dict[str, Any]
    suppressed_by_cooldown: bool = False

    def to_ingest_payload(
        self,
        source_id: Optional[str] = None,
        camera_id: Optional[str] = None,
        event_timestamp: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "source_id": source_id,
            "camera_id": camera_id,
            "event_type": self.event_type,
            "involved_track_ids": self.involved_track_ids,
            "object_classes": self.object_classes,
            "risk_level": self.risk_level,
            "risk_score": self.risk_score,
            "ttc_seconds": self.ttc_seconds,
            "pet_seconds": self.pet_seconds,
            "confidence": self.confidence,
            "calibration_status": self.calibration_status,
            "processing_mode": self.processing_mode,
            "explanation": self.explanation,
            "recommended_action": self.recommended_action,
        }
        if event_timestamp:
            payload["event_timestamp"] = event_timestamp
        if idempotency_key:
            payload["idempotency_key"] = idempotency_key
        return payload


class RiskEngine:
    """Evaluates pairs of tracked road users and applies alert cooldown logic."""

    def __init__(self, config: Optional[PipelineConfig] = None) -> None:
        self.config = config or PipelineConfig()
        self._last_alert_time: Dict[Tuple[str, str], float] = {}

    def _prune_cooldowns(self, now_s: float) -> None:
        """Prevent unbounded growth of cooldown history during long-running streams."""
        cooldown = self.config.thresholds.alert_cooldown_s
        if len(self._last_alert_time) > 512:
            expired = [k for k, ts in self._last_alert_time.items() if (now_s - ts) >= cooldown]
            for k in expired:
                self._last_alert_time.pop(k, None)

    def assess_pair(
        self,
        state_a: KinematicState,
        state_b: KinematicState,
        now_s: float,
        zone_event_a: Optional[ConflictZoneEvent] = None,
        zone_event_b: Optional[ConflictZoneEvent] = None,
    ) -> Optional[RiskAssessment]:
        pair_cat = (state_a.category, state_b.category)
        pair_cat_rev = (state_b.category, state_a.category)
        if (
            pair_cat not in self.config.active_pair_categories
            and pair_cat_rev not in self.config.active_pair_categories
        ):
            return None

        th = self.config.thresholds
        pair_conf = round(min(state_a.confidence, state_b.confidence), 4)
        classes = [state_a.canonical_class, state_b.canonical_class]
        track_ids = [state_a.track_id, state_b.track_id]
        event_type = f"{state_a.canonical_class}_{state_b.canonical_class}_interaction"

        cal_status: CalibrationStatus = (
            "UNCALIBRATED_IMAGE_SPACE"
            if (
                state_a.calibration_status == "UNCALIBRATED_IMAGE_SPACE"
                or state_b.calibration_status == "UNCALIBRATED_IMAGE_SPACE"
            )
            else (
                "PARTIAL"
                if (
                    state_a.calibration_status == "PARTIAL"
                    or state_b.calibration_status == "PARTIAL"
                )
                else "CALIBRATED"
            )
        )

        evidence: List[str] = []
        limitations: List[str] = [
            "Heuristic surrogate safety score; NOT a calibrated collision probability.",
            "Assumes short-term constant velocity; sudden turns or braking invalidate extrapolation.",
        ]

        if pair_conf < th.min_detection_confidence:
            limitations.append(
                f"Low tracking/detection confidence ({pair_conf:.2f} < {th.min_detection_confidence:.2f}); degraded state."
            )
            return RiskAssessment(
                event_type=event_type,
                involved_track_ids=track_ids,
                object_classes=classes,
                risk_level="UNKNOWN",
                risk_score=None,
                ttc_seconds=None,
                pet_seconds=None,
                confidence=pair_conf,
                calibration_status=cal_status,
                processing_mode=self.config.processing_mode,
                recommended_action="Suppress automated warning; display DEGRADED status for operator review.",
                explanation={
                    "threshold_version": th.version,
                    "summary": "Insufficient detection/tracking confidence to estimate conflict risk.",
                    "evidence": evidence,
                    "limitations": limitations,
                    "system_state": "DEGRADED",
                },
            )

        ttc = compute_ttc_2d(
            state_a,
            state_b,
            horizon_s=th.prediction_horizon_s,
            distance_margin_m=th.conflict_distance_margin_m,
            min_closing_speed_mps=th.min_closing_speed_mps,
        )
        pet = compute_pet(zone_event_a, zone_event_b)

        if cal_status == "UNCALIBRATED_IMAGE_SPACE":
            limitations.append(ttc.reason)
            return RiskAssessment(
                event_type=event_type,
                involved_track_ids=track_ids,
                object_classes=classes,
                risk_level="UNKNOWN",
                risk_score=None,
                ttc_seconds=None,
                pet_seconds=pet.pet_s,
                confidence=pair_conf,
                calibration_status=cal_status,
                processing_mode=self.config.processing_mode,
                recommended_action="Calibrate camera road plane before enabling automated TTC warnings.",
                explanation={
                    "threshold_version": th.version,
                    "summary": "Camera view is uncalibrated; real-world TTC cannot be calculated safely.",
                    "evidence": [pet.reason] if pet.pet_s is not None else [],
                    "limitations": limitations,
                    "system_state": "DEGRADED",
                },
            )

        if cal_status == "PARTIAL":
            limitations.append("Road-plane calibration confidence is PARTIAL; verify reprojection error.")

        evidence.append(ttc.reason)
        if pet.pet_s is not None:
            evidence.append(pet.reason)

        # Evaluate interpretable risk level
        risk_level: RiskLevel = "LOW"
        score = 10.0

        if ttc.ttc_s is not None:
            if ttc.ttc_s <= th.ttc_high_s:
                risk_level = "HIGH"
                score = min(100.0, 75.0 + (1.0 - ttc.ttc_s / max(th.ttc_high_s, 0.1)) * 25.0)
            elif ttc.ttc_s <= th.ttc_medium_s:
                risk_level = "MEDIUM"
                span = max(th.ttc_medium_s - th.ttc_high_s, 0.1)
                score = 40.0 + (1.0 - (ttc.ttc_s - th.ttc_high_s) / span) * 34.0
            else:
                risk_level = "LOW"
                score = 25.0
        elif ttc.paths_converge:
            risk_level = "LOW"
            score = 20.0

        if pet.pet_s is not None:
            if pet.pet_s <= th.pet_high_s:
                risk_level = "HIGH"
                score = max(score, 80.0)
            elif pet.pet_s <= th.pet_medium_s and risk_level == "LOW":
                risk_level = "MEDIUM"
                score = max(score, 50.0)

        # Penalize high speed variance (noisy tracking)
        if state_a.speed_variance > 4.0 or state_b.speed_variance > 4.0:
            limitations.append("High velocity variance detected; trajectory estimate has elevated uncertainty.")
            score = max(0.0, score - 8.0)

        # Alert cooldown deduplication for HIGH risk events
        self._prune_cooldowns(now_s)
        suppressed = False
        pair_key = tuple(sorted((state_a.track_id, state_b.track_id)))
        if risk_level == "HIGH":
            last_t = self._last_alert_time.get(pair_key)
            if last_t is not None and (now_s - last_t) < th.alert_cooldown_s:
                suppressed = True
            else:
                self._last_alert_time[pair_key] = now_s

        if risk_level == "HIGH":
            action = (
                "Alert suppressed by cooldown (recent warning already issued)."
                if suppressed
                else "Issue preventive warning and log anonymised conflict event."
            )
            summary = f"High-risk converging interaction detected between {classes[0]} and {classes[1]}."
        elif risk_level == "MEDIUM":
            action = "Show caution indicator and record event for safety review."
            summary = f"Developing conflict observed between {classes[0]} and {classes[1]}."
        else:
            action = "Continue tracking; no warning required."
            summary = f"No imminent conflict rule triggered for {classes[0]} and {classes[1]}."

        return RiskAssessment(
            event_type=event_type,
            involved_track_ids=track_ids,
            object_classes=classes,
            risk_level=risk_level,
            risk_score=round(score, 1),
            ttc_seconds=ttc.ttc_s,
            pet_seconds=pet.pet_s,
            confidence=pair_conf,
            calibration_status=cal_status,
            processing_mode=self.config.processing_mode,
            recommended_action=action,
            explanation={
                "threshold_version": th.version,
                "summary": summary,
                "evidence": evidence,
                "limitations": limitations,
                "ttc_details": {
                    "current_distance_m": ttc.current_distance_m,
                    "min_projected_distance_m": ttc.min_projected_distance_m,
                    "closing_speed_mps": ttc.closing_speed_mps,
                    "paths_converge": ttc.paths_converge,
                },
                "system_state": "ACTIVE",
                "suppressed_by_cooldown": suppressed,
            },
            suppressed_by_cooldown=suppressed,
        )
