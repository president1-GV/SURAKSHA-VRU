"""Optional FastAPI service exposing the SURAKSHA-VRU risk engine.

Run: uvicorn api:app --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

from cv_engine import (
    ConflictZoneEvent,
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    TrackObservation,
    check_runtime_capabilities,
)

app = FastAPI(title="SURAKSHA-VRU CV & Risk Engine API", version="1.0.0")
config = PipelineConfig()
engine = RiskEngine(config)


class ObservationIn(BaseModel):
    timestamp_s: float
    x: float
    y: float
    confidence: float = Field(ge=0.0, le=1.0)
    units: str = "meters"
    calibration_status: str = "CALIBRATED"


class TrackIn(BaseModel):
    track_id: str
    raw_label: str
    observations: List[ObservationIn]
    zone_entered_at_s: Optional[float] = None
    zone_exited_at_s: Optional[float] = None


class AnalyzeRequest(BaseModel):
    now_s: float
    processing_mode: str = "SIMULATED"
    tracks: List[TrackIn]


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "suraksha-vru-cv-engine",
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
        for name, c in config.classes.items()
    }


@app.post("/analyze-tracks")
def analyze_tracks(req: AnalyzeRequest):
    engine.config.processing_mode = req.processing_mode
    states = []
    zone_events = {}
    unmapped_labels = []

    for item in req.tracks:
        cls_cfg = config.resolve_canonical_class(item.raw_label)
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
                    calibration_status=obs.calibration_status,  # type: ignore[arg-type]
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
            res = engine.assess_pair(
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
        "unmapped_labels": unmapped_labels,
        "assessments": assessments,
    }
