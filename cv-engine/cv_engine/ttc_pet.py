"""Mathematically defensible TTC and PET surrogate safety measures.

Principles:
- TTC is ONLY returned when road-plane calibration is valid, closing speed is
  strictly positive, and the closest-approach distance between constant-velocity
  predicted paths falls within the combined collision radius + margin.
- Parallel non-conflicting movement or diverging paths return ``ttc_s = None``
  so proximity alone never triggers false collision warnings.
- PET is ONLY returned when both road users have observed entry/exit timestamps
  for the defined conflict zone.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Optional

from .trajectory import KinematicState


@dataclass(frozen=True)
class TTCResult:
    """Result of 2D constant-velocity Time-to-Collision evaluation."""

    ttc_s: Optional[float]
    current_distance_m: Optional[float]
    min_projected_distance_m: Optional[float]
    time_to_closest_approach_s: Optional[float]
    closing_speed_mps: Optional[float]
    paths_converge: bool
    reason: str


@dataclass(frozen=True)
class ConflictZoneEvent:
    """Observed occupancy window of a single track inside a defined conflict zone."""

    track_id: str
    entered_at_s: float
    exited_at_s: float


@dataclass(frozen=True)
class PETResult:
    """Result of Post-Encroachment Time calculation."""

    pet_s: Optional[float]
    first_track_id: Optional[str]
    second_track_id: Optional[str]
    reason: str


def compute_ttc_2d(
    state_a: KinematicState,
    state_b: KinematicState,
    horizon_s: float = 6.0,
    distance_margin_m: float = 0.5,
    min_closing_speed_mps: float = 0.3,
) -> TTCResult:
    """Compute 2D Time-to-Collision under constant-velocity projection."""
    values = (
        state_a.position[0],
        state_a.position[1],
        state_b.position[0],
        state_b.position[1],
        state_a.velocity[0],
        state_a.velocity[1],
        state_b.velocity[0],
        state_b.velocity[1],
    )
    if not all(math.isfinite(v) for v in values):
        return TTCResult(
            ttc_s=None,
            current_distance_m=None,
            min_projected_distance_m=None,
            time_to_closest_approach_s=None,
            closing_speed_mps=None,
            paths_converge=False,
            reason="Non-finite kinematic values detected; TTC cannot be computed safely.",
        )

    if (
        state_a.calibration_status == "UNCALIBRATED_IMAGE_SPACE"
        or state_b.calibration_status == "UNCALIBRATED_IMAGE_SPACE"
        or state_a.units != "meters"
        or state_b.units != "meters"
    ):
        return TTCResult(
            ttc_s=None,
            current_distance_m=None,
            min_projected_distance_m=None,
            time_to_closest_approach_s=None,
            closing_speed_mps=None,
            paths_converge=False,
            reason="Camera view is uncalibrated; metric TTC is unavailable in image space.",
        )

    rx = state_b.position[0] - state_a.position[0]
    ry = state_b.position[1] - state_a.position[1]
    vx = state_b.velocity[0] - state_a.velocity[0]
    vy = state_b.velocity[1] - state_a.velocity[1]

    dist = math.hypot(rx, ry)
    combined_radius = state_a.collision_radius_m + state_b.collision_radius_m + distance_margin_m

    rel_speed_sq = vx * vx + vy * vy
    if rel_speed_sq < 1e-8:
        return TTCResult(
            ttc_s=None,
            current_distance_m=round(dist, 3),
            min_projected_distance_m=round(dist, 3),
            time_to_closest_approach_s=None,
            closing_speed_mps=0.0,
            paths_converge=False,
            reason="Relative velocity is negligible; paths are stationary or parallel.",
        )

    # Closing speed along line-of-sight: - (r . v) / |r|
    dot_rv = rx * vx + ry * vy
    closing_speed = -dot_rv / max(dist, 1e-9)

    if closing_speed < min_closing_speed_mps:
        return TTCResult(
            ttc_s=None,
            current_distance_m=round(dist, 3),
            min_projected_distance_m=round(dist, 3),
            time_to_closest_approach_s=None,
            closing_speed_mps=round(closing_speed, 3),
            paths_converge=False,
            reason="Road users are diverging or not closing fast enough for TTC.",
        )

    t_cpa = -dot_rv / rel_speed_sq
    if t_cpa <= 0.0:
        return TTCResult(
            ttc_s=None,
            current_distance_m=round(dist, 3),
            min_projected_distance_m=round(dist, 3),
            time_to_closest_approach_s=0.0,
            closing_speed_mps=round(closing_speed, 3),
            paths_converge=False,
            reason="Closest point of approach is already in the past.",
        )

    if t_cpa > horizon_s:
        cpa_x = rx + vx * t_cpa
        cpa_y = ry + vy * t_cpa
        d_cpa = math.hypot(cpa_x, cpa_y)
        return TTCResult(
            ttc_s=None,
            current_distance_m=round(dist, 3),
            min_projected_distance_m=round(d_cpa, 3),
            time_to_closest_approach_s=round(t_cpa, 3),
            closing_speed_mps=round(closing_speed, 3),
            paths_converge=d_cpa <= combined_radius,
            reason=f"Closest approach ({t_cpa:.2f}s) exceeds prediction horizon ({horizon_s:.1f}s).",
        )

    # Compute distance at CPA
    cpa_x = rx + vx * t_cpa
    cpa_y = ry + vy * t_cpa
    d_cpa = math.hypot(cpa_x, cpa_y)

    if d_cpa > combined_radius:
        return TTCResult(
            ttc_s=None,
            current_distance_m=round(dist, 3),
            min_projected_distance_m=round(d_cpa, 3),
            time_to_closest_approach_s=round(t_cpa, 3),
            closing_speed_mps=round(closing_speed, 3),
            paths_converge=False,
            reason=(
                f"Projected paths clear each other (min separation {d_cpa:.2f}m > "
                f"conflict envelope {combined_radius:.2f}m)."
            ),
        )

    # Exact first-contact time with combined collision envelope
    if dist <= combined_radius:
        t_contact = 0.0
    else:
        # Solve |r + v*t|^2 = R^2 -> rel_speed_sq*t^2 + 2*dot_rv*t + (dist^2 - R^2) = 0
        disc = dot_rv * dot_rv - rel_speed_sq * (dist * dist - combined_radius * combined_radius)
        t_contact = max(0.0, (-dot_rv - math.sqrt(max(0.0, disc))) / rel_speed_sq)

    return TTCResult(
        ttc_s=round(t_contact, 3),
        current_distance_m=round(dist, 3),
        min_projected_distance_m=round(d_cpa, 3),
        time_to_closest_approach_s=round(t_cpa, 3),
        closing_speed_mps=round(closing_speed, 3),
        paths_converge=True,
        reason=(
            f"Projected paths converge within conflict envelope ({d_cpa:.2f}m <= "
            f"{combined_radius:.2f}m) in {t_contact:.2f}s."
        ),
    )


def compute_pet(
    event_a: Optional[ConflictZoneEvent],
    event_b: Optional[ConflictZoneEvent],
) -> PETResult:
    """Compute Post-Encroachment Time between two observed conflict-zone occupancies."""
    if event_a is None or event_b is None:
        return PETResult(
            pet_s=None,
            first_track_id=None,
            second_track_id=None,
            reason="Conflict-zone entry/exit timestamps missing for one or both road users.",
        )

    ts_values = (
        event_a.entered_at_s,
        event_a.exited_at_s,
        event_b.entered_at_s,
        event_b.exited_at_s,
    )
    if not all(math.isfinite(v) for v in ts_values):
        return PETResult(
            pet_s=None,
            first_track_id=None,
            second_track_id=None,
            reason="Non-finite conflict-zone timestamps detected; PET cannot be computed safely.",
        )

    if event_a.exited_at_s < event_a.entered_at_s or event_b.exited_at_s < event_b.entered_at_s:
        return PETResult(
            pet_s=None,
            first_track_id=None,
            second_track_id=None,
            reason="Invalid conflict-zone timestamps (exit before entry).",
        )

    # Identify which user exited first
    if event_a.exited_at_s <= event_b.entered_at_s:
        pet = event_b.entered_at_s - event_a.exited_at_s
        return PETResult(
            pet_s=round(pet, 3),
            first_track_id=event_a.track_id,
            second_track_id=event_b.track_id,
            reason=f"Track {event_b.track_id} entered conflict zone {pet:.2f}s after {event_a.track_id} exited.",
        )
    if event_b.exited_at_s <= event_a.entered_at_s:
        pet = event_a.entered_at_s - event_b.exited_at_s
        return PETResult(
            pet_s=round(pet, 3),
            first_track_id=event_b.track_id,
            second_track_id=event_a.track_id,
            reason=f"Track {event_a.track_id} entered conflict zone {pet:.2f}s after {event_b.track_id} exited.",
        )

    # Overlapping occupancy in conflict zone -> PET = 0.0
    return PETResult(
        pet_s=0.0,
        first_track_id=event_a.track_id,
        second_track_id=event_b.track_id,
        reason="Both road users occupied the conflict zone simultaneously (PET = 0.0s).",
    )
