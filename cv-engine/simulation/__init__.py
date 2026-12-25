"""SURAKSHA-VRU Digital Twin simulation package.

Supports:
1. Real Eclipse SUMO + TraCI microsimulation when ``eclipse-sumo`` / ``traci`` /
   ``sumolib`` are installed (``engine_backend = 'SUMO_TRACI'``).
2. Deterministic SUMO-compatible Python physics engine fallback for portable
   testing and headless environments (``engine_backend = 'PYTHON_PHYSICS_ENGINE'``).

All outputs are strictly tagged ``processing_mode = 'SIMULATION'`` and never
disguised as live camera or CCTV data.
"""

from .scenarios import SIMULATION_SCENARIOS, SimulationScenarioSpec, get_scenario_spec
from .engine import SimulationConfig, SimulationEngine
from .sumo_adapter import check_sumo_availability, run_sumo_traci_episode

__all__ = [
    "SIMULATION_SCENARIOS",
    "SimulationScenarioSpec",
    "get_scenario_spec",
    "SimulationConfig",
    "SimulationEngine",
    "check_sumo_availability",
    "run_sumo_traci_episode",
]
