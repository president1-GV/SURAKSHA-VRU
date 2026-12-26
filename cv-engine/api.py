"""Optional FastAPI service exposing the SURAKSHA-VRU risk engine.

Run: uvicorn api:app --host 0.0.0.0 --port 8000

Environment variables (all optional):
- CV_API_KEY: if set, POST /analyze-tracks requires matching `X-API-Key` header.
- CV_CORS_ORIGINS: comma-separated list of allowed browser origins
  (default: https://suraksha-vru.vercel.app,http://localhost:3000,http://127.0.0.1:3000).
"""

from __future__ import annotations

import hmac
import json
import logging
import math
import os
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from cv_engine import (
    ConflictZoneEvent,
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    TrackObservation,
    check_runtime_capabilities,
)
from cv_engine.demo_scenarios import SCENARIO_CATALOG, run_demo_scenario

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("suraksha.cv_api")

app = FastAPI(title="SURAKSHA-VRU CV & Risk Engine API", version="1.1.0")
base_config = PipelineConfig()

_DEFAULT_ORIGINS = "https://suraksha-vru.vercel.app,http://localhost:3000,http://127.0.0.1:3000"
_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CV_CORS_ORIGINS", _DEFAULT_ORIGINS).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error in CV API: %s", type(exc).__name__)
    return JSONResponse(status_code=500, content={"error": "Internal server error"})


def verify_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")) -> None:
    expected = os.getenv("CV_API_KEY", "").strip()
    env_mode = os.getenv("CV_ENV", "").strip().lower()
    if not expected:
        if env_mode == "production":
            raise HTTPException(
                status_code=503,
                detail="CV_API_KEY must be configured when CV_ENV=production",
            )
        return
    if not x_api_key or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key header")


class ObservationIn(BaseModel):
    timestamp_s: float
    x: float
    y: float
    confidence: float = Field(ge=0.0, le=1.0)
    units: Literal["meters", "pixels"] = "meters"
    calibration_status: Literal["CALIBRATED", "PARTIAL", "UNCALIBRATED_IMAGE_SPACE"] = "CALIBRATED"

    @field_validator("timestamp_s", "x", "y")
    @classmethod
    def must_be_finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("Numeric coordinate/timestamp must be finite")
        return v


class TrackIn(BaseModel):
    track_id: str = Field(min_length=1, max_length=64)
    raw_label: str = Field(min_length=1, max_length=64)
    observations: List[ObservationIn] = Field(max_length=120)
    zone_entered_at_s: Optional[float] = None
    zone_exited_at_s: Optional[float] = None

    @field_validator("zone_entered_at_s", "zone_exited_at_s")
    @classmethod
    def optional_must_be_finite(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and not math.isfinite(v):
            raise ValueError("Zone timestamp must be finite")
        return v


class AnalyzeRequest(BaseModel):
    now_s: float
    processing_mode: Literal["REAL", "SIMULATED", "DEMO"] = "SIMULATED"
    tracks: List[TrackIn] = Field(max_length=100)

    @field_validator("now_s")
    @classmethod
    def now_must_be_finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("now_s must be finite")
        return v


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "suraksha-vru-cv-engine",
        "auth_key_enabled": bool(os.getenv("CV_API_KEY", "").strip()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/status")
def status():
    return check_runtime_capabilities()


@app.get("/config/classes")
def list_classes():
    return {
        name: {
            "detector_labels": list(c.detector_labels),
            "category": c.category,
            "collision_radius_m": c.collision_radius_m,
            "is_vru": c.is_vru,
        }
        for name, c in base_config.classes.items()
    }


@app.post("/analyze-tracks", dependencies=[Depends(verify_api_key)])
def analyze_tracks(req: AnalyzeRequest):
    # Use a per-request PipelineConfig & RiskEngine instance to avoid cross-request mutation
    req_config = PipelineConfig(
        classes=dict(base_config.classes),
        thresholds=base_config.thresholds,
        processing_mode=req.processing_mode,
        active_pair_categories=set(base_config.active_pair_categories),
    )
    req_engine = RiskEngine(req_config)

    states = []
    zone_events = {}
    unmapped_labels = []

    for item in req.tracks:
        cls_cfg = req_config.resolve_canonical_class(item.raw_label)
        if cls_cfg is None:
            unmapped_labels.append(item.raw_label)
            continue
        tr = ObjectTrack(
            track_id=item.track_id,
            canonical_class=cls_cfg.canonical_name,
            category=cls_cfg.category,
            collision_radius_m=cls_cfg.collision_radius_m,
        )
        for obs in item.observations:
            tr.add_observation(
                TrackObservation(
                    timestamp_s=obs.timestamp_s,
                    x=obs.x,
                    y=obs.y,
                    confidence=obs.confidence,
                    units=obs.units,
                    calibration_status=obs.calibration_status,
                )
            )
        st = tr.estimate_state(req.now_s)
        if st is not None:
            states.append(st)
        if item.zone_entered_at_s is not None and item.zone_exited_at_s is not None:
            zone_events[item.track_id] = ConflictZoneEvent(
                track_id=item.track_id,
                entered_at_s=item.zone_entered_at_s,
                exited_at_s=item.zone_exited_at_s,
            )

    assessments = []
    for i in range(len(states)):
        for j in range(i + 1, len(states)):
            res = req_engine.assess_pair(
                states[i],
                states[j],
                now_s=req.now_s,
                zone_event_a=zone_events.get(states[i].track_id),
                zone_event_b=zone_events.get(states[j].track_id),
            )
            if res is not None:
                assessments.append(res.to_ingest_payload())

    return {
        "evaluated_tracks": len(states),
        "processing_mode": req.processing_mode,
        "unmapped_labels": unmapped_labels,
        "assessments": assessments,
    }


@app.get("/api/demo/scenarios")
def list_demo_scenarios():
    return {"processing_mode": "DEMO", "scenarios": SCENARIO_CATALOG}


# --- Digital Twin Simulation Endpoints (S01-S25, SUMO/TraCI + deterministic fallback) ---
from simulation import (  # noqa: E402
    SIMULATION_SCENARIOS,
    SimulationConfig,
    SimulationEngine,
    check_sumo_availability,
    run_sumo_traci_episode,
)

_sim_lock = threading.Lock()
_sumo_run_lock = threading.Lock()
_sim_engine = SimulationEngine(SimulationConfig(scenario_id="S04"))


def _public_sumo_info() -> dict:
    """Return sanitized SUMO capability info without leaking container filesystem paths."""
    raw = check_sumo_availability()
    return {
        "sumo_available": bool(raw.get("sumo_available")),
        "sumo_version": raw.get("sumo_version"),
        "traci_version": raw.get("traci_version"),
        "sumolib_available": bool(raw.get("sumolib_available")),
        "network_ready": bool(raw.get("network_ready")),
        "net_file": Path(raw["net_file"]).name if raw.get("net_file") else None,
        "sumocfg_file": Path(raw["sumocfg_file"]).name if raw.get("sumocfg_file") else None,
        "note": raw.get("note"),
    }


class SimStartRequest(BaseModel):
    scenario_id: str = Field(default="S04", min_length=2, max_length=12)
    random_seed: int = Field(default=42, ge=0, le=999999)
    sim_speed: float = Field(default=1.0, ge=0.25, le=4.0)
    pedestrian_flow: float = Field(default=1.0, ge=0.5, le=2.0)
    two_wheeler_flow: float = Field(default=1.0, ge=0.5, le=2.0)
    traffic_density: float = Field(default=0.5, ge=0.1, le=1.0)
    vehicle_speed_scale: float = Field(default=1.0, ge=0.5, le=1.8)
    crossing_x_m: float = Field(default=28.0, ge=18.0, le=42.0)
    visibility: Literal["CLEAR_DAY", "NIGHT_LOW_LIGHT", "HEAVY_RAIN"] = "CLEAR_DAY"
    ttc_high_s: float = Field(default=2.0, ge=0.5, le=4.0)
    ttc_medium_s: float = Field(default=4.0, ge=1.0, le=6.0)
    duration_s: float = Field(default=8.0, ge=3.0, le=30.0)

    @field_validator(
        "sim_speed",
        "pedestrian_flow",
        "two_wheeler_flow",
        "traffic_density",
        "vehicle_speed_scale",
        "crossing_x_m",
        "ttc_high_s",
        "ttc_medium_s",
        "duration_s",
    )
    @classmethod
    def sim_floats_finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("Simulation numeric parameter must be finite")
        return v


class SimStepRequest(BaseModel):
    steps: int = Field(default=1, ge=1, le=50)


@app.get("/api/simulation/status")
def simulation_status():
    sumo_info = _public_sumo_info()
    with _sim_lock:
        current_run = {
            "run_id": _sim_engine.run_id,
            "scenario_id": _sim_engine.config.scenario_id,
            "status": _sim_engine.status,
            "sim_time_s": _sim_engine.sim_time_s,
            "backend": _sim_engine.backend,
        }
    return {
        "worker_mode": "ONLINE_SUMO_TRACI" if sumo_info["sumo_available"] else "ONLINE_PYTHON_FALLBACK",
        "sumo": sumo_info,
        "current_run": current_run,
    }


@app.get("/api/simulation/scenarios")
def list_simulation_scenarios():
    return {
        "processing_mode": "SIMULATION",
        "sumo": _public_sumo_info(),
        "scenarios": [s.to_dict() for s in SIMULATION_SCENARIOS],
    }


@app.post("/api/simulation/start", dependencies=[Depends(verify_api_key)])
def start_simulation(req: SimStartRequest):
    if req.ttc_medium_s < req.ttc_high_s:
        raise HTTPException(status_code=400, detail="ttc_medium_s must be >= ttc_high_s")
    try:
        cfg = SimulationConfig(
            scenario_id=req.scenario_id,
            random_seed=req.random_seed,
            sim_speed=req.sim_speed,
            pedestrian_flow=req.pedestrian_flow,
            two_wheeler_flow=req.two_wheeler_flow,
            traffic_density=req.traffic_density,
            vehicle_speed_scale=req.vehicle_speed_scale,
            crossing_x_m=req.crossing_x_m,
            visibility=req.visibility,
            ttc_high_s=req.ttc_high_s,
            ttc_medium_s=req.ttc_medium_s,
            duration_s=req.duration_s,
        )
        with _sim_lock:
            _sim_engine.reset(cfg)
            return _sim_engine.start()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/simulation/step", dependencies=[Depends(verify_api_key)])
def step_simulation(req: SimStepRequest):
    with _sim_lock:
        return _sim_engine.step(req.steps)


@app.post("/api/simulation/pause", dependencies=[Depends(verify_api_key)])
def pause_simulation():
    with _sim_lock:
        return _sim_engine.pause()


@app.post("/api/simulation/resume", dependencies=[Depends(verify_api_key)])
def resume_simulation():
    with _sim_lock:
        return _sim_engine.resume()


@app.post("/api/simulation/stop", dependencies=[Depends(verify_api_key)])
def stop_simulation():
    with _sim_lock:
        return _sim_engine.stop()


@app.post("/api/simulation/reset", dependencies=[Depends(verify_api_key)])
def reset_simulation():
    with _sim_lock:
        return _sim_engine.reset(_sim_engine.config)


@app.get("/api/simulation/state")
def get_simulation_state():
    with _sim_lock:
        return _sim_engine.get_state()


@app.post("/api/simulation/run-sumo", dependencies=[Depends(verify_api_key)])
def run_sumo_endpoint(seed: int = 42, duration_s: float = 14.0, dt_s: float = 0.2):
    if not (0 <= seed <= 999999):
        raise HTTPException(status_code=400, detail="seed must be between 0 and 999999")
    if not math.isfinite(duration_s) or not (2.0 <= duration_s <= 40.0):
        raise HTTPException(status_code=400, detail="duration_s must be a finite number between 2 and 40 seconds")
    if not math.isfinite(dt_s) or not (0.1 <= dt_s <= 1.0):
        raise HTTPException(status_code=400, detail="dt_s must be a finite number between 0.1 and 1.0 seconds")
    if not _sumo_run_lock.acquire(blocking=False):
        raise HTTPException(
            status_code=429,
            detail="Another SUMO TraCI episode is currently running on this worker. Try again shortly.",
        )
    try:
        return run_sumo_traci_episode(seed=seed, duration_s=duration_s, dt_s=dt_s)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("SUMO TraCI run failed: %s", type(exc).__name__)
        raise HTTPException(status_code=500, detail="SUMO simulation failed") from exc
    finally:
        _sumo_run_lock.release()


# --- Ground-Truth Conflict Evaluation & Acceptance Endpoints ---
from evaluation import GroundTruthConflict, PredictedConflict, evaluate_conflicts  # noqa: E402


class GtConflictIn(BaseModel):
    event_id: str = Field(min_length=1, max_length=64)
    scenario_id: str = Field(min_length=1, max_length=64)
    start_time_s: float
    end_time_s: float
    x_m: Optional[float] = None
    y_m: Optional[float] = None
    event_class: str = "pedestrian_two_wheeler_conflict"
    source_type: Literal["SIMULATION", "REAL_ANNOTATED"] = "SIMULATION"

    @field_validator("start_time_s", "end_time_s", "x_m", "y_m")
    @classmethod
    def gt_floats_finite(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and not math.isfinite(v):
            raise ValueError("Conflict coordinate/timestamp must be finite")
        return v


class PredConflictIn(BaseModel):
    event_id: str = Field(min_length=1, max_length=64)
    scenario_id: str = Field(min_length=1, max_length=64)
    detected_time_s: float
    risk_state: Literal["NORMAL", "CAUTION", "HIGH_RISK", "DEGRADED", "UNKNOWN", "HIGH", "MEDIUM", "LOW"]
    x_m: Optional[float] = None
    y_m: Optional[float] = None
    event_class: str = "pedestrian_two_wheeler_conflict"
    source_type: Literal["SIMULATION", "REAL_ANNOTATED"] = "SIMULATION"

    @field_validator("detected_time_s", "x_m", "y_m")
    @classmethod
    def pred_floats_finite(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and not math.isfinite(v):
            raise ValueError("Prediction coordinate/timestamp must be finite")
        return v


class ConflictEvalRequest(BaseModel):
    exposure_duration_s: float = Field(gt=0.0, le=86400.0)
    time_tolerance_s: float = Field(default=1.5, ge=0.0, le=10.0)
    spatial_tolerance_m: Optional[float] = Field(default=6.0, ge=0.0, le=50.0)
    ground_truth: List[GtConflictIn] = Field(max_length=500)
    predictions: List[PredConflictIn] = Field(max_length=1000)


@app.post("/api/evaluation/conflicts", dependencies=[Depends(verify_api_key)])
def evaluate_conflicts_endpoint(req: ConflictEvalRequest):
    gt = [GroundTruthConflict(**item.model_dump()) for item in req.ground_truth]
    preds = [PredictedConflict(**item.model_dump()) for item in req.predictions]
    return evaluate_conflicts(
        gt,
        preds,
        exposure_duration_s=req.exposure_duration_s,
        time_tolerance_s=req.time_tolerance_s,
        spatial_tolerance_m=req.spatial_tolerance_m,
    ).to_dict()


@app.get("/api/acceptance/latest")
def get_latest_acceptance_report():
    report_path = (
        Path(__file__).resolve().parent.parent
        / "suraksha-app"
        / "public"
        / "pipeline"
        / "acceptance_report.json"
    )
    if not report_path.is_file():
        raise HTTPException(status_code=404, detail="Acceptance report not generated yet. Run evaluation/run_acceptance_suite.py")
    return json.loads(report_path.read_text(encoding="utf-8"))


@app.get("/api/testing/latest")
def get_latest_test_report():
    report_path = (
        Path(__file__).resolve().parent.parent
        / "suraksha-app"
        / "public"
        / "pipeline"
        / "test_report.json"
    )
    if not report_path.is_file():
        raise HTTPException(status_code=404, detail="Test report not generated yet. Run evaluation/run_acceptance_suite.py")
    return json.loads(report_path.read_text(encoding="utf-8"))


@app.get("/api/datasets/registry")
def get_dataset_registry():
    import json
    from pathlib import Path

    reg_path = Path(__file__).resolve().parent / "datasets" / "registry.json"
    if not reg_path.is_file():
        raise HTTPException(status_code=404, detail="Dataset registry not found")
    return json.loads(reg_path.read_text(encoding="utf-8"))


class DemoRunRequest(BaseModel):
    scenario_id: str = Field(default="demo_4_critical", min_length=1, max_length=64)


@app.post("/api/demo/run", dependencies=[Depends(verify_api_key)])
def run_demo(req: DemoRunRequest):
    try:
        return run_demo_scenario(req.scenario_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/infer-image", dependencies=[Depends(verify_api_key)])
async def infer_image(request: Request, conf: float = 0.25):
    """Run real trained YOLO inference on an uploaded image (<= 8 MB JPEG/PNG/WEBP)."""
    from pathlib import Path
    import tempfile
    import time

    if not (0.05 <= conf <= 0.95):
        raise HTTPException(status_code=400, detail="conf must be between 0.05 and 0.95")

    body = await request.body()
    if not body or len(body) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image payload must be between 1 byte and 8 MB")

    ct = (request.headers.get("content-type") or "").lower()
    if not any(x in ct for x in ("image/jpeg", "image/png", "image/webp")):
        raise HTTPException(status_code=415, detail="Unsupported Content-Type; send image/jpeg, image/png, or image/webp")

    root = Path(__file__).resolve().parents[1]
    weights = root / "models" / "trained" / "suraksha_vru_yolov8n_50ep_gpu.pt"
    infer_imgsz = 512
    if not weights.is_file():
        weights = root / "models" / "trained" / "suraksha_vru_yolov8n.pt"
        infer_imgsz = 320
    if not weights.is_file():
        weights = root / "models" / "pretrained" / "yolov8n.pt"
    if not weights.is_file():
        raise HTTPException(status_code=503, detail="No trained YOLO weights found on worker")

    try:
        from PIL import Image
        import io
        from ultralytics import YOLO  # type: ignore

        with Image.open(io.BytesIO(body)) as im:
            w, h = im.size
            rgb = im.convert("RGB")
            model = YOLO(str(weights))
            t0 = time.perf_counter()
            res = model.predict(rgb, imgsz=infer_imgsz, conf=conf, verbose=False)
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        dets = []
        if res and res[0].boxes is not None:
            b = res[0].boxes
            for xyxy, cidx, cf in zip(b.xyxy.tolist(), b.cls.tolist(), b.conf.tolist()):
                x1, y1, x2, y2 = xyxy
                dets.append({
                    "class_id": int(cidx),
                    "class_name": str(model.names.get(int(cidx), cidx)),
                    "confidence": round(float(cf), 3),
                    "x": round(max(0.0, x1) / w, 4),
                    "y": round(max(0.0, y1) / h, 4),
                    "w": round(max(0.0, x2 - x1) / w, 4),
                    "h": round(max(0.0, y2 - y1) / h, 4),
                })
        return {
            "model_version": weights.name,
            "width": w,
            "height": h,
            "conf_threshold": conf,
            "latency_ms": latency_ms,
            "detection_count": len(dets),
            "detections": dets,
        }
    except Exception as exc:
        logger.exception("Image inference failed: %s", type(exc).__name__)
        raise HTTPException(status_code=500, detail="Inference failed on provided image") from exc


@app.get("/api/models")
def list_models():
    caps = check_runtime_capabilities()
    return {
        "models": [
            {
                "name": "RoadSafetyOrchestrator + TTC/PET Risk Engine",
                "version": "1.1.0-draft",
                "status": "ONLINE",
                "license": "Project source",
                "metrics": {
                    "precision": "NOT YET EVALUATED",
                    "recall": "NOT YET EVALUATED",
                    "f1": "NOT YET EVALUATED",
                    "mAP@50": "NOT YET EVALUATED",
                    "IDF1": "NOT YET EVALUATED",
                    "HOTA": "NOT YET EVALUATED",
                    "ADE": "NOT YET EVALUATED",
                    "FDE": "NOT YET EVALUATED",
                    "false_alert_rate": "NOT YET EVALUATED",
                },
            },
            {
                "name": "YOLO Object Detector (configurable)",
                "version": "NOT_CONFIGURED",
                "status": "ONLINE" if caps["video_inference_ready"] else "NOT CONFIGURED",
                "license": "Verify ITD v1.2 (CC BY-NC 4.0) / Ultralytics (AGPL-3.0 or commercial)",
                "metrics": {
                    "precision": "NOT YET EVALUATED",
                    "recall": "NOT YET EVALUATED",
                    "mAP@50": "NOT YET EVALUATED",
                },
            },
        ],
        "runtime_capabilities": caps,
    }
