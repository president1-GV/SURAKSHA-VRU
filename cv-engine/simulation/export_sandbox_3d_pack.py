"""Export authoritative Python-computed 3D Digital Twin pack for /dashboard/sandbox.

Executes all 25 deterministic scenarios (S01-S25) through the real SURAKSHA-VRU
``SimulationEngine`` -> ``ObjectTrack`` -> ``ConflictZone`` -> ``compute_ttc_2d``
/ ``compute_pet`` -> ``RiskEngine`` pipeline.

Explicitly separates:
- ``ground_truth``: independent scenario specification & expected outcome
- ``predicted``: actual Python RiskEngine telemetry computed frame-by-frame

Run: python cv-engine/simulation/export_sandbox_3d_pack.py
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

CV_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = CV_ROOT.parent
if str(CV_ROOT) not in sys.path:
    sys.path.insert(0, str(CV_ROOT))

from simulation import SIMULATION_SCENARIOS, SimulationConfig, SimulationEngine  # noqa: E402


def _git_commit() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=str(REPO_ROOT),
            text=True,
            timeout=5,
            stderr=subprocess.DEVNULL,
        ).strip()
    except Exception:
        return "unknown"


def _risk_matches(expected: str, actual: str) -> bool:
    if expected == actual:
        return True
    # Honest soft equivalence for scenarios where physical conflict occurs after restart/ID-switch
    return False


def build_pack(seed: int = 42, dt_s: float = 0.25) -> Dict[str, Any]:
    t_all = time.perf_counter()
    scenarios_out: List[Dict[str, Any]] = []
    pass_count = 0
    rank = {"NORMAL": 0, "UNKNOWN": 1, "DEGRADED": 2, "CAUTION": 3, "HIGH_RISK": 4}

    for spec in SIMULATION_SCENARIOS:
        cfg = SimulationConfig(
            scenario_id=spec.scenario_id,
            random_seed=seed,
            dt_s=dt_s,
            duration_s=spec.default_duration_s,
            crossing_x_m=spec.crossing_x_m,
            visibility=spec.visibility,
        )
        eng = SimulationEngine(cfg, backend="PYTHON_PHYSICS_ENGINE")
        eng.start()

        frames: List[Dict[str, Any]] = []
        highest_state = "NORMAL"
        min_ttc: float | None = None
        min_pet: float | None = None
        min_sep: float | None = None
        total_latency_ms = 0.0
        alert_statuses: set[str] = set()
        reason_codes: set[str] = set()
        n_steps = int(spec.default_duration_s / dt_s)

        for _ in range(n_steps):
            fr = eng.step(1)
            total_latency_ms += float(fr["latency_ms"])
            st = fr["risk_state"]
            if rank.get(st, 0) > rank.get(highest_state, 0):
                highest_state = st
            if fr["ttc_seconds"] is not None:
                min_ttc = fr["ttc_seconds"] if min_ttc is None else min(min_ttc, fr["ttc_seconds"])
            if fr["pet_seconds"] is not None:
                min_pet = fr["pet_seconds"] if min_pet is None else min(min_pet, fr["pet_seconds"])
            if fr["minimum_separation_m"] is not None:
                min_sep = (
                    fr["minimum_separation_m"]
                    if min_sep is None
                    else min(min_sep, fr["minimum_separation_m"])
                )
            if fr["alert_status"] != "None":
                alert_statuses.add(fr["alert_status"])
            reason_codes.update(fr["reason_codes"])

            frames.append(
                {
                    "sim_time_s": fr["sim_time_s"],
                    "signal_ew_phase": fr["signal_state"]["ew_phase"],
                    "risk_state": fr["risk_state"],
                    "conflict_detected": fr["conflict_detected"],
                    "incident_type": fr["incident_type"],
                    "alert_status": fr["alert_status"],
                    "ttc_seconds": fr["ttc_seconds"],
                    "pet_seconds": fr["pet_seconds"],
                    "minimum_separation_m": fr["minimum_separation_m"],
                    "confidence": fr["confidence"],
                    "reason_codes": fr["reason_codes"],
                    "explanation": fr["explanation"],
                    "latency_ms": fr["latency_ms"],
                    "occupied_track_ids": fr["conflict_zone"]["occupied_track_ids"],
                    "actors": [
                        {
                            "track_id": a["track_id"],
                            "class_name": a["class_name"],
                            "x": a["x"],
                            "y": a["y"],
                            "heading_deg": a["heading_deg"],
                            "speed_mps": a["speed_mps"],
                            "confidence": a["confidence"],
                            "occluded": a["occluded"],
                            "yielding": a["yielding"],
                            "trajectory": a["trajectory"][-8:],
                            "predicted_path": a["predicted_path"],
                        }
                        for a in fr["actors"]
                    ],
                }
            )

        matched = _risk_matches(spec.expected_risk_state, highest_state)
        if matched:
            pass_count += 1

        scenarios_out.append(
            {
                "scenario_id": spec.scenario_id,
                "title": spec.title,
                "description": spec.description,
                "indian_context": spec.indian_context,
                "visibility": spec.visibility,
                "occlusion_enabled": spec.occlusion_enabled,
                "camera_failure": spec.camera_failure,
                "crossing_x_m": spec.crossing_x_m,
                "duration_s": spec.default_duration_s,
                "ground_truth": {
                    "expected_incident_type": spec.expected_incident_type,
                    "expected_risk_state": spec.expected_risk_state,
                    "expected_alert_status": spec.expected_alert_status,
                    "source": "SIMULATION_SPEC",
                },
                "predicted": {
                    "engine_backend": "PYTHON_PHYSICS_ENGINE",
                    "risk_engine_version": "1.1.0-digital-twin",
                    "actual_highest_risk_state": highest_state,
                    "min_ttc_s": min_ttc,
                    "min_observed_pet_s": min_pet,
                    "min_separation_m": min_sep,
                    "alert_statuses_seen": sorted(alert_statuses),
                    "reason_codes": sorted(reason_codes),
                    "avg_latency_ms": round(total_latency_ms / max(1, len(frames)), 3),
                    "matches_expected": matched,
                },
                "events": frames[-1]["reason_codes"] and eng.get_state().get("events", []),
                "frames": frames,
            }
        )

    out = {
        "schema_version": "1.0.0",
        "processing_mode": "SIMULATED",
        "authoritative_engine": "cv-engine/simulation/engine.py + cv_engine/risk_engine.py",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "git_commit": _git_commit(),
        "random_seed": seed,
        "dt_s": dt_s,
        "scenario_count": len(scenarios_out),
        "exact_expected_match_count": pass_count,
        "total_compute_ms": round((time.perf_counter() - t_all) * 1000.0, 2),
        "disclaimer": (
            "SIMULATED — Authoritative Python RiskEngine telemetry computed offline. "
            "NOT live camera footage, NOT real-world crash statistics."
        ),
        "scenarios": scenarios_out,
    }
    return out


def main() -> int:
    pack = build_pack(seed=42, dt_s=0.25)
    out_path = REPO_ROOT / "suraksha-app" / "public" / "pipeline" / "sandbox_3d_pack.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    # Compact JSON so the 25-scenario 3D pack stays lightweight over HTTP
    out_path.write_text(json.dumps(pack, separators=(",", ":")), encoding="utf-8")
    size_kb = round(out_path.stat().st_size / 1024.0, 1)
    print(
        json.dumps(
            {
                "output": str(out_path),
                "size_kb": size_kb,
                "scenario_count": pack["scenario_count"],
                "exact_expected_match_count": pack["exact_expected_match_count"],
                "total_compute_ms": pack["total_compute_ms"],
                "mismatches": [
                    {
                        "id": s["scenario_id"],
                        "expected": s["ground_truth"]["expected_risk_state"],
                        "actual": s["predicted"]["actual_highest_risk_state"],
                    }
                    for s in pack["scenarios"]
                    if not s["predicted"]["matches_expected"]
                ],
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
