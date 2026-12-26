"""Temporal pedestrian crossing-intention estimator for Indian road environments.

Outputs probabilistic-style *heuristic* behavioural estimates from multi-frame
calibrated trajectory cues. Never claims to know a pedestrian's actual mind or
internal intent, and explicitly marks uncalibrated / low-confidence / occluded
observations as ``UNCERTAIN``.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Literal, Optional, Tuple

from .calibration import CalibrationStatus
from .trajectory import KinematicState, ObjectTrack

PedestrianState = Literal[
    "WALKING_ALONGSIDE",
    "WAITING_NEAR_CURB",
    "PREPARING_TO_CROSS",
    "ENTERING_ROADWAY",
    "CROSSING_ROADWAY",
    "EXITING_ROADWAY",
    "UNCERTAIN",
]


@dataclass(frozen=True)
class PedestrianIntentionResult:
    track_id: str
    state: PedestrianState
    heuristic_score: Optional[float]  # 0..1 NOT a calibrated probability
    score_type: str
    uncertainty: Literal["LOW", "MEDIUM", "HIGH"]
    calibration_status: CalibrationStatus
    distance_to_curb_m: Optional[float]
    toward_road_speed_mps: Optional[float]
    informal_crossing: bool
    estimated_entry_lead_time_s: Optional[float]
    evidence: List[str] = field(default_factory=list)
    disclaimer: str = (
        "Behavioural trajectory estimate from observed motion cues only; "
        "does NOT read human intent and is NOT a calibrated probability."
    )

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def estimate_pedestrian_intention(
    ped_track: ObjectTrack,
    ped_state: Optional[KinematicState],
    *,
    road_half_width_m: float = 4.2,
    curb_buffer_m: float = 2.0,
    zebra_x_range: Optional[Tuple[float, float]] = None,
    min_confidence: float = 0.45,
    min_observations: int = 3,
    occluded: bool = False,
) -> PedestrianIntentionResult:
    """Estimate pedestrian crossing behavioural state in road coordinates.

    Convention: roadway lies within ``|y| <= road_half_width_m``; positive ``y``
    speed when ``y < 0`` moves toward the road centerline (and vice versa).
    """
    if (
        ped_state is None
        or occluded
        or ped_state.calibration_status != "CALIBRATED"
        or ped_state.units != "meters"
        or ped_state.confidence < min_confidence
        or len(ped_track.observations) < min_observations
        or not math.isfinite(ped_state.position[1])
        or not math.isfinite(ped_state.velocity[1])
    ):
        reasons: List[str] = []
        if occluded:
            reasons.append("Pedestrian is occluded.")
        if ped_state is None:
            reasons.append("Insufficient or stale track history.")
        else:
            if ped_state.calibration_status != "CALIBRATED" or ped_state.units != "meters":
                reasons.append("Camera is uncalibrated (image-space only).")
            if ped_state.confidence < min_confidence:
                reasons.append(f"Detection confidence {ped_state.confidence:.2f} < {min_confidence:.2f}.")
            if len(ped_track.observations) < min_observations:
                reasons.append(f"Need >= {min_observations} temporal observations.")
        return PedestrianIntentionResult(
            track_id=ped_track.track_id,
            state="UNCERTAIN",
            heuristic_score=None,
            score_type="NOT_A_CALIBRATED_PROBABILITY",
            uncertainty="HIGH",
            calibration_status=ped_state.calibration_status if ped_state else "UNCALIBRATED_IMAGE_SPACE",
            distance_to_curb_m=None,
            toward_road_speed_mps=None,
            informal_crossing=False,
            estimated_entry_lead_time_s=None,
            evidence=reasons or ["Insufficient reliable evidence."],
        )

    x, y = ped_state.position
    vx, vy = ped_state.velocity
    abs_y = abs(y)
    dist_to_curb = abs_y - road_half_width_m  # <=0 inside roadway, >0 outside curb
    # Positive toward centerline (0), negative away from centerline
    toward_center_mps = -vy if y > 0 else vy if y < 0 else abs(vy)
    on_zebra = (
        zebra_x_range is not None
        and zebra_x_range[0] <= x <= zebra_x_range[1]
    )
    informal_crossing = bool(zebra_x_range is not None and not on_zebra)

    evidence: List[str] = []
    uncertainty: Literal["LOW", "MEDIUM", "HIGH"] = (
        "LOW" if (ped_state.confidence >= 0.8 and ped_state.observation_count >= 5) else "MEDIUM"
    )

    if abs_y <= road_half_width_m:
        # Pedestrian is already inside the roadway
        if abs_y >= road_half_width_m - 1.1 and toward_center_mps < -0.25:
            state: PedestrianState = "EXITING_ROADWAY"
            score = 0.25
            evidence.append(f"Near road edge (|y|={abs_y:.2f}m) moving away from centerline ({toward_center_mps:.2f} m/s).")
        elif abs_y >= road_half_width_m - 1.2 and toward_center_mps >= 0.25:
            state = "ENTERING_ROADWAY"
            score = 0.88 if on_zebra or zebra_x_range is None else 0.92
            evidence.append(f"Just entered roadway (|y|={abs_y:.2f}m) moving inward at {toward_center_mps:.2f} m/s.")
        else:
            state = "CROSSING_ROADWAY"
            score = 0.9
            evidence.append(f"Inside roadway (|y|={abs_y:.2f}m, v_toward_center={toward_center_mps:.2f} m/s).")
        if informal_crossing:
            evidence.append("Outside marked zebra crossing bounds (informal Indian crossing).")
        return PedestrianIntentionResult(
            track_id=ped_state.track_id,
            state=state,
            heuristic_score=round(score, 2),
            score_type="NOT_A_CALIBRATED_PROBABILITY",
            uncertainty=uncertainty,
            calibration_status=ped_state.calibration_status,
            distance_to_curb_m=round(dist_to_curb, 2),
            toward_road_speed_mps=round(toward_center_mps, 2),
            informal_crossing=informal_crossing,
            estimated_entry_lead_time_s=0.0,
            evidence=evidence,
        )

    # Pedestrian is outside roadway (dist_to_curb > 0)
    if dist_to_curb <= curb_buffer_m:
        if toward_center_mps >= 0.35:
            lead = dist_to_curb / toward_center_mps
            score = min(0.85, max(0.55, 0.78 - 0.1 * dist_to_curb + (0.07 if on_zebra else 0.0)))
            evidence.append(
                f"Approaching curb ({dist_to_curb:.2f}m away) at {toward_center_mps:.2f} m/s "
                f"(est. entry in {lead:.2f}s)."
            )
            if informal_crossing:
                evidence.append("Approaching outside marked zebra crossing (informal crossing risk).")
            return PedestrianIntentionResult(
                track_id=ped_state.track_id,
                state="PREPARING_TO_CROSS",
                heuristic_score=round(score, 2),
                score_type="NOT_A_CALIBRATED_PROBABILITY",
                uncertainty=uncertainty,
                calibration_status=ped_state.calibration_status,
                distance_to_curb_m=round(dist_to_curb, 2),
                toward_road_speed_mps=round(toward_center_mps, 2),
                informal_crossing=informal_crossing,
                estimated_entry_lead_time_s=round(lead, 2),
                evidence=evidence,
            )
        if abs(vx) < 0.35 and abs(vy) < 0.35:
            evidence.append(f"Stationary near curb ({dist_to_curb:.2f}m outside roadway).")
            return PedestrianIntentionResult(
                track_id=ped_state.track_id,
                state="WAITING_NEAR_CURB",
                heuristic_score=0.45 if on_zebra else 0.35,
                score_type="NOT_A_CALIBRATED_PROBABILITY",
                uncertainty=uncertainty,
                calibration_status=ped_state.calibration_status,
                distance_to_curb_m=round(dist_to_curb, 2),
                toward_road_speed_mps=round(toward_center_mps, 2),
                informal_crossing=informal_crossing,
                estimated_entry_lead_time_s=None,
                evidence=evidence,
            )

    evidence.append(
        f"Moving alongside/away from road ({dist_to_curb:.2f}m outside curb, vx={vx:.2f} m/s, "
        f"v_toward_center={toward_center_mps:.2f} m/s)."
    )
    return PedestrianIntentionResult(
        track_id=ped_state.track_id,
        state="WALKING_ALONGSIDE",
        heuristic_score=0.12,
        score_type="NOT_A_CALIBRATED_PROBABILITY",
        uncertainty=uncertainty,
        calibration_status=ped_state.calibration_status,
        distance_to_curb_m=round(dist_to_curb, 2),
        toward_road_speed_mps=round(toward_center_mps, 2),
        informal_crossing=informal_crossing,
        estimated_entry_lead_time_s=None,
        evidence=evidence,
    )
