"""10 clearly labeled DEMO / SIMULATION scenarios for reproducible hackathon demos.

Every output is strictly tagged ``processing_mode = 'DEMO'`` and MUST NEVER be
mixed with real monitoring records.
"""

from __future__ import annotations

from typing import Any, Dict, List

from .config import PipelineConfig
from .orchestrator import RoadSafetyOrchestrator
from .trajectory import ObjectTrack, TrackObservation
from .ttc_pet import ConflictZoneEvent
from .video_quality import VideoQualityReport


def _mk_track(
    tid: str,
    cls: str,
    cat: str,
    radius: float,
    pts: list[tuple[float, float, float]],
    conf: float = 0.9,
    units: str = "meters",
    cal: str = "CALIBRATED",
) -> ObjectTrack:
    tr = ObjectTrack(tid, cls, cat, radius)
    for t, x, y in pts:
        tr.add_observation(TrackObservation(t, x, y, conf, units, cal))  # type: ignore[arg-type]
    return tr


SCENARIO_CATALOG: List[Dict[str, str]] = [
    {"id": "demo_1_normal", "title": "DEMO 1: Normal road movement", "expected": "LOW"},
    {"id": "demo_2_caution", "title": "DEMO 2: Pedestrian approaching road", "expected": "CAUTION"},
    {"id": "demo_3_high", "title": "DEMO 3: Pedestrian & motorcycle crossing conflict", "expected": "HIGH"},
    {"id": "demo_4_critical", "title": "DEMO 4: Imminent crossing collision path", "expected": "CRITICAL"},
    {"id": "demo_5_merge", "title": "DEMO 5: Two-wheeler & car merging conflict", "expected": "HIGH"},
    {"id": "demo_6_night", "title": "DEMO 6: Poor night-time visibility", "expected": "INSUFFICIENT_DATA"},
    {"id": "demo_7_occlusion", "title": "DEMO 7: Heavy occlusion (low confidence)", "expected": "INSUFFICIENT_DATA"},
    {"id": "demo_8_multi", "title": "DEMO 8: Multiple road-user interaction", "expected": "CRITICAL"},
    {"id": "demo_9_suppress", "title": "DEMO 9: Parallel proximity false-alert suppression", "expected": "LOW"},
    {"id": "demo_10_uncalibrated", "title": "DEMO 10: Uncalibrated / degraded camera feed", "expected": "INSUFFICIENT_DATA"},
]


def run_demo_scenario(scenario_id: str) -> Dict[str, Any]:
    cfg = PipelineConfig(processing_mode="DEMO")
    orch = RoadSafetyOrchestrator(cfg)
    quality: VideoQualityReport | None = None
    ze: Dict[str, ConflictZoneEvent] = {}

    if scenario_id == "demo_1_normal":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 4.0, 0.0), (1.0, 8.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 12.0, 6.0), (0.5, 12.5, 6.0), (1.0, 13.0, 6.0)]),
        ]
    elif scenario_id == "demo_2_caution":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 3.0, 0.0), (1.0, 6.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 26.0, -5.0), (0.5, 26.0, -4.2), (1.0, 26.0, -3.4)]),
        ]
    elif scenario_id == "demo_3_high":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 3.5, 0.0), (1.0, 7.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 26.0, -4.5), (0.5, 26.0, -3.75), (1.0, 26.0, -3.0)]),
        ]
    elif scenario_id == "demo_4_critical":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 15.0, -2.25), (0.5, 15.0, -1.5), (1.0, 15.0, -0.75)]),
        ]
        ze = {
            "ped_1": ConflictZoneEvent("ped_1", 1.0, 2.2),
            "moto_1": ConflictZoneEvent("moto_1", 2.9, 3.5),
        }
    elif scenario_id == "demo_5_merge":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 4.0, 0.5), (1.0, 8.0, 1.0)]),
            _mk_track("car_1", "car", "vehicle", 1.9, [(0.0, 22.0, 3.0), (0.5, 22.0, 2.0), (1.0, 22.0, 1.0)]),
        ]
    elif scenario_id == "demo_6_night":
        quality = VideoQualityReport(
            quality_score=28.0,
            quality_level="UNUSABLE",
            quality_issues=["UNDEREXPOSED_LOW_LIGHT", "BLURRED_OR_DEFOCUSED"],
            visibility_status="SEVERELY_DEGRADED",
            recommended_action="Enter DEGRADED state; inspect street lighting and low-light exposure.",
        )
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 4.0, 0.0), (1.0, 8.0, 0.0)], conf=0.35),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 15.0, -2.0), (0.5, 15.0, -1.2), (1.0, 15.0, -0.4)], conf=0.32),
        ]
    elif scenario_id == "demo_7_occlusion":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 4.0, 0.0), (1.0, 8.0, 0.0)], conf=0.25),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 14.0, -1.5), (0.5, 14.0, -0.8), (1.0, 14.0, -0.1)], conf=0.85),
        ]
    elif scenario_id == "demo_8_multi":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 15.0, -2.25), (0.5, 15.0, -1.5), (1.0, 15.0, -0.75)]),
            _mk_track("car_1", "car", "vehicle", 1.9, [(0.0, 0.0, 5.0), (0.5, 6.0, 5.0), (1.0, 12.0, 5.0)]),
        ]
    elif scenario_id == "demo_9_suppress":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)]),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 0.0, 3.8), (0.5, 0.6, 3.8), (1.0, 1.2, 3.8)]),
        ]
    elif scenario_id == "demo_10_uncalibrated":
        tracks = [
            _mk_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 10, 10), (0.5, 50, 10), (1.0, 90, 10)], units="pixels", cal="UNCALIBRATED_IMAGE_SPACE"),
            _mk_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 120, 10), (0.5, 120, 12), (1.0, 120, 14)], units="pixels", cal="UNCALIBRATED_IMAGE_SPACE"),
        ]
    else:
        raise ValueError(f"Unknown demo scenario: {scenario_id}")

    res = orch.run_session(tracks=tracks, now_s=1.0, quality_report=quality, zone_events=ze, session_id=f"demo_{scenario_id}")
    return {
        "scenario_id": scenario_id,
        "processing_mode": "DEMO",
        "disclaimer": "Synthetic DEMO / SIMULATION output. Not real camera detection or crash data.",
        "session_id": res.session_id,
        "timestamp": res.timestamp,
        "highest_risk_level": res.highest_risk_level,
        "stages_completed": res.stages_completed,
        "quality_report": res.quality_report,
        "evaluated_tracks": res.evaluated_tracks,
        "assessments": res.assessments,
        "limitations": res.limitations,
    }
