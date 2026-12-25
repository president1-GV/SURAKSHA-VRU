"""Deterministic SUMO-compatible Digital Twin simulation engine.

Runs every active road-user track through the REAL SURAKSHA-VRU ``cv_engine``
``ObjectTrack`` -> ``ConflictZone`` -> ``compute_ttc_2d`` / ``compute_pet`` ->
``RiskEngine`` pipeline so displayed telemetry is genuinely computed (never
hardcoded animations).
"""

from __future__ import annotations

import math
import random
import time
import uuid
from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Literal, Optional, Tuple

from cv_engine.config import PipelineConfig, RiskThresholds, RoadUserClassConfig
from cv_engine.conflict_zone import ConflictZone, point_in_polygon
from cv_engine.risk_engine import RiskEngine
from cv_engine.trajectory import ObjectTrack, TrackObservation
from cv_engine.ttc_pet import ConflictZoneEvent

from .scenarios import ActorBlueprint, SimulationScenarioSpec, VisibilityCondition, get_scenario_spec

SimRunStatus = Literal["idle", "running", "paused", "stopped", "completed"]
DigitalTwinRiskState = Literal["NORMAL", "CAUTION", "HIGH_RISK", "DEGRADED", "UNKNOWN"]

ACTOR_DIMS_M: Dict[str, Tuple[float, float, str]] = {
    "pedestrian": (0.55, 0.55, "#f97316"),
    "motorcycle": (2.1, 0.85, "#ef4444"),
    "bicycle": (1.8, 0.65, "#22c55e"),
    "auto_rickshaw": (2.7, 1.35, "#eab308"),
    "car": (4.4, 1.85, "#3b82f6"),
    "bus": (10.5, 2.5, "#64748b"),
}

CLASS_CATEGORY: Dict[str, Tuple[str, float, bool]] = {
    "pedestrian": ("vru_pedestrian", 0.45, True),
    "motorcycle": ("vru_two_wheeler", 0.95, True),
    "bicycle": ("vru_two_wheeler", 0.75, True),
    "auto_rickshaw": ("vehicle", 1.45, False),
    "car": ("vehicle", 1.9, False),
    "bus": ("vehicle", 3.2, False),
}


@dataclass
class SimulationConfig:
    scenario_id: str = "S04"
    random_seed: int = 42
    dt_s: float = 0.2
    sim_speed: float = 1.0
    pedestrian_flow: float = 1.0
    two_wheeler_flow: float = 1.0
    traffic_density: float = 0.5
    vehicle_speed_scale: float = 1.0
    crossing_x_m: float = 28.0
    visibility: VisibilityCondition = "CLEAR_DAY"
    ttc_high_s: float = 2.0
    ttc_medium_s: float = 4.0
    duration_s: float = 8.0


@dataclass
class _ActorState:
    blueprint: ActorBlueprint
    active_track_id: str
    x: float
    y: float
    vx: float
    vy: float
    active: bool = False
    yield_elapsed_s: float = 0.0
    yielding: bool = False
    swerved: bool = False
    id_switched: bool = False
    direction_flipped: bool = False
    history: List[Tuple[float, float]] = field(default_factory=list)


def _build_pipeline_config(sim_cfg: SimulationConfig) -> PipelineConfig:
    th = RiskThresholds(
        version="1.1.0-digital-twin",
        ttc_high_s=sim_cfg.ttc_high_s,
        ttc_medium_s=max(sim_cfg.ttc_medium_s, sim_cfg.ttc_high_s + 0.5),
        pet_high_s=1.5,
        pet_medium_s=3.0,
        prediction_horizon_s=6.0,
        min_detection_confidence=0.45,
        min_track_observations=3,
        alert_cooldown_s=4.0,
    )
    cfg = PipelineConfig(thresholds=th, processing_mode="SIMULATED")
    cfg.register_class(
        RoadUserClassConfig(
            canonical_name="auto_rickshaw",
            detector_labels=("auto_rickshaw", "autorickshaw", "tuk_tuk"),
            category="vehicle",
            collision_radius_m=1.45,
            is_vru=False,
        ),
        pair_with_categories={"vru_pedestrian", "vru_two_wheeler"},
    )
    return cfg


def _format_risk_label(state: DigitalTwinRiskState) -> str:
    return {
        "NORMAL": "Normal",
        "CAUTION": "Caution",
        "HIGH_RISK": "High risk",
        "DEGRADED": "Degraded",
        "UNKNOWN": "Unknown",
    }[state]


def _incident_label_for_classes(classes: List[str], spec: SimulationScenarioSpec) -> str:
    if spec.camera_failure:
        return "Camera / sensor failure"
    s = set(classes)
    if "pedestrian" in s and ("two_wheeler" in s or "motorcycle" in s):
        if spec.occlusion_enabled:
            return "Occluded pedestrian–motorcycle conflict"
        if spec.network_interrupted:
            return "Pedestrian–motorcycle conflict (offline sync)"
        if spec.warning_delivery_failure:
            return "Pedestrian–motorcycle conflict (alert fault)"
        return "Pedestrian–motorcycle conflict"
    if "pedestrian" in s and "bicycle" in s:
        return "Pedestrian–bicycle conflict"
    if "pedestrian" in s:
        return "Pedestrian–vehicle conflict"
    if "two_wheeler" in s or "motorcycle" in s:
        return "Two-wheeler–vehicle conflict"
    return spec.expected_incident_type


class SimulationEngine:
    """Stateful Digital Twin runner producing real telemetry frames for S01-S15."""

    def __init__(self, config: Optional[SimulationConfig] = None, backend: str = "PYTHON_PHYSICS_ENGINE") -> None:
        self.config = config or SimulationConfig()
        self.backend = backend
        self.spec: SimulationScenarioSpec = get_scenario_spec(self.config.scenario_id)
        self._rng = random.Random(self.config.random_seed)
        self.run_id = f"sim_{self.spec.scenario_id}_{uuid.uuid4().hex[:8]}"
        self.status: SimRunStatus = "idle"
        self.sim_time_s = 0.0
        self.step_count = 0
        self._pipeline_cfg = _build_pipeline_config(self.config)
        self._risk_engine = RiskEngine(self._pipeline_cfg)
        self._conflict_zone = self._create_conflict_zone()
        self._zone_events_by_track: Dict[str, ConflictZoneEvent] = {}
        self._tracks: Dict[str, ObjectTrack] = {}
        self._actors: List[_ActorState] = []
        self._events: List[Dict[str, Any]] = []
        self._last_frame: Dict[str, Any] = {}
        self._last_event_keys: Dict[str, float] = {}
        self.reset(self.config)

    def _create_conflict_zone(self) -> ConflictZone:
        cx = self.config.crossing_x_m
        return ConflictZone(
            zone_id="zebra_crossing_main",
            polygon=((cx - 2.6, -4.4), (cx + 2.6, -4.4), (cx + 2.6, 4.4), (cx - 2.6, 4.4)),
        )

    def reset(self, new_config: Optional[SimulationConfig] = None) -> Dict[str, Any]:
        if new_config is not None:
            self.config = new_config
            self.spec = get_scenario_spec(new_config.scenario_id)
        self._rng = random.Random(self.config.random_seed)
        self.run_id = f"sim_{self.spec.scenario_id}_{uuid.uuid4().hex[:8]}"
        self.status = "idle"
        self.sim_time_s = 0.0
        self.step_count = 0
        self._pipeline_cfg = _build_pipeline_config(self.config)
        self._risk_engine = RiskEngine(self._pipeline_cfg)
        self._conflict_zone = self._create_conflict_zone()
        self._zone_events_by_track = {}
        self._tracks = {}
        self._events = []
        self._last_event_keys = {}
        self._actors = []

        shift_x = self.config.crossing_x_m - self.spec.crossing_x_m
        for bp in self.spec.actors:
            is_ped = bp.class_name == "pedestrian"
            is_2w = bp.class_name == "motorcycle"
            sx = bp.start_x + (shift_x if is_ped else 0.0)
            vx = bp.vx if is_ped else bp.vx * self.config.vehicle_speed_scale * (
                1.0 + (self.config.two_wheeler_flow - 1.0) * 0.12 if is_2w else 1.0
            )
            vy = bp.vy * (max(0.5, min(1.8, self.config.pedestrian_flow)) if is_ped else 1.0)
            # Small deterministic jitter from random_seed for non-S04 runs
            if self.config.random_seed != 42:
                jitter = self._rng.uniform(-0.18, 0.18)
                vx = vx + (jitter if not is_ped and abs(vx) > 0.1 else 0.0)
            self._actors.append(
                _ActorState(
                    blueprint=bp,
                    active_track_id=bp.track_id,
                    x=sx,
                    y=bp.start_y,
                    vx=vx,
                    vy=vy,
                )
            )
        # Warm up frame 0 telemetry without advancing past t=0
        self._last_frame = self._compute_frame(latency_ms=0.1)
        return self._last_frame

    def start(self) -> Dict[str, Any]:
        if self.status in ("completed", "stopped"):
            self.reset(self.config)
        self.status = "running"
        self._last_frame["status"] = self.status
        return self._last_frame

    def pause(self) -> Dict[str, Any]:
        if self.status == "running":
            self.status = "paused"
        self._last_frame["status"] = self.status
        return self._last_frame

    def resume(self) -> Dict[str, Any]:
        if self.status == "paused":
            self.status = "running"
        self._last_frame["status"] = self.status
        return self._last_frame

    def stop(self) -> Dict[str, Any]:
        self.status = "stopped"
        self._last_frame["status"] = self.status
        return self._last_frame

    def _effective_confidence(self, base_conf: float) -> float:
        if self.spec.camera_failure:
            return 0.0
        vis = self.config.visibility
        if vis == "NIGHT_LOW_LIGHT":
            return round(min(base_conf, 0.34), 3)
        if vis == "HEAVY_RAIN":
            return round(min(base_conf, 0.38), 3)
        return round(base_conf, 3)

    def _advance_actors(self, dt: float) -> None:
        shift_x = self.config.crossing_x_m - self.spec.crossing_x_m
        for a in self._actors:
            bp = a.blueprint
            if self.sim_time_s + 1e-9 < bp.spawn_time_s:
                continue
            a.active = True

            # Handle sudden pedestrian direction change (S16)
            if bp.direction_flip_at_s is not None and not a.direction_flipped and self.sim_time_s >= bp.direction_flip_at_s:
                a.direction_flipped = True
                a.vx = bp.flip_vx
                a.vy = bp.flip_vy

            # Handle simulated ByteTrack ID switch (S13)
            if bp.id_switch_at_s is not None and not a.id_switched and self.sim_time_s >= bp.id_switch_at_s:
                a.id_switched = True
                a.active_track_id = bp.id_switch_to or f"{bp.track_id}_sw"

            # Handle motorcycle overtaking swerve (S10)
            if bp.swerve_y_at_x is not None and not a.swerved and a.x >= bp.swerve_y_at_x:
                a.swerved = True
                a.vy = bp.swerve_vy
            elif a.swerved and a.y >= 0.0:
                a.y = 0.0
                a.vy = 0.0

            # Handle yielding vehicles (S01, S03, S09)
            if bp.yields_at_x is not None:
                target_x = bp.yields_at_x + shift_x
                if not a.yielding and abs(a.x - target_x) <= max(0.8, abs(a.vx) * dt):
                    a.yielding = True
                    a.yield_elapsed_s = 0.0
                if a.yielding and a.yield_elapsed_s < bp.yield_duration_s:
                    a.yield_elapsed_s += dt
                    continue
                elif a.yielding:
                    a.yielding = False

            a.x += a.vx * dt
            a.y += a.vy * dt
            a.history.append((round(a.x, 3), round(a.y, 3)))
            if len(a.history) > 35:
                a.history = a.history[-35:]

            # Feed real observation into cv_engine ObjectTrack
            cls_cfg = self._pipeline_cfg.resolve_canonical_class(bp.class_name)
            if cls_cfg is None:
                continue
            tr = self._tracks.get(a.active_track_id)
            if tr is None:
                tr = ObjectTrack(
                    track_id=a.active_track_id,
                    canonical_class=cls_cfg.canonical_name,
                    category=cls_cfg.category,
                    collision_radius_m=cls_cfg.collision_radius_m,
                )
                self._tracks[a.active_track_id] = tr
            eff_conf = self._effective_confidence(bp.confidence)
            tr.add_observation(
                TrackObservation(
                    timestamp_s=self.sim_time_s,
                    x=a.x,
                    y=a.y,
                    confidence=eff_conf,
                    units="meters",
                    calibration_status="CALIBRATED",
                )
            )
            ev = self._conflict_zone.update(a.active_track_id, (a.x, a.y), self.sim_time_s)
            if ev is not None:
                self._zone_events_by_track[a.active_track_id] = ev

    def step(self, steps: int = 1) -> Dict[str, Any]:
        t0 = time.perf_counter()
        steps = max(1, min(50, int(steps)))
        if self.status == "idle":
            self.status = "running"

        for _ in range(steps):
            if self.sim_time_s >= self.config.duration_s:
                self.status = "completed"
                break
            self.sim_time_s = round(self.sim_time_s + self.config.dt_s, 3)
            self.step_count += 1
            self._advance_actors(self.config.dt_s)
            if self.sim_time_s >= self.config.duration_s:
                self.status = "completed"

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        self._last_frame = self._compute_frame(latency_ms=latency_ms)
        return self._last_frame

    def _signal_state(self) -> Dict[str, Any]:
        # S01 & S03 & S09 show red for E-W traffic during pedestrian crossing window
        if self.spec.scenario_id in ("S01", "S03", "S09"):
            return {"ew_phase": "RED", "ns_phase": "GREEN", "time_remaining_s": round(max(0.0, 8.0 - self.sim_time_s), 1)}
        cycle = self.sim_time_s % 12.0
        if cycle < 8.5:
            return {"ew_phase": "GREEN", "ns_phase": "RED", "time_remaining_s": round(8.5 - cycle, 1)}
        if cycle < 10.0:
            return {"ew_phase": "YELLOW", "ns_phase": "RED", "time_remaining_s": round(10.0 - cycle, 1)}
        return {"ew_phase": "RED", "ns_phase": "GREEN", "time_remaining_s": round(12.0 - cycle, 1)}

    def _compute_frame(self, latency_ms: float) -> Dict[str, Any]:
        states = []
        active_actors_out: List[Dict[str, Any]] = []
        cx = self.config.crossing_x_m
        occlusion_box = (
            ((cx - 8.5, -5.0), (cx - 1.5, -5.0), (cx - 1.5, -2.0), (cx - 8.5, -2.0))
            if self.spec.occlusion_enabled
            else None
        )

        for a in self._actors:
            bp = a.blueprint
            if not a.active and self.step_count > 0:
                continue
            length_m, width_m, color = ACTOR_DIMS_M.get(bp.class_name, (2.0, 1.0, "#64748b"))
            heading_deg = round(math.degrees(math.atan2(a.vy, a.vx)), 1) if math.hypot(a.vx, a.vy) > 0.05 else 0.0
            eff_conf = self._effective_confidence(bp.confidence)
            predicted = [
                {"horizon_s": h, "x": round(a.x + a.vx * h, 2), "y": round(a.y + a.vy * h, 2)}
                for h in (0.5, 1.0, 2.0, 3.0)
            ]
            occluded = bool(
                occlusion_box is not None
                and bp.class_name == "pedestrian"
                and a.y < -1.5
                and cx - 4.0 <= a.x <= cx + 2.0
            )
            active_actors_out.append(
                {
                    "id": bp.track_id,
                    "track_id": a.active_track_id,
                    "class_name": bp.class_name,
                    "category": CLASS_CATEGORY.get(bp.class_name, ("other", 1.0, False))[0],
                    "x": round(a.x, 3),
                    "y": round(a.y, 3),
                    "vx": round(a.vx, 3),
                    "vy": round(a.vy, 3),
                    "speed_mps": round(math.hypot(a.vx, a.vy), 2),
                    "heading_deg": heading_deg,
                    "length_m": length_m,
                    "width_m": width_m,
                    "color": color,
                    "confidence": eff_conf,
                    "occluded": occluded,
                    "yielding": a.yielding,
                    "id_switched": a.id_switched,
                    "trajectory": [[px, py] for px, py in a.history[-20:]],
                    "predicted_path": predicted,
                }
            )
            tr = self._tracks.get(a.active_track_id)
            if tr is not None:
                st = tr.estimate_state(
                    now_s=self.sim_time_s,
                    min_observations=self._pipeline_cfg.thresholds.min_track_observations,
                    max_age_s=self._pipeline_cfg.thresholds.max_track_age_s,
                )
                if st is not None:
                    states.append(st)

        # Evaluate all actor pairs via real RiskEngine
        assessments: List[Dict[str, Any]] = []
        best_risk_state: DigitalTwinRiskState = "NORMAL"
        rank = {"NORMAL": 0, "UNKNOWN": 1, "DEGRADED": 2, "CAUTION": 3, "HIGH_RISK": 4}
        primary_assessment: Optional[Dict[str, Any]] = None
        best_score = -1.0

        for i in range(len(states)):
            for j in range(i + 1, len(states)):
                res = self._risk_engine.assess_pair(
                    states[i],
                    states[j],
                    now_s=self.sim_time_s,
                    zone_event_a=self._zone_events_by_track.get(states[i].track_id),
                    zone_event_b=self._zone_events_by_track.get(states[j].track_id),
                )
                if res is None:
                    continue
                d = res.to_ingest_payload()
                if res.risk_level == "HIGH":
                    st_label: DigitalTwinRiskState = "HIGH_RISK"
                elif res.risk_level == "MEDIUM":
                    st_label = "CAUTION"
                elif res.risk_level == "UNKNOWN":
                    st_label = "DEGRADED"
                else:
                    st_label = "NORMAL"
                d["risk_state"] = st_label
                assessments.append(d)

                score_cmp = res.risk_score if res.risk_score is not None else -0.5
                if rank[st_label] > rank[best_risk_state] or (
                    rank[st_label] == rank[best_risk_state] and score_cmp > best_score
                ):
                    best_risk_state = st_label
                    best_score = score_cmp
                    primary_assessment = d

        # Apply explicit environmental / fault scenarios honestly
        reason_codes: List[str] = []
        if self.spec.camera_failure:
            best_risk_state = "DEGRADED"
            reason_codes.append("CAMERA_FEED_LOST")
        elif self.config.visibility == "NIGHT_LOW_LIGHT":
            best_risk_state = "DEGRADED"
            reason_codes.extend(["UNDEREXPOSED_LOW_LIGHT", "CONFIDENCE_BELOW_THRESHOLD"])
        elif self.config.visibility == "HEAVY_RAIN":
            best_risk_state = "DEGRADED"
            reason_codes.extend(["RAIN_VISIBILITY_DEGRADED", "CONFIDENCE_BELOW_THRESHOLD"])
        if self.spec.occlusion_enabled:
            reason_codes.append("BUS_OCCLUSION_ZONE")
        if self.spec.network_interrupted:
            reason_codes.append("NETWORK_BACKHAUL_OFFLINE_QUEUED")
        if any(a.id_switched for a in self._actors):
            reason_codes.append("TRACK_ID_SWITCH_DETECTED")
            if best_risk_state == "NORMAL":
                best_risk_state = "CAUTION"
        if self.spec.warning_delivery_failure:
            reason_codes.append("ALERT_DELIVERY_CONTROLLER_TIMEOUT")
        if self.spec.worker_recovery_test and 1.6 <= self.sim_time_s <= 3.0:
            best_risk_state = "DEGRADED"
            reason_codes.append("WORKER_RESTART_RECOVERY_WINDOW")

        conflict_detected = best_risk_state == "HIGH_RISK"
        if primary_assessment is not None:
            ttc_s = primary_assessment.get("ttc_seconds")
            pet_s = primary_assessment.get("pet_seconds")
            min_sep = (primary_assessment.get("explanation", {}).get("ttc_details") or {}).get("min_projected_distance_m")
            conf = primary_assessment.get("confidence", 0.0)
            incident_type = (
                _incident_label_for_classes(primary_assessment.get("object_classes", []), self.spec)
                if conflict_detected or best_risk_state in ("CAUTION", "DEGRADED")
                else self.spec.expected_incident_type
            )
            explanation_summary = primary_assessment.get("explanation", {}).get("summary", "")
            reason_codes.extend(
                ["TTC_BELOW_HIGH_THRESHOLD"] if (ttc_s is not None and ttc_s <= self.config.ttc_high_s) else []
            )
            if pet_s is not None and pet_s <= 1.5:
                reason_codes.append("PET_BELOW_HIGH_THRESHOLD")
        else:
            ttc_s = None
            pet_s = None
            min_sep = None
            conf = 0.0 if self.spec.camera_failure else (0.31 if self.config.visibility != "CLEAR_DAY" else 0.9)
            incident_type = self.spec.expected_incident_type
            explanation_summary = (
                "No converging VRU conflict detected at current simulation step."
                if best_risk_state == "NORMAL"
                else self.spec.description
            )

        if self.spec.warning_delivery_failure and conflict_detected:
            alert_status = "Failed"
        elif self.spec.camera_failure or best_risk_state == "DEGRADED":
            alert_status = "Suppressed"
        elif conflict_detected:
            alert_status = "Generated"
        elif best_risk_state == "NORMAL" and self.spec.expected_alert_status == "Suppressed":
            alert_status = "Suppressed"
        else:
            alert_status = "None"

        # Deduplicated event log
        if conflict_detected or best_risk_state == "DEGRADED":
            ekey = f"{self.spec.scenario_id}:{best_risk_state}:{incident_type}"
            last_t = self._last_event_keys.get(ekey)
            if last_t is None or (self.sim_time_s - last_t) >= 3.0:
                self._last_event_keys[ekey] = self.sim_time_s
                self._events.append(
                    {
                        "event_id": f"ev_{uuid.uuid4().hex[:8]}",
                        "run_id": self.run_id,
                        "scenario_id": self.spec.scenario_id,
                        "sim_time_s": self.sim_time_s,
                        "incident_type": incident_type,
                        "risk_state": best_risk_state,
                        "alert_status": alert_status,
                        "ttc_seconds": ttc_s,
                        "pet_seconds": pet_s,
                        "min_separation_m": min_sep,
                        "confidence": conf,
                        "reason_codes": sorted(set(reason_codes)),
                        "track_ids": primary_assessment.get("involved_track_ids", []) if primary_assessment else [],
                        "processing_mode": "SIMULATION",
                    }
                )

        occupied_ids = [
            a["track_id"]
            for a in active_actors_out
            if point_in_polygon((a["x"], a["y"]), self._conflict_zone.polygon)
        ]

        data_source_label = (
            "SUMO simulation (TraCI)"
            if self.backend == "SUMO_TRACI"
            else "SUMO-compatible simulation"
        )

        return {
            "run_id": self.run_id,
            "scenario_id": self.spec.scenario_id,
            "scenario_title": self.spec.title,
            "indian_context": self.spec.indian_context,
            "processing_mode": "SIMULATION",
            "data_source": data_source_label,
            "engine_backend": self.backend,
            "status": self.status,
            "sim_time_s": self.sim_time_s,
            "duration_s": self.config.duration_s,
            "step_count": self.step_count,
            "random_seed": self.config.random_seed,
            "visibility": self.config.visibility,
            "conflict_detected": conflict_detected,
            "incident_type": incident_type,
            "risk_state": best_risk_state,
            "risk_state_label": _format_risk_label(best_risk_state),
            "alert_status": alert_status,
            "ttc_seconds": ttc_s,
            "pet_seconds": pet_s,
            "minimum_separation_m": min_sep,
            "confidence": conf,
            "reason_codes": sorted(set(reason_codes)),
            "explanation": explanation_summary,
            "latency_ms": latency_ms,
            "signal_state": self._signal_state(),
            "conflict_zone": {
                "zone_id": self._conflict_zone.zone_id,
                "polygon": [list(p) for p in self._conflict_zone.polygon],
                "occupied_track_ids": occupied_ids,
            },
            "occlusion_zone": [list(p) for p in occlusion_box] if occlusion_box else None,
            "actors": active_actors_out,
            "assessments": assessments,
            "events": self._events[-20:],
            "config": asdict(self.config),
            "disclaimer": "SIMULATION ONLY — Not live CCTV footage, not real-world crash statistics.",
        }

    def get_state(self) -> Dict[str, Any]:
        return self._last_frame
