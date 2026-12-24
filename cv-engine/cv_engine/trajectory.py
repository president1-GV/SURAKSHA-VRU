"""Track history and constant-velocity trajectory estimation."""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import List, Optional, Tuple

from .calibration import CalibrationStatus


@dataclass(frozen=True)
class TrackObservation:
    """Single timestamped observation of a tracked object."""

    timestamp_s: float
    x: float
    y: float
    confidence: float
    units: str = "meters"
    calibration_status: CalibrationStatus = "CALIBRATED"


@dataclass(frozen=True)
class KinematicState:
    """Estimated state derived from temporal track history."""

    track_id: str
    canonical_class: str
    category: str
    collision_radius_m: float
    position: Tuple[float, float]
    velocity: Tuple[float, float]
    speed: float
    heading_rad: float
    confidence: float
    calibration_status: CalibrationStatus
    units: str
    observation_count: int
    last_timestamp_s: float
    speed_variance: float


@dataclass
class ObjectTrack:
    """Rolling history buffer for a single tracker ID.

    Note: Tracker IDs are ephemeral across occlusions/ID switches and must NOT
    be treated as permanent real-world identities.
    """

    track_id: str
    canonical_class: str
    category: str
    collision_radius_m: float
    max_history: int = 30
    observations: List[TrackObservation] = field(default_factory=list)

    def add_observation(self, obs: TrackObservation) -> None:
        if not (
            math.isfinite(obs.timestamp_s)
            and math.isfinite(obs.x)
            and math.isfinite(obs.y)
            and math.isfinite(obs.confidence)
        ):
            return
        if self.observations and obs.timestamp_s <= self.observations[-1].timestamp_s:
            return
        self.observations.append(obs)
        if len(self.observations) > self.max_history:
            self.observations = self.observations[-self.max_history :]

    def estimate_state(
        self,
        now_s: float,
        min_observations: int = 3,
        max_age_s: float = 1.5,
    ) -> Optional[KinematicState]:
        if not math.isfinite(now_s) or len(self.observations) < min_observations:
            return None

        latest = self.observations[-1]
        age_s = now_s - latest.timestamp_s
        if age_s < -1e-6 or age_s > max_age_s:
            return None

        # Use recent window (up to 6 observations) matching latest units to reduce jitter.
        window = [o for o in self.observations[-6:] if o.units == latest.units]
        vx_samples: List[float] = []
        vy_samples: List[float] = []
        for prev, curr in zip(window, window[1:]):
            dt = curr.timestamp_s - prev.timestamp_s
            if dt <= 1e-6:
                continue
            vx_samples.append((curr.x - prev.x) / dt)
            vy_samples.append((curr.y - prev.y) / dt)

        if not vx_samples:
            return None

        avg_vx = sum(vx_samples) / len(vx_samples)
        avg_vy = sum(vy_samples) / len(vy_samples)
        speed = math.hypot(avg_vx, avg_vy)
        heading = math.atan2(avg_vy, avg_vx) if speed > 1e-6 else 0.0

        speeds = [math.hypot(x, y) for x, y in zip(vx_samples, vy_samples)]
        mean_speed = sum(speeds) / len(speeds)
        variance = sum((s - mean_speed) ** 2 for s in speeds) / len(speeds)

        avg_conf = sum(o.confidence for o in window) / len(window)

        return KinematicState(
            track_id=self.track_id,
            canonical_class=self.canonical_class,
            category=self.category,
            collision_radius_m=self.collision_radius_m,
            position=(latest.x, latest.y),
            velocity=(avg_vx, avg_vy),
            speed=speed,
            heading_rad=heading,
            confidence=round(avg_conf, 4),
            calibration_status=latest.calibration_status,
            units=latest.units,
            observation_count=len(self.observations),
            last_timestamp_s=latest.timestamp_s,
            speed_variance=round(variance, 4),
        )
