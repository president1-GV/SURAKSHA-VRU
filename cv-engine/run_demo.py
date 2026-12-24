"""Reproducible offline SIMULATED benchmark & robustness suite for SURAKSHA-VRU.

All scenarios are explicitly labeled ``SIMULATED`` — never real Indian road outcomes.
Run: python run_demo.py
"""

from __future__ import annotations

import json
import time

from cv_engine import (
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    RoadUserClassConfig,
    TrackObservation,
    check_runtime_capabilities,
)
from cv_engine.conflict_zone import ConflictZone


def build_track(
    tid: str,
    cls_name: str,
    category: str,
    radius_m: float,
    pts: list[tuple[float, float, float]],
    confidence: float = 0.9,
    units: str = "meters",
    cal: str = "CALIBRATED",
) -> ObjectTrack:
    tr = ObjectTrack(tid, cls_name, category, radius_m)
    for t, x, y in pts:
        tr.add_observation(TrackObservation(t, x, y, confidence, units, cal))  # type: ignore[arg-type]
    return tr


def run_suite() -> dict:
    start = time.perf_counter()
    cfg = PipelineConfig(processing_mode="SIMULATED")
    cfg.register_class(
        RoadUserClassConfig(
            canonical_name="auto_rickshaw",
            detector_labels=("auto", "rickshaw", "three_wheeler"),
            category="vehicle_three_wheeler",
            collision_radius_m=1.35,
        ),
        pair_with_categories={"vru_pedestrian"},
    )
    engine = RiskEngine(cfg)

    scenarios = []

    # 1. Converging crossing conflict (daylight, calibrated)
    zone = ConflictZone("crossing_gate_1", ((12.0, -2.0), (18.0, -2.0), (18.0, 2.0), (12.0, 2.0)))
    zone.update("ped_1", (15.0, -1.0), 1.0)
    ped_exit = zone.update("ped_1", (15.0, 2.5), 2.5)
    zone.update("moto_1", (13.0, 0.0), 3.4)
    moto_exit = zone.update("moto_1", (19.0, 0.0), 4.0)

    b1 = build_track("moto_1", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)])
    p1 = build_track("ped_1", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 15.0, -2.25), (0.5, 15.0, -1.5), (1.0, 15.0, -0.75)])
    r1 = engine.assess_pair(b1.estimate_state(1.0), p1.estimate_state(1.0), 1.0, ped_exit, moto_exit)  # type: ignore[arg-type]
    scenarios.append({"scenario": "converging_crossing_calibrated_daylight", "result": r1.to_ingest_payload() if r1 else None})

    # 2. Parallel non-conflicting proximity (must NOT false alarm)
    b2 = build_track("moto_2", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)])
    p2 = build_track("ped_2", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 0.0, 4.0), (0.5, 0.5, 4.0), (1.0, 1.0, 4.0)])
    r2 = engine.assess_pair(b2.estimate_state(1.0), p2.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
    scenarios.append({"scenario": "parallel_non_conflicting_proximity", "result": r2.to_ingest_payload() if r2 else None})

    # 3. Uncalibrated image space (must report UNKNOWN / DEGRADED)
    b3 = build_track("moto_3", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 10, 10), (0.5, 50, 10), (1.0, 90, 10)], units="pixels", cal="UNCALIBRATED_IMAGE_SPACE")
    p3 = build_track("ped_3", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 100, 10), (0.5, 100, 10), (1.0, 100, 10)], units="pixels", cal="UNCALIBRATED_IMAGE_SPACE")
    r3 = engine.assess_pair(b3.estimate_state(1.0), p3.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
    scenarios.append({"scenario": "uncalibrated_camera_view", "result": r3.to_ingest_payload() if r3 else None})

    # 4. Night / rain / partial occlusion low confidence (must report DEGRADED)
    b4 = build_track("moto_4", "two_wheeler", "vru_two_wheeler", 0.95, [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)], confidence=0.22)
    p4 = build_track("ped_4", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 15.0, -2.0), (0.5, 15.0, -1.0), (1.0, 15.0, 0.0)], confidence=0.88)
    r4 = engine.assess_pair(b4.estimate_state(1.0), p4.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
    scenarios.append({"scenario": "low_light_occlusion_degraded", "result": r4.to_ingest_payload() if r4 else None})

    # 5. Config-registered auto_rickshaw class stress test
    a5 = build_track("auto_1", "auto_rickshaw", "vehicle_three_wheeler", 1.35, [(0.0, 0.0, 0.0), (0.5, 4.0, 0.0), (1.0, 8.0, 0.0)])
    p5 = build_track("ped_5", "pedestrian", "vru_pedestrian", 0.45, [(0.0, 12.0, -2.0), (0.5, 12.0, -1.0), (1.0, 12.0, 0.0)])
    r5 = engine.assess_pair(a5.estimate_state(1.0), p5.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
    scenarios.append({"scenario": "config_added_auto_rickshaw", "result": r5.to_ingest_payload() if r5 else None})

    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return {
        "mode": "SIMULATED",
        "note": "Offline synthetic geometry benchmark only. NOT real-world Indian road performance.",
        "runtime_capabilities": check_runtime_capabilities(),
        "total_compute_ms": round(elapsed_ms, 3),
        "scenarios": scenarios,
    }


if __name__ == "__main__":
    print(json.dumps(run_suite(), indent=2))
