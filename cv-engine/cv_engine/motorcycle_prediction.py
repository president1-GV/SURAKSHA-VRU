"""India-specific two-wheeler (motorcycle/scooter) behaviour & interaction prediction.

Built strictly on top of existing ``cv_engine.trajectory`` and ``cv_engine.ttc_pet``
primitives so there is zero duplicated geometry logic.

Safety invariants:
- Never claims physical speed (m/s) or deceleration (m/s^2) on
  ``UNCALIBRATED_IMAGE_SPACE`` tracks; emits ``UNCERTAIN`` with explicit limitation.
- Never fabricates calibrated collision probabilities.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Literal, Optional, Tuple

from .calibration import CalibrationStatus
from .trajectory import KinematicState, ObjectTrack
from .ttc_pet import compute_ttc_2d

MotorcyclePattern = Literal[
    "WRONG_SIDE_DRIVING",
    "SUDDEN_BRAKING",
    "SUDDEN_LATERAL_SWERVE",
    "LANE_FILTERING",
    "UNSAFE_OVERTAKING",
    "VRU_CROSSING_CONFLICT",
    "NORMAL",
    "UNCERTAIN",
]


@dataclass(frozen=True)
class MotorcycleAssessment:
    track_id: str
    pattern: MotorcyclePattern
    severity: Literal["LOW", "MEDIUM", "HIGH", "UNKNOWN"]
    calibration_status: CalibrationStatus
    speed_mps: Optional[float]
    deceleration_mps2: Optional[float]
    lateral_speed_mps: Optional[float]
    ttc_seconds: Optional[float]
    min_projected_distance_m: Optional[float]
    evidence: List[str] = field(default_factory=list)
    limitations: List[str] = field(default_factory=list)
    partner_track_id: Optional[str] = None

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def _estimate_acceleration_mps2(track: ObjectTrack) -> Optional[float]:
    obs = track.observations
    if len(obs) < 3 or obs[-1].units != "meters" or obs[-1].calibration_status != "CALIBRATED":
        return None
    o0, o1, o2 = obs[-3], obs[-2], obs[-1]
    dt1 = o1.timestamp_s - o0.timestamp_s
    dt2 = o2.timestamp_s - o1.timestamp_s
    if dt1 <= 1e-4 or dt2 <= 1e-4:
        return None
    v1 = math.hypot(o1.x - o0.x, o1.y - o0.y) / dt1
    v2 = math.hypot(o2.x - o1.x, o2.y - o1.y) / dt2
    dt_mid = 0.5 * (dt1 + dt2)
    acc = (v2 - v1) / max(1e-4, dt_mid)
    return acc if math.isfinite(acc) else None


def _is_two_wheeler(state: KinematicState) -> bool:
    return state.category == "vru_two_wheeler" or state.canonical_class in {
        "motorcycle",
        "scooter",
        "two_wheeler",
        "electric_two_wheeler",
    }


def analyze_motorcycle_behaviour(
    motorcycle_track: ObjectTrack,
    motorcycle_state: KinematicState,
    neighbor_states: Optional[List[KinematicState]] = None,
    *,
    expected_flow_dir: Tuple[float, float] = (1.0, 0.0),
    braking_threshold_mps2: float = -3.5,
    swerve_lateral_threshold_mps: float = 1.6,
    lane_filter_gap_m: float = 1.6,
    ttc_high_s: float = 2.0,
    ttc_medium_s: float = 4.0,
) -> List[MotorcycleAssessment]:
    """Evaluate Indian mixed-traffic two-wheeler risk patterns for one tracked actor.

    Returns one or more structured ``MotorcycleAssessment`` objects; always returns
    ``UNCERTAIN`` rather than inventing metric speeds when calibration is missing.
    """
    limitations = [
        "Heuristic kinematic rules; NOT a calibrated collision probability.",
        "Assumes flat ground plane and valid homography calibration for metric outputs.",
    ]

    if not _is_two_wheeler(motorcycle_state):
        return []

    if (
        motorcycle_state.calibration_status != "CALIBRATED"
        or motorcycle_state.units != "meters"
        or not math.isfinite(motorcycle_state.speed)
    ):
        return [
            MotorcycleAssessment(
                track_id=motorcycle_state.track_id,
                pattern="UNCERTAIN",
                severity="UNKNOWN",
                calibration_status=motorcycle_state.calibration_status,
                speed_mps=None,
                deceleration_mps2=None,
                lateral_speed_mps=None,
                ttc_seconds=None,
                min_projected_distance_m=None,
                evidence=["Track is uncalibrated (image-space coordinates); metric speed and braking suppressed."],
                limitations=limitations,
            )
        ]

    results: List[MotorcycleAssessment] = []
    vx, vy = motorcycle_state.velocity
    speed = motorcycle_state.speed
    acc = _estimate_acceleration_mps2(motorcycle_track)

    # 1. Wrong-side driving relative to corridor flow axis (Indian LHT single-direction lane)
    fx, fy = expected_flow_dir
    f_norm = math.hypot(fx, fy)
    if f_norm > 1e-6 and speed >= 2.0:
        ux, uy = fx / f_norm, fy / f_norm
        along = vx * ux + vy * uy
        if along <= -1.5:
            results.append(
                MotorcycleAssessment(
                    track_id=motorcycle_state.track_id,
                    pattern="WRONG_SIDE_DRIVING",
                    severity="HIGH" if abs(along) >= 4.0 else "MEDIUM",
                    calibration_status=motorcycle_state.calibration_status,
                    speed_mps=round(speed, 2),
                    deceleration_mps2=round(acc, 2) if acc is not None else None,
                    lateral_speed_mps=round(abs(vx * (-uy) + vy * ux), 2),
                    ttc_seconds=None,
                    min_projected_distance_m=None,
                    evidence=[
                        f"Longitudinal velocity {along:.2f} m/s opposes expected corridor flow ({ux:.1f}, {uy:.1f})."
                    ],
                    limitations=limitations,
                )
            )

    # 2. Sudden braking
    if acc is not None and acc <= braking_threshold_mps2:
        results.append(
            MotorcycleAssessment(
                track_id=motorcycle_state.track_id,
                pattern="SUDDEN_BRAKING",
                severity="HIGH" if acc <= braking_threshold_mps2 * 1.45 else "MEDIUM",
                calibration_status=motorcycle_state.calibration_status,
                speed_mps=round(speed, 2),
                deceleration_mps2=round(acc, 2),
                lateral_speed_mps=round(abs(vy), 2),
                ttc_seconds=None,
                min_projected_distance_m=None,
                evidence=[f"Estimated deceleration {acc:.2f} m/s^2 <= threshold {braking_threshold_mps2:.2f} m/s^2."],
                limitations=limitations,
            )
        )

    # 3. Sudden lateral swerve (common in Indian non-lane-based weaving)
    lat_speed = abs(vy)
    if f_norm > 1e-6:
        ux, uy = fx / f_norm, fy / f_norm
        lat_speed = abs(vx * (-uy) + vy * ux)
    if lat_speed >= swerve_lateral_threshold_mps and speed >= 2.0:
        results.append(
            MotorcycleAssessment(
                track_id=motorcycle_state.track_id,
                pattern="SUDDEN_LATERAL_SWERVE",
                severity="MEDIUM",
                calibration_status=motorcycle_state.calibration_status,
                speed_mps=round(speed, 2),
                deceleration_mps2=round(acc, 2) if acc is not None else None,
                lateral_speed_mps=round(lat_speed, 2),
                ttc_seconds=None,
                min_projected_distance_m=None,
                evidence=[f"Lateral speed {lat_speed:.2f} m/s >= threshold {swerve_lateral_threshold_mps:.2f} m/s."],
                limitations=limitations,
            )
        )

    # 4. Pairwise interactions with neighbors (crossing conflict, lane filtering, unsafe overtaking)
    for other in neighbor_states or []:
        if other.track_id == motorcycle_state.track_id:
            continue
        if other.calibration_status != "CALIBRATED" or other.units != "meters":
            continue

        ttc_res = compute_ttc_2d(motorcycle_state, other, horizon_s=max(6.0, ttc_medium_s + 1.0))
        dx = other.position[0] - motorcycle_state.position[0]
        dy = other.position[1] - motorcycle_state.position[1]
        lateral_gap = abs(dy)
        long_gap = abs(dx)

        if other.category == "vru_pedestrian" and ttc_res.paths_converge and ttc_res.ttc_s is not None:
            if ttc_res.ttc_s <= ttc_medium_s:
                sev: Literal["LOW", "MEDIUM", "HIGH", "UNKNOWN"] = (
                    "HIGH" if ttc_res.ttc_s <= ttc_high_s else "MEDIUM"
                )
                results.append(
                    MotorcycleAssessment(
                        track_id=motorcycle_state.track_id,
                        partner_track_id=other.track_id,
                        pattern="VRU_CROSSING_CONFLICT",
                        severity=sev,
                        calibration_status=motorcycle_state.calibration_status,
                        speed_mps=round(speed, 2),
                        deceleration_mps2=round(acc, 2) if acc is not None else None,
                        lateral_speed_mps=round(lat_speed, 2),
                        ttc_seconds=round(ttc_res.ttc_s, 3),
                        min_projected_distance_m=(
                            round(ttc_res.min_projected_distance_m, 3)
                            if ttc_res.min_projected_distance_m is not None
                            else None
                        ),
                        evidence=[
                            f"2D TTC with pedestrian {other.track_id} is {ttc_res.ttc_s:.2f}s "
                            f"(min projected separation {ttc_res.min_projected_distance_m:.2f}m)."
                        ],
                        limitations=limitations,
                    )
                )
        elif other.category == "vehicle" and speed >= 2.5:
            speed_diff = speed - other.speed
            if (
                long_gap <= 3.5
                and lateral_gap <= (other.collision_radius_m + motorcycle_state.collision_radius_m + lane_filter_gap_m)
                and speed_diff >= 1.5
            ):
                pattern: MotorcyclePattern = "UNSAFE_OVERTAKING" if lat_speed >= 0.8 else "LANE_FILTERING"
                results.append(
                    MotorcycleAssessment(
                        track_id=motorcycle_state.track_id,
                        partner_track_id=other.track_id,
                        pattern=pattern,
                        severity="HIGH" if (pattern == "UNSAFE_OVERTAKING" and lateral_gap <= 2.2) else "MEDIUM",
                        calibration_status=motorcycle_state.calibration_status,
                        speed_mps=round(speed, 2),
                        deceleration_mps2=round(acc, 2) if acc is not None else None,
                        lateral_speed_mps=round(lat_speed, 2),
                        ttc_seconds=round(ttc_res.ttc_s, 3) if ttc_res.ttc_s is not None else None,
                        min_projected_distance_m=(
                            round(ttc_res.min_projected_distance_m, 3)
                            if ttc_res.min_projected_distance_m is not None
                            else None
                        ),
                        evidence=[
                            f"Two-wheeler passing {other.canonical_class} {other.track_id} at +{speed_diff:.2f} m/s "
                            f"with {lateral_gap:.2f}m center lateral offset."
                        ],
                        limitations=limitations,
                    )
                )

    if not results:
        results.append(
            MotorcycleAssessment(
                track_id=motorcycle_state.track_id,
                pattern="NORMAL",
                severity="LOW",
                calibration_status=motorcycle_state.calibration_status,
                speed_mps=round(speed, 2),
                deceleration_mps2=round(acc, 2) if acc is not None else None,
                lateral_speed_mps=round(lat_speed, 2),
                ttc_seconds=None,
                min_projected_distance_m=None,
                evidence=["No abnormal two-wheeler manoeuvre or VRU conflict detected."],
                limitations=limitations,
            )
        )

    return results
