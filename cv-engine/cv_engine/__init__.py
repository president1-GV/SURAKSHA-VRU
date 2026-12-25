"""SURAKSHA-VRU Computer Vision & Surrogate Safety Risk Engine."""

from .calibration import RoadPlaneCalibrator
from .config import DEFAULT_CLASS_CONFIG, PipelineConfig, RiskThresholds, RoadUserClassConfig
from .pipeline import check_runtime_capabilities
from .privacy import AnonymizationResult, anonymize_frame, derive_privacy_rois_from_detections
from .risk_engine import RiskAssessment, RiskEngine
from .trajectory import KinematicState, ObjectTrack, TrackObservation
from .ttc_pet import ConflictZoneEvent, PETResult, TTCResult, compute_pet, compute_ttc_2d

__all__ = [
    "AnonymizationResult",
    "ConflictZoneEvent",
    "DEFAULT_CLASS_CONFIG",
    "KinematicState",
    "ObjectTrack",
    "PETResult",
    "PipelineConfig",
    "RiskAssessment",
    "RiskEngine",
    "RiskThresholds",
    "RoadPlaneCalibrator",
    "RoadUserClassConfig",
    "TTCResult",
    "TrackObservation",
    "anonymize_frame",
    "check_runtime_capabilities",
    "compute_pet",
    "compute_ttc_2d",
    "derive_privacy_rois_from_detections",
]
