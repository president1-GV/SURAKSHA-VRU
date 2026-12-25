"""15 reproducible Indian road-crossing scenarios (S01-S15) for SURAKSHA-VRU Digital Twin.

All scenarios represent controlled microsimulation cases — never staged real-world
conflicts or real-world fatality data.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Literal

VisibilityCondition = Literal["CLEAR_DAY", "NIGHT_LOW_LIGHT", "HEAVY_RAIN"]


@dataclass(frozen=True)
class ActorBlueprint:
    track_id: str
    class_name: str  # pedestrian | motorcycle | car | bus | bicycle | auto_rickshaw
    start_x: float
    start_y: float
    vx: float
    vy: float
    spawn_time_s: float = 0.0
    yields_at_x: float | None = None
    yield_duration_s: float = 0.0
    confidence: float = 0.92
    swerve_y_at_x: float | None = None
    swerve_vy: float = 0.0
    id_switch_at_s: float | None = None
    id_switch_to: str | None = None
    direction_flip_at_s: float | None = None
    flip_vx: float = 0.0
    flip_vy: float = 0.0


@dataclass(frozen=True)
class SimulationScenarioSpec:
    scenario_id: str
    title: str
    description: str
    indian_context: str
    expected_incident_type: str
    expected_risk_state: str  # NORMAL | CAUTION | HIGH_RISK | DEGRADED | UNKNOWN
    expected_alert_status: str  # Generated | Suppressed | Failed | None
    visibility: VisibilityCondition = "CLEAR_DAY"
    occlusion_enabled: bool = False
    camera_failure: bool = False
    network_interrupted: bool = False
    warning_delivery_failure: bool = False
    worker_recovery_test: bool = False
    default_duration_s: float = 10.0
    crossing_x_m: float = 28.0
    pedestrian_flow: float = 1.0
    two_wheeler_flow: float = 1.0
    traffic_density: float = 0.5
    vehicle_speed_scale: float = 1.0
    actors: tuple[ActorBlueprint, ...] = field(default_factory=tuple)

    def to_dict(self) -> Dict[str, Any]:
        data = asdict(self)
        data["actors"] = [asdict(a) for a in self.actors]
        return data


SIMULATION_SCENARIOS: List[SimulationScenarioSpec] = [
    SimulationScenarioSpec(
        scenario_id="S01",
        title="S01 — Safe pedestrian crossing",
        description="Pedestrians cross the zebra crossing during a clear gap well ahead of approaching vehicles.",
        indian_context="Signalised urban pedestrian crossing",
        expected_incident_type="No active conflict",
        expected_risk_state="NORMAL",
        expected_alert_status="None",
        default_duration_s=10.0,
        actors=(
            ActorBlueprint("ped_1", "pedestrian", 28.0, -5.0, 0.0, 1.45, spawn_time_s=0.0),
            ActorBlueprint("ped_2", "pedestrian", 29.2, -5.7, 0.0, 1.35, spawn_time_s=0.2),
            ActorBlueprint("car_1", "car", 18.5, -1.8, 0.0, 0.0, spawn_time_s=0.0),
            ActorBlueprint("moto_1", "motorcycle", 19.5, 1.9, 0.0, 0.0, spawn_time_s=0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S02",
        title="S02 — Approaching motorcycle and crossing pedestrian",
        description="A motorcycle approaches the crossing while a pedestrian steps off the south kerb, creating a developing interaction.",
        indian_context="Semi-urban junction without pedestrian phase separation",
        expected_incident_type="Developing crossing interaction",
        expected_risk_state="CAUTION",
        expected_alert_status="None",
        default_duration_s=9.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 0.0, 0.4, 7.6, 0.0, spawn_time_s=0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -6.2, 0.0, 1.35, spawn_time_s=0.0),
            ActorBlueprint("car_1", "car", 48.0, 3.8, -6.5, 0.0, spawn_time_s=0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S03",
        title="S03 — Motorcycle yielding to pedestrian",
        description="Approaching two-wheeler decelerates ahead of the zebra crossing to let a pedestrian cross safely.",
        indian_context="School zone traffic-calmed crossing",
        expected_incident_type="Yielding observed (safe)",
        expected_risk_state="NORMAL",
        expected_alert_status="Suppressed",
        default_duration_s=10.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 2.0, -0.5, 5.0, 0.0, spawn_time_s=0.0, yields_at_x=10.0, yield_duration_s=6.5),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -5.0, 0.0, 1.4, spawn_time_s=0.0),
            ActorBlueprint("auto_1", "auto_rickshaw", -8.0, -3.4, 4.5, 0.0, spawn_time_s=0.0, yields_at_x=8.0, yield_duration_s=6.5),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S04",
        title="S04 — Potential crossing conflict",
        description="A fast-approaching motorcycle and a crossing pedestrian converge on the crosswalk conflict zone, triggering a high-risk TTC/PET warning.",
        indian_context="Urban market crossing with mixed traffic",
        expected_incident_type="Pedestrian–motorcycle conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 9.6, 0.0, spawn_time_s=0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.4, 0.0, 1.55, spawn_time_s=0.0),
            ActorBlueprint("ped_2", "pedestrian", 29.3, -5.1, 0.0, 1.45, spawn_time_s=0.0),
            ActorBlueprint("car_1", "car", 52.0, 3.6, -7.2, 0.0, spawn_time_s=0.0),
            ActorBlueprint("auto_1", "auto_rickshaw", -2.0, -3.6, 6.2, 0.0, spawn_time_s=0.0),
            ActorBlueprint("car_2", "car", 2.0, 3.6, 6.0, 0.0, spawn_time_s=0.5),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S05",
        title="S05 — Pedestrian partially occluded by a bus",
        description="A stopped bus at the kerbside bus stop partially hides a pedestrian stepping onto the crossing into an approaching motorcycle lane.",
        indian_context="Bus-stop adjacent pedestrian crossing",
        expected_incident_type="Occluded pedestrian–two-wheeler conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        occlusion_enabled=True,
        default_duration_s=8.5,
        actors=(
            ActorBlueprint("bus_1", "bus", 20.5, -3.8, 0.0, 0.0, spawn_time_s=0.0, confidence=0.95),
            ActorBlueprint("ped_1", "pedestrian", 27.6, -4.5, 0.0, 1.5, spawn_time_s=0.0, confidence=0.58),
            ActorBlueprint("moto_1", "motorcycle", 5.0, -0.1, 9.4, 0.0, spawn_time_s=0.0, confidence=0.92),
            ActorBlueprint("car_1", "car", 46.0, 3.6, -6.5, 0.0, spawn_time_s=0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S06",
        title="S06 — Dense mixed traffic",
        description="Simultaneous flow of motorcycles, auto-rickshaws, cars, a bus, a bicycle, and clustered pedestrians across the crossing.",
        indian_context="Peak-hour Indian urban arterial junction",
        expected_incident_type="Multi-user crossing conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        traffic_density=0.9,
        default_duration_s=10.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 6.0, 0.2, 8.8, 0.0),
            ActorBlueprint("moto_2", "motorcycle", 2.0, -1.8, 7.2, 0.0),
            ActorBlueprint("auto_1", "auto_rickshaw", -2.0, -3.5, 5.8, 0.0),
            ActorBlueprint("car_1", "car", 50.0, 3.6, -7.0, 0.0),
            ActorBlueprint("car_2", "car", 42.0, 1.6, -6.0, 0.0),
            ActorBlueprint("bus_1", "bus", 60.0, 3.8, -4.8, 0.0),
            ActorBlueprint("bike_1", "bicycle", 8.0, -4.8, 3.5, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.5, 0.0, 1.5),
            ActorBlueprint("ped_2", "pedestrian", 29.0, -5.4, 0.0, 1.4),
            ActorBlueprint("ped_3", "pedestrian", 27.3, 5.2, 0.0, -1.35),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S07",
        title="S07 — Night-time visibility degradation",
        description="Underexposed night-time glare reduces detector confidence below the safe gating threshold, forcing DEGRADED mode.",
        indian_context="Poorly lit highway settlement crossing at night",
        expected_incident_type="Low-visibility degraded sensing",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        visibility="NIGHT_LOW_LIGHT",
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 9.0, 0.0, confidence=0.31),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.2, 0.0, 1.4, confidence=0.28),
            ActorBlueprint("car_1", "car", 48.0, 3.5, -7.5, 0.0, confidence=0.40),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S08",
        title="S08 — Rain and reduced visibility",
        description="Monsoon rain, headlamp reflections, and wet road spray degrade tracking confidence and trigger explicit visibility warnings.",
        indian_context="Monsoon-season urban crossing",
        expected_incident_type="Weather-degraded tracking uncertainty",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        visibility="HEAVY_RAIN",
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 6.0, 0.1, 8.2, 0.0, confidence=0.36),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.4, 0.0, 1.35, confidence=0.34),
            ActorBlueprint("auto_1", "auto_rickshaw", -3.0, -3.3, 5.0, 0.0, confidence=0.52),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S09",
        title="S09 — Multiple pedestrians crossing",
        description="A cluster of five pedestrians crosses simultaneously from both kerbs while a two-wheeler approaches.",
        indian_context="School dismissal / market crowd surge",
        expected_incident_type="Pedestrian cluster–motorcycle conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        default_duration_s=9.0,
        actors=(
            ActorBlueprint("ped_1", "pedestrian", 27.2, -4.2, 0.0, 1.45),
            ActorBlueprint("ped_2", "pedestrian", 28.1, -4.8, 0.0, 1.5),
            ActorBlueprint("ped_3", "pedestrian", 29.0, -4.4, 0.0, 1.4),
            ActorBlueprint("ped_4", "pedestrian", 27.6, 5.2, 0.0, -1.4),
            ActorBlueprint("ped_5", "pedestrian", 28.8, 5.8, 0.0, -1.3),
            ActorBlueprint("moto_1", "motorcycle", 3.0, 0.0, 9.2, 0.0),
            ActorBlueprint("car_1", "car", -8.0, -3.5, 6.0, 0.0, yields_at_x=18.0, yield_duration_s=6.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S10",
        title="S10 — Motorcycle overtaking near crossing",
        description="A motorcycle swerves laterally around a slower auto-rickshaw right before the zebra crossing, entering a crossing pedestrian's path.",
        indian_context="Unlaned overtaking manoeuvre near crosswalk",
        expected_incident_type="Overtaking motorcycle–pedestrian conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        default_duration_s=8.5,
        actors=(
            ActorBlueprint("auto_1", "auto_rickshaw", 8.0, -2.6, 4.2, 0.0),
            ActorBlueprint("moto_1", "motorcycle", 3.0, -2.3, 10.2, 0.0, swerve_y_at_x=12.0, swerve_vy=2.1),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.3, 0.0, 1.55),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S11",
        title="S11 — Camera or sensor failure",
        description="Simulates sudden roadside camera disconnection / blank feed; risk engine halts automated warnings and surfaces DEGRADED sensor fault.",
        indian_context="Field roadside camera power or RTSP failure",
        expected_incident_type="Camera / sensor failure",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        camera_failure=True,
        default_duration_s=6.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 8.5, 0.0, confidence=0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.0, 0.0, 1.4, confidence=0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S12",
        title="S12 — Network interruption",
        description="Local perception continues computing risk, while backend upload/telemetry sync reports network interruption and queues events locally.",
        indian_context="Intermittent cellular backhaul at semi-urban site",
        expected_incident_type="Pedestrian–motorcycle conflict (offline sync)",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        network_interrupted=True,
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 9.5, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.5, 0.0, 1.5),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S13",
        title="S13 — Tracking ID switch",
        description="Simulates ByteTrack losing and reassigning a motorcycle track ID mid-approach to test track-continuity monitoring and caution handling.",
        indian_context="Brief occlusion causing tracker ID reassignment",
        expected_incident_type="Tracking continuity degradation",
        expected_risk_state="CAUTION",
        expected_alert_status="Suppressed",
        default_duration_s=8.5,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 8.5, 0.0, id_switch_at_s=1.8, id_switch_to="moto_99"),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -5.8, 0.0, 1.45),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S14",
        title="S14 — False-positive suppression",
        description="A motorcycle passes rapidly parallel to a pedestrian walking on the sidewalk; proximity alone must NOT trigger a collision warning.",
        indian_context="High pedestrian sidewalk density beside carriageway",
        expected_incident_type="Safe parallel movement (suppressed)",
        expected_risk_state="NORMAL",
        expected_alert_status="Suppressed",
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 2.0, 0.0, 10.5, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 4.0, 4.4, 1.2, 0.0),
            ActorBlueprint("ped_2", "pedestrian", 16.0, -4.6, -1.0, 0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S15",
        title="S15 — Warning delivery failure",
        description="A genuine high-risk pedestrian–motorcycle conflict is detected, while the roadside LED/buzzer alert controller reports a delivery failure.",
        indian_context="ESP32 warning beacon timeout / hardware fault",
        expected_incident_type="Pedestrian–motorcycle conflict (alert fault)",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Failed",
        warning_delivery_failure=True,
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 9.6, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.4, 0.0, 1.55),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S16",
        title="S16 — Sudden pedestrian direction change",
        description="A pedestrian pauses near the kerb, then abruptly turns onto the zebra crossing directly across an approaching motorcycle path.",
        indian_context="Unpredictable mid-block crossing behaviour",
        expected_incident_type="Sudden crossing conflict",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        default_duration_s=8.5,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 2.0, 0.0, 9.4, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 26.5, -4.2, 0.9, 0.0, direction_flip_at_s=1.4, flip_vx=0.0, flip_vy=1.75),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S17",
        title="S17 — Worker restart and recovery",
        description="Simulates a transient worker restart mid-run; verifies clean checkpoint/reset recovery without silent state corruption or fake LIVE status.",
        indian_context="Edge/cloud inference container restart",
        expected_incident_type="Worker recovery verified",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        worker_recovery_test=True,
        default_duration_s=7.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 6.0, 0.0, 7.5, 0.0, confidence=0.88),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.8, 0.0, 1.35, confidence=0.88),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S18",
        title="S18 — Near-miss candidate (low PET)",
        description="A pedestrian clears the crossing moments before a fast motorcycle enters the conflict zone, recording an observed near-miss PET.",
        indian_context="Unprotected arterial zebra crossing",
        expected_incident_type="Near-miss candidate (low PET)",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        default_duration_s=8.5,
        actors=(
            ActorBlueprint("ped_1", "pedestrian", 28.0, -3.5, 0.0, 1.65),
            ActorBlueprint("moto_1", "motorcycle", 0.0, 0.0, 9.8, 0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S19",
        title="S19 — Safe movement resembling a conflict",
        description="Two-wheeler and pedestrian pass near the crossing with staggered arrival timing (>4.5s clearance) — must not fire a false HIGH_RISK alert.",
        indian_context="Busy junction with safe staggered gap",
        expected_incident_type="Safe staggered clearance (suppressed)",
        expected_risk_state="NORMAL",
        expected_alert_status="Suppressed",
        default_duration_s=9.0,
        actors=(
            ActorBlueprint("ped_1", "pedestrian", 28.0, -1.0, 0.0, 1.8),
            ActorBlueprint("moto_1", "motorcycle", -42.0, 0.0, 8.2, 0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S20",
        title="S20 — Safe motorcycle passing at sufficient distance",
        description="A motorcycle passes safely across the far lane while a pedestrian stands waiting on the opposite kerb.",
        indian_context="Multi-lane urban road with clear lateral separation",
        expected_incident_type="Safe passing clearance",
        expected_risk_state="NORMAL",
        expected_alert_status="None",
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 0.0, 3.2, 10.0, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -6.8, 0.0, 0.0),
            ActorBlueprint("car_1", "car", 82.0, -2.0, -7.0, 0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S21",
        title="S21 — Calibration drift",
        description="Simulates gradual homography drift shifting projected road-plane coordinates; flags calibration uncertainty and enters DEGRADED state when drift exceeds tolerance.",
        indian_context="Long-term outdoor roadside mount thermal drift",
        expected_incident_type="Calibration drift detected",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        camera_failure=False,
        default_duration_s=8.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 8.8, 0.0, confidence=0.41),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.4, 0.0, 1.4, confidence=0.40),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S22",
        title="S22 — Camera movement / vibration",
        description="Simulates heavy-truck vibration or accidental pole bump invalidating homography calibration; unsafe metric TTC warnings are suppressed.",
        indian_context="Highway flyover or bus-induced pole vibration",
        expected_incident_type="Camera movement / homography invalidated",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        camera_failure=True,
        default_duration_s=7.0,
        actors=(
            ActorBlueprint("bus_1", "bus", 6.0, -3.5, 9.0, 0.0, confidence=0.35),
            ActorBlueprint("moto_1", "motorcycle", 2.0, 0.5, 8.5, 0.0, confidence=0.28),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.5, 0.0, 1.35, confidence=0.25),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S23",
        title="S23 — Sudden braking near crossing",
        description="An approaching motorcycle brakes hard ahead of the zebra crossing once a pedestrian steps out, transitioning from approaching risk to yielding/safe stop.",
        indian_context="Emergency rider braking at unmarked crossing",
        expected_incident_type="Sudden braking interaction",
        expected_risk_state="CAUTION",
        expected_alert_status="Suppressed",
        default_duration_s=9.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, 0.0, 9.2, 0.0, yields_at_x=19.5, yield_duration_s=6.5),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.2, 0.0, 1.45),
            ActorBlueprint("car_1", "car", -6.0, -3.5, 6.0, 0.0, yields_at_x=16.0, yield_duration_s=7.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S24",
        title="S24 — Multiple simultaneous conflicts",
        description="Two separate two-wheeler–pedestrian conflicts develop simultaneously on opposite lanes of the crosswalk, testing multi-pair tracking and event deduplication.",
        indian_context="Dense evening market intersection",
        expected_incident_type="Multiple simultaneous VRU conflicts",
        expected_risk_state="HIGH_RISK",
        expected_alert_status="Generated",
        traffic_density=0.95,
        default_duration_s=9.0,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 4.0, -1.2, 9.6, 0.0),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.6, 0.0, 1.55),
            ActorBlueprint("moto_2", "motorcycle", 52.0, 2.2, -9.2, 0.0),
            ActorBlueprint("ped_2", "pedestrian", 27.6, 5.2, 0.0, -1.45),
            ActorBlueprint("auto_1", "auto_rickshaw", -4.0, -3.6, 5.5, 0.0),
        ),
    ),
    SimulationScenarioSpec(
        scenario_id="S25",
        title="S25 — Delayed or missing telemetry",
        description="Simulates stale/delayed track observations exceeding max_track_age_s; staleness guard suppresses outdated TTC alerts until fresh data arrives.",
        indian_context="High-latency 4G backhaul or congested edge queue",
        expected_incident_type="Telemetry delay / stale tracks",
        expected_risk_state="DEGRADED",
        expected_alert_status="Suppressed",
        network_interrupted=True,
        default_duration_s=7.5,
        actors=(
            ActorBlueprint("moto_1", "motorcycle", 6.0, 0.0, 8.8, 0.0, confidence=0.38),
            ActorBlueprint("ped_1", "pedestrian", 28.0, -4.4, 0.0, 1.4, confidence=0.36),
        ),
    ),
]


SCENARIO_BY_ID: Dict[str, SimulationScenarioSpec] = {s.scenario_id: s for s in SIMULATION_SCENARIOS}


def get_scenario_spec(scenario_id: str) -> SimulationScenarioSpec:
    spec = SCENARIO_BY_ID.get(scenario_id)
    if spec is None:
        raise ValueError(f"Unknown simulation scenario: {scenario_id}. Expected S01-S25.")
    return spec
