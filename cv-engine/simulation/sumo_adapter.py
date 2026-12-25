"""Optional Eclipse SUMO + TraCI adapter for SURAKSHA-VRU Digital Twin.

Checks whether ``eclipse-sumo``, ``sumolib``, and ``traci`` are installed, and
runs genuine headless SUMO simulations stepping through TraCI when available.
All trajectories collected from TraCI are evaluated by the real ``cv_engine``
``ObjectTrack`` -> ``ConflictZone`` -> ``RiskEngine`` pipeline.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from cv_engine.config import PipelineConfig, RiskThresholds, RoadUserClassConfig
from cv_engine.conflict_zone import ConflictZone
from cv_engine.risk_engine import RiskEngine
from cv_engine.trajectory import ObjectTrack, TrackObservation
from cv_engine.ttc_pet import ConflictZoneEvent

SUMO_DIR = Path(__file__).resolve().parent / "sumo"


def check_sumo_availability() -> Dict[str, Any]:
    """Detect Eclipse SUMO binary, sumolib, and traci without throwing."""
    traci_version: Optional[str] = None
    sumolib_ok = False
    sumo_bin: Optional[str] = None
    sumo_version: Optional[str] = None

    try:
        import traci  # type: ignore

        traci_version = getattr(traci, "__version__", "installed")
    except Exception:
        traci_version = None

    try:
        import sumolib  # type: ignore

        sumolib_ok = True
        try:
            sumo_bin = sumolib.checkBinary("sumo")
        except Exception:
            sumo_bin = shutil.which("sumo")
    except Exception:
        sumo_bin = shutil.which("sumo")

    if sumo_bin and os.path.exists(sumo_bin):
        try:
            out = subprocess.check_output([sumo_bin, "--version"], text=True, timeout=5, stderr=subprocess.STDOUT)
            sumo_version = out.splitlines()[0].strip() if out else "unknown"
        except Exception:
            sumo_version = "present (version check failed)"

    cfg_path = SUMO_DIR / "crossing.sumocfg"
    net_path = SUMO_DIR / "crossing.net.xml"
    return {
        "sumo_available": bool(sumo_bin and traci_version and sumolib_ok),
        "sumo_binary": sumo_bin,
        "sumo_version": sumo_version,
        "traci_version": traci_version,
        "sumolib_available": sumolib_ok,
        "network_ready": net_path.is_file() and cfg_path.is_file(),
        "net_file": str(net_path) if net_path.is_file() else None,
        "sumocfg_file": str(cfg_path) if cfg_path.is_file() else None,
        "note": (
            "Real Eclipse SUMO + TraCI ready."
            if (sumo_bin and traci_version and sumolib_ok)
            else "Eclipse SUMO/TraCI unavailable; falling back to deterministic SUMO-compatible Python physics engine."
        ),
    }


def _map_sumo_vtype(vtype_id: str) -> str:
    v = vtype_id.lower()
    if "moto" in v or "two" in v or "bike_m" in v:
        return "motorcycle"
    if "auto" in v or "rickshaw" in v:
        return "auto_rickshaw"
    if "bus" in v:
        return "bus"
    if "bicycle" in v or "cyc" in v:
        return "bicycle"
    if "ped" in v or "person" in v:
        return "pedestrian"
    return "car"


def run_sumo_traci_episode(
    sumocfg_path: Optional[Path] = None,
    seed: int = 42,
    duration_s: float = 16.0,
    dt_s: float = 0.2,
    crossing_x_m: float = 40.0,
) -> Dict[str, Any]:
    """Execute a genuine headless Eclipse SUMO + TraCI run and evaluate risk via cv_engine."""
    caps = check_sumo_availability()
    if not caps["sumo_available"]:
        raise RuntimeError(f"SUMO/TraCI not available: {caps['note']}")

    cfg_file = Path(sumocfg_path) if sumocfg_path else (SUMO_DIR / "crossing.sumocfg")
    if not cfg_file.is_file():
        raise FileNotFoundError(f"SUMO config not found: {cfg_file}")

    import traci  # type: ignore

    pipeline_cfg = PipelineConfig(
        thresholds=RiskThresholds(
            version="1.1.0-sumo-traci",
            ttc_high_s=2.0,
            ttc_medium_s=4.0,
            pet_high_s=1.5,
            pet_medium_s=3.0,
            min_track_observations=3,
        ),
        processing_mode="SIMULATED",
    )
    pipeline_cfg.register_class(
        RoadUserClassConfig(
            canonical_name="auto_rickshaw",
            detector_labels=("auto_rickshaw", "autorickshaw"),
            category="vehicle",
            collision_radius_m=1.45,
            is_vru=False,
        ),
        pair_with_categories={"vru_pedestrian", "vru_two_wheeler"},
    )
    risk_engine = RiskEngine(pipeline_cfg)
    zone = ConflictZone(
        zone_id="sumo_crosswalk_zone",
        polygon=((crossing_x_m - 3.5, -6.0), (crossing_x_m + 3.5, -6.0), (crossing_x_m + 3.5, 6.0), (crossing_x_m - 3.5, 6.0)),
    )

    tracks: Dict[str, ObjectTrack] = {}
    zone_events: Dict[str, ConflictZoneEvent] = {}
    frames: List[Dict[str, Any]] = []
    detected_events: List[Dict[str, Any]] = []
    seen_event_times: Dict[str, float] = {}

    cmd = [
        caps["sumo_binary"],
        "-c",
        str(cfg_file),
        "--step-length",
        str(dt_s),
        "--seed",
        str(seed),
        "--no-step-log",
        "true",
        "--no-warnings",
        "true",
        "--quit-on-end",
        "true",
    ]

    t_wall_0 = time.perf_counter()
    traci.start(cmd)
    try:
        steps = int(duration_s / dt_s)
        for step_idx in range(steps):
            traci.simulationStep()
            sim_t = round(float(traci.simulation.getTime()), 3)
            actors: List[Dict[str, Any]] = []

            for vid in traci.vehicle.getIDList():
                x, y = traci.vehicle.getPosition(vid)
                speed = float(traci.vehicle.getSpeed(vid))
                angle_deg = float(traci.vehicle.getAngle(vid))
                vtype = str(traci.vehicle.getTypeID(vid))
                cls_name = _map_sumo_vtype(vtype)
                actors.append(
                    {
                        "track_id": vid,
                        "class_name": cls_name,
                        "x": round(x, 3),
                        "y": round(y, 3),
                        "speed_mps": round(speed, 2),
                        "angle_deg": round(angle_deg, 1),
                    }
                )
                cls_cfg = pipeline_cfg.resolve_canonical_class(cls_name)
                if cls_cfg is not None:
                    tr = tracks.setdefault(
                        vid,
                        ObjectTrack(vid, cls_cfg.canonical_name, cls_cfg.category, cls_cfg.collision_radius_m),
                    )
                    tr.add_observation(TrackObservation(sim_t, x, y, 0.96, "meters", "CALIBRATED"))
                    ev = zone.update(vid, (x, y), sim_t)
                    if ev is not None:
                        zone_events[vid] = ev

            for pid in traci.person.getIDList():
                x, y = traci.person.getPosition(pid)
                speed = float(traci.person.getSpeed(pid))
                angle_deg = float(traci.person.getAngle(pid))
                actors.append(
                    {
                        "track_id": pid,
                        "class_name": "pedestrian",
                        "x": round(x, 3),
                        "y": round(y, 3),
                        "speed_mps": round(speed, 2),
                        "angle_deg": round(angle_deg, 1),
                    }
                )
                cls_cfg = pipeline_cfg.resolve_canonical_class("pedestrian")
                if cls_cfg is not None:
                    tr = tracks.setdefault(
                        pid,
                        ObjectTrack(pid, cls_cfg.canonical_name, cls_cfg.category, cls_cfg.collision_radius_m),
                    )
                    tr.add_observation(TrackObservation(sim_t, x, y, 0.95, "meters", "CALIBRATED"))
                    ev = zone.update(pid, (x, y), sim_t)
                    if ev is not None:
                        zone_events[pid] = ev

            # Evaluate TTC/PET on current SUMO states
            states = []
            for tr in tracks.values():
                st = tr.estimate_state(now_s=sim_t, min_observations=3, max_age_s=1.0)
                if st is not None:
                    states.append(st)

            step_risk = "NORMAL"
            step_ttc: Optional[float] = None
            step_pet: Optional[float] = None
            step_incident = "No active conflict"
            for i in range(len(states)):
                for j in range(i + 1, len(states)):
                    res = risk_engine.assess_pair(
                        states[i],
                        states[j],
                        now_s=sim_t,
                        zone_event_a=zone_events.get(states[i].track_id),
                        zone_event_b=zone_events.get(states[j].track_id),
                    )
                    if res is None:
                        continue
                    if res.risk_level == "HIGH":
                        step_risk = "HIGH_RISK"
                        step_ttc = res.ttc_seconds if step_ttc is None or (res.ttc_seconds is not None and res.ttc_seconds < step_ttc) else step_ttc
                        step_pet = res.pet_seconds if step_pet is None else step_pet
                        step_incident = f"{res.object_classes[0]}–{res.object_classes[1]} conflict"
                        ekey = tuple(sorted(res.involved_track_ids))
                        kstr = f"{ekey[0]}|{ekey[1]}"
                        if kstr not in seen_event_times or (sim_t - seen_event_times[kstr]) >= 3.0:
                            seen_event_times[kstr] = sim_t
                            detected_events.append(
                                {
                                    "sim_time_s": sim_t,
                                    "risk_level": res.risk_level,
                                    "ttc_seconds": res.ttc_seconds,
                                    "pet_seconds": res.pet_seconds,
                                    "involved_track_ids": res.involved_track_ids,
                                    "object_classes": res.object_classes,
                                    "explanation": res.explanation.get("summary"),
                                }
                            )
                    elif res.risk_level == "MEDIUM" and step_risk == "NORMAL":
                        step_risk = "CAUTION"
                        step_ttc = res.ttc_seconds

            frames.append(
                {
                    "step": step_idx + 1,
                    "sim_time_s": sim_t,
                    "actor_count": len(actors),
                    "risk_state": step_risk,
                    "incident_type": step_incident,
                    "ttc_seconds": step_ttc,
                    "pet_seconds": step_pet,
                    "actors": actors,
                }
            )
    finally:
        try:
            traci.close()
        except Exception:
            pass

    wall_s = round(time.perf_counter() - t_wall_0, 3)
    return {
        "engine_backend": "SUMO_TRACI",
        "processing_mode": "SIMULATION",
        "data_source": "SUMO simulation (TraCI)",
        "sumo_version": caps["sumo_version"],
        "traci_version": caps["traci_version"],
        "sumocfg_file": str(cfg_file),
        "seed": seed,
        "duration_s": duration_s,
        "dt_s": dt_s,
        "wall_time_s": wall_s,
        "frames_captured": len(frames),
        "unique_tracks": len(tracks),
        "conflict_events_detected": len(detected_events),
        "events": detected_events,
        "frames": frames,
        "limitations": [
            "SUMO lane-based car-following approximates India's unstructured lateral mixing.",
            "SIMULATION ONLY — not live CCTV or real-world crash data.",
        ],
    }
