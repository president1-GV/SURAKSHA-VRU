"""Central RoadSafetyOrchestrator combining quality, tracking, trajectory prediction,
conflict-zone analysis, TTC/PET, hybrid 0-100 risk index, and explainable outputs.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional, Sequence, Tuple

from .config import PipelineConfig
from .conflict_zone import ConflictZone
from .risk_engine import RiskAssessment, RiskEngine
from .trajectory import KinematicState, ObjectTrack, TrackObservation
from .ttc_pet import ConflictZoneEvent
from .video_quality import VideoQualityReport

OrchestratorRiskLevel = Literal["LOW", "CAUTION", "HIGH", "CRITICAL", "INSUFFICIENT_DATA"]


def map_score_to_level(score: Optional[float], system_state: str = "ACTIVE") -> OrchestratorRiskLevel:
    if system_state == "DEGRADED" or score is None:
        return "INSUFFICIENT_DATA"
    if score >= 75.0:
        return "CRITICAL"
    if score >= 50.0:
        return "HIGH"
    if score >= 25.0:
        return "CAUTION"
    return "LOW"


def predict_future_positions(
    state: KinematicState,
    horizons_s: Sequence[float] = (0.5, 1.0, 2.0, 3.0),
) -> List[Dict[str, Any]]:
    """Constant-velocity trajectory forecast with growing linear uncertainty radius."""
    base_uncertainty = 0.2 + min(2.0, state.speed_variance * 0.25)
    out: List[Dict[str, Any]] = []
    for h in horizons_s:
        out.append(
            {
                "horizon_s": h,
                "x": round(state.position[0] + state.velocity[0] * h, 3),
                "y": round(state.position[1] + state.velocity[1] * h, 3),
                "units": state.units,
                "uncertainty_radius": round(base_uncertainty + 0.35 * h, 3),
            }
        )
    return out


@dataclass
class OrchestratorSessionResult:
    session_id: str
    processing_mode: str
    timestamp: str
    quality_report: Optional[Dict[str, Any]]
    evaluated_tracks: List[Dict[str, Any]] = field(default_factory=list)
    assessments: List[Dict[str, Any]] = field(default_factory=list)
    highest_risk_level: OrchestratorRiskLevel = "LOW"
    stages_completed: List[str] = field(default_factory=list)
    limitations: List[str] = field(default_factory=list)


class RoadSafetyOrchestrator:
    """High-level automated orchestrator for a single monitoring/analysis session."""

    def __init__(
        self,
        config: Optional[PipelineConfig] = None,
        conflict_zones: Optional[Sequence[ConflictZone]] = None,
    ) -> None:
        self.config = config or PipelineConfig()
        self.risk_engine = RiskEngine(self.config)
        self.conflict_zones = list(conflict_zones or [])

    def run_session(
        self,
        tracks: Sequence[ObjectTrack],
        now_s: float,
        quality_report: Optional[VideoQualityReport] = None,
        zone_events: Optional[Dict[str, ConflictZoneEvent]] = None,
        session_id: Optional[str] = None,
    ) -> OrchestratorSessionResult:
        sid = session_id or f"sess_{uuid.uuid4().hex[:12]}"
        stages = ["validateInput", "initializeSession"]
        limitations = [
            "Heuristic operational risk index (0-100); NOT a calibrated collision probability.",
            "Constant-velocity short-term projection does not anticipate sudden braking or turns.",
        ]

        quality_dict = None
        if quality_report is not None:
            stages.append("assessVideoQuality")
            quality_dict = {
                "quality_score": quality_report.quality_score,
                "quality_level": quality_report.quality_level,
                "quality_issues": quality_report.quality_issues,
                "visibility_status": quality_report.visibility_status,
                "recommended_action": quality_report.recommended_action,
            }
            if quality_report.quality_level in ("POOR", "UNUSABLE"):
                limitations.append(
                    f"Video quality is {quality_report.quality_level}: {quality_report.recommended_action}"
                )

        states: List[KinematicState] = []
        track_summaries: List[Dict[str, Any]] = []
        stages.extend(["trackRoadUsers", "estimateMotion", "predictTrajectories"])

        for tr in tracks:
            st = tr.estimate_state(
                now_s=now_s,
                min_observations=self.config.thresholds.min_track_observations,
                max_age_s=self.config.thresholds.max_track_age_s,
            )
            if st is None:
                continue
            states.append(st)
            track_summaries.append(
                {
                    "track_id": st.track_id,
                    "object_class": st.canonical_class,
                    "category": st.category,
                    "position": {"x": round(st.position[0], 3), "y": round(st.position[1], 3), "units": st.units},
                    "velocity": {"vx": round(st.velocity[0], 3), "vy": round(st.velocity[1], 3)},
                    "speed": round(st.speed, 3),
                    "confidence": st.confidence,
                    "calibration_status": st.calibration_status,
                    "predicted_trajectory": predict_future_positions(st),
                    "model_type": "constant_velocity_linear",
                }
            )

        stages.extend(["identifyConflictPairs", "estimateTimeToCollision", "calculateRisk", "generateExplanations"])
        rank = {"INSUFFICIENT_DATA": 0, "LOW": 1, "CAUTION": 2, "HIGH": 3, "CRITICAL": 4}
        highest: OrchestratorRiskLevel = "INSUFFICIENT_DATA"
        has_valid_assessment = False
        assessments: List[Dict[str, Any]] = []
        ze = zone_events or {}

        for i in range(len(states)):
            for j in range(i + 1, len(states)):
                res: Optional[RiskAssessment] = self.risk_engine.assess_pair(
                    states[i],
                    states[j],
                    now_s=now_s,
                    zone_event_a=ze.get(states[i].track_id),
                    zone_event_b=ze.get(states[j].track_id),
                )
                if res is None:
                    continue

                sys_state = str(res.explanation.get("system_state", "ACTIVE"))
                if quality_report is not None and quality_report.quality_level == "UNUSABLE":
                    sys_state = "DEGRADED"
                orch_level = map_score_to_level(res.risk_score, sys_state)

                if orch_level != "INSUFFICIENT_DATA":
                    has_valid_assessment = True
                    if rank[orch_level] > rank[highest]:
                        highest = orch_level

                payload = res.to_ingest_payload()
                payload["orchestrator_risk_level"] = orch_level
                payload["system_state"] = sys_state
                payload["session_id"] = sid
                assessments.append(payload)

        if not has_valid_assessment:
            highest = "INSUFFICIENT_DATA"
        if quality_report is not None and quality_report.quality_level == "UNUSABLE":
            highest = "INSUFFICIENT_DATA"

        return OrchestratorSessionResult(
            session_id=sid,
            processing_mode=self.config.processing_mode,
            timestamp=datetime.now(timezone.utc).isoformat(),
            quality_report=quality_dict,
            evaluated_tracks=track_summaries,
            assessments=assessments,
            highest_risk_level=highest,
            stages_completed=stages,
            limitations=limitations,
        )
