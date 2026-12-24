"""Configuration for SURAKSHA-VRU computer-vision and risk-assessment engine.

Supports adding/remapping road-user classes (e.g., ``auto_rickshaw``) purely
through configuration without modifying detection, tracking, or risk logic.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, Set


@dataclass(frozen=True)
class RoadUserClassConfig:
    """Defines a road-user class recognized by the configured detector."""

    canonical_name: str
    detector_labels: tuple[str, ...]
    category: str  # "vru_pedestrian" | "vru_two_wheeler" | "vehicle" | "other"
    collision_radius_m: float
    is_vru: bool = False


DEFAULT_CLASS_CONFIG: Dict[str, RoadUserClassConfig] = {
    "pedestrian": RoadUserClassConfig(
        canonical_name="pedestrian",
        detector_labels=("person", "pedestrian"),
        category="vru_pedestrian",
        collision_radius_m=0.45,
        is_vru=True,
    ),
    "two_wheeler": RoadUserClassConfig(
        canonical_name="two_wheeler",
        detector_labels=("motorcycle", "motorbike", "scooter", "two_wheeler"),
        category="vru_two_wheeler",
        collision_radius_m=0.95,
        is_vru=True,
    ),
    "bicycle": RoadUserClassConfig(
        canonical_name="bicycle",
        detector_labels=("bicycle", "cyclist"),
        category="vru_two_wheeler",
        collision_radius_m=0.75,
        is_vru=True,
    ),
    "car": RoadUserClassConfig(
        canonical_name="car",
        detector_labels=("car", "suv", "van"),
        category="vehicle",
        collision_radius_m=1.9,
        is_vru=False,
    ),
    "bus": RoadUserClassConfig(
        canonical_name="bus",
        detector_labels=("bus",),
        category="vehicle",
        collision_radius_m=3.2,
        is_vru=False,
    ),
    "truck": RoadUserClassConfig(
        canonical_name="truck",
        detector_labels=("truck",),
        category="vehicle",
        collision_radius_m=3.2,
        is_vru=False,
    ),
}


@dataclass(frozen=True)
class RiskThresholds:
    """Interpretable, versioned thresholds for surrogate safety indicators."""

    version: str = "1.0.0-draft"
    ttc_high_s: float = 2.0
    ttc_medium_s: float = 4.0
    pet_high_s: float = 1.5
    pet_medium_s: float = 3.0
    prediction_horizon_s: float = 6.0
    min_detection_confidence: float = 0.45
    min_track_observations: int = 3
    max_track_age_s: float = 1.5
    min_closing_speed_mps: float = 0.3
    conflict_distance_margin_m: float = 0.5
    alert_cooldown_s: float = 5.0


@dataclass
class PipelineConfig:
    """Top-level pipeline configuration."""

    classes: Dict[str, RoadUserClassConfig] = field(
        default_factory=lambda: dict(DEFAULT_CLASS_CONFIG)
    )
    thresholds: RiskThresholds = field(default_factory=RiskThresholds)
    processing_mode: str = "REAL"  # "REAL" | "SIMULATED" | "DEMO"
    camera_id: str | None = None
    source_id: str | None = None
    active_pair_categories: Set[tuple[str, str]] = field(
        default_factory=lambda: {
            ("vru_pedestrian", "vru_two_wheeler"),
            ("vru_pedestrian", "vehicle"),
            ("vru_two_wheeler", "vehicle"),
        }
    )

    def resolve_canonical_class(self, raw_label: str) -> RoadUserClassConfig | None:
        normalized = raw_label.strip().lower()
        for cfg in self.classes.values():
            if normalized == cfg.canonical_name.lower() or normalized in cfg.detector_labels:
                return cfg
        return None

    def register_class(
        self,
        class_cfg: RoadUserClassConfig,
        pair_with_categories: Set[str] | None = None,
    ) -> None:
        """Add or override a road-user class purely through config (no code rewrite)."""
        self.classes[class_cfg.canonical_name] = class_cfg
        if pair_with_categories:
            for other in pair_with_categories:
                self.active_pair_categories.add((class_cfg.category, other))
                self.active_pair_categories.add((other, class_cfg.category))
