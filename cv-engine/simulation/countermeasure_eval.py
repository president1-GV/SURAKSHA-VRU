"""Multi-seed before/after countermeasure simulation evaluator for Indian roads.

Reuses the real ``SimulationEngine`` and ``cv_engine`` risk pipeline to compare
baseline scenarios against parameterized engineering interventions.

IMPORTANT: Simulated surrogate-metric reductions (e.g., fewer HIGH_RISK steps
or larger minimum TTC) DO NOT guarantee real-world crash or fatality reductions.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional, Sequence

from .engine import SimulationConfig, SimulationEngine


@dataclass(frozen=True)
class CountermeasureSpec:
    id: str
    name: str
    indian_context: str
    vehicle_speed_scale: float = 1.0
    pedestrian_flow: float = 1.0
    ttc_medium_s: float = 4.0
    assumptions: str = ""


COUNTERMEASURE_CATALOG: Dict[str, CountermeasureSpec] = {
    "BASELINE": CountermeasureSpec(
        id="BASELINE",
        name="Baseline (No Intervention)",
        indian_context="Unmodified reference scenario parameters.",
        assumptions="Reference baseline under identical deterministic seeds.",
    ),
    "SPEED_BREAKER_30": CountermeasureSpec(
        id="SPEED_BREAKER_30",
        name="Speed Breaker / Table-Top Crossing",
        indian_context="Common IRC traffic-calming treatment before urban zebra crossings/schools.",
        vehicle_speed_scale=0.68,
        assumptions="Assumes 32% lower approach speed due to physical speed table; does not model brake failure or bypass.",
    ),
    "FLASHING_PED_BEACON": CountermeasureSpec(
        id="FLASHING_PED_BEACON",
        name="Solar Flashing Pedestrian Beacon (RRFB)",
        indian_context="Advance visual warning at unmarked or dusk-lit Indian crossings.",
        vehicle_speed_scale=0.85,
        ttc_medium_s=4.5,
        assumptions="Assumes modest 15% precautionary speed reduction and earlier caution threshold.",
    ),
    "REFUGE_ISLAND_TIMING": CountermeasureSpec(
        id="REFUGE_ISLAND_TIMING",
        name="Pedestrian Refuge Island + Calming",
        indian_context="Divided arterial crossing allowing staged pedestrian gap acceptance.",
        vehicle_speed_scale=0.80,
        pedestrian_flow=1.15,
        assumptions="Models 20% speed reduction and 15% faster staged crossing clearance.",
    ),
}


@dataclass
class InterventionResult:
    countermeasure_id: str
    name: str
    runs: int
    total_high_risk_steps: int
    total_caution_steps: int
    min_ttc_s: Optional[float]
    mean_min_separation_m: Optional[float]
    high_risk_delta_pct_vs_baseline: Optional[float]
    assumptions: str
    disclaimer: str = field(
        default="SIMULATION ONLY — Surrogate metric deltas do NOT guarantee real-world crash reduction."
    )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def evaluate_countermeasures(
    scenario_id: str = "S04",
    seeds: Sequence[int] = (42, 43, 44),
    countermeasure_ids: Optional[Sequence[str]] = None,
    duration_s: float = 8.0,
    dt_s: float = 0.2,
) -> Dict[str, Any]:
    """Compare baseline vs selected countermeasures across identical deterministic seeds."""
    ids = list(countermeasure_ids) if countermeasure_ids else list(COUNTERMEASURE_CATALOG.keys())
    if "BASELINE" not in ids:
        ids.insert(0, "BASELINE")

    results: List[InterventionResult] = []
    baseline_high: Optional[int] = None

    for cid in ids:
        spec = COUNTERMEASURE_CATALOG.get(cid)
        if spec is None:
            raise ValueError(f"Unknown countermeasure_id: {cid}")

        high_steps = 0
        caution_steps = 0
        ttcs: List[float] = []
        seps: List[float] = []

        for seed in seeds:
            cfg = SimulationConfig(
                scenario_id=scenario_id,
                random_seed=int(seed),
                dt_s=dt_s,
                duration_s=duration_s,
                vehicle_speed_scale=spec.vehicle_speed_scale,
                pedestrian_flow=spec.pedestrian_flow,
                ttc_medium_s=spec.ttc_medium_s,
            )
            eng = SimulationEngine(cfg)
            eng.start()
            while eng.status == "running":
                frame = eng.step(1)
                if frame["risk_state"] == "HIGH_RISK":
                    high_steps += 1
                elif frame["risk_state"] == "CAUTION":
                    caution_steps += 1
                if frame.get("ttc_seconds") is not None:
                    ttcs.append(float(frame["ttc_seconds"]))
                if frame.get("minimum_separation_m") is not None:
                    seps.append(float(frame["minimum_separation_m"]))

        if cid == "BASELINE":
            baseline_high = high_steps
            delta_pct: Optional[float] = 0.0
        elif baseline_high is not None and baseline_high > 0:
            delta_pct = round(((high_steps - baseline_high) / baseline_high) * 100.0, 2)
        else:
            delta_pct = None

        results.append(
            InterventionResult(
                countermeasure_id=spec.id,
                name=spec.name,
                runs=len(seeds),
                total_high_risk_steps=high_steps,
                total_caution_steps=caution_steps,
                min_ttc_s=round(min(ttcs), 3) if ttcs else None,
                mean_min_separation_m=round(sum(seps) / len(seps), 3) if seps else None,
                high_risk_delta_pct_vs_baseline=delta_pct,
                assumptions=spec.assumptions,
            )
        )

    return {
        "scenario_id": scenario_id,
        "seeds": list(seeds),
        "processing_mode": "SIMULATION",
        "results": [r.to_dict() for r in results],
        "disclaimer": (
            "SIMULATION ONLY — Repeated deterministic runs compare surrogate conflict exposure "
            "under stated speed assumptions. Does NOT guarantee real-world crash or fatality reduction."
        ),
    }
