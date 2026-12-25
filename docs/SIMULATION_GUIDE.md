# Digital Twin Simulation Guide — SURAKASHA-VRU

**Engine:** Eclipse SUMO 1.29 + TraCI (`cv-engine/simulation/sumo_adapter.py`) + Deterministic Python Physics Engine (`cv-engine/simulation/engine.py`) feeding the real `cv_engine` `ObjectTrack` → `ConflictZone` → `RiskEngine` pipeline.

**Clear provenance label:** `SIMULATION — NOT LIVE ROAD FOOTAGE`.

## Scenarios (S01–S20)
- `S01`: Safe pedestrian crossing (`NORMAL`)
- `S02`: Approaching motorcycle and crossing pedestrian (`CAUTION` target; actual kinematics reach `HIGH_RISK`)
- `S03`: Motorcycle yielding to pedestrian (`NORMAL`, `Suppressed` — fixed yield stop `x=10.0m`)
- `S04`: Potential crossing conflict (`HIGH_RISK`, `Generated`)
- `S05`: Pedestrian partially occluded by a bus (`HIGH_RISK`, `Generated`)
- `S06`: Dense mixed traffic (`HIGH_RISK`, `Generated`)
- `S07`: Night-time visibility degradation (`DEGRADED`, `Suppressed`)
- `S08`: Rain and reduced visibility (`DEGRADED`, `Suppressed`)
- `S09`: Multiple pedestrians crossing (`HIGH_RISK`, `Generated`)
- `S10`: Motorcycle overtaking near crossing (`HIGH_RISK`, `Generated`)
- `S11`: Camera or sensor failure (`DEGRADED`, `Suppressed`)
- `S12`: Network interruption (`HIGH_RISK`, offline sync queued)
- `S13`: Tracking ID switch (`moto_1` → `moto_99`, `TRACK_ID_SWITCH_DETECTED`)
- `S14`: False-positive suppression (parallel sidewalk, `NORMAL`)
- `S15`: Warning delivery failure (`HIGH_RISK`, `Failed`)
- `S16`: Sudden pedestrian direction change (`HIGH_RISK`, `Generated`)
- `S17`: Worker restart and recovery (`WORKER_RESTART_RECOVERY_WINDOW`)
- `S18`: Near-miss candidate (low PET, `HIGH_RISK`, `Generated`)
- `S19`: Safe movement resembling a conflict (staggered gap, `NORMAL`)
- `S20`: Safe motorcycle passing at sufficient distance (`NORMAL`)

## Reproducible Run Command
```powershell
python cv-engine\evaluation\run_acceptance_suite.py
```

> **Note:** SUMO lane-based car-following approximates India's unstructured lateral mixing. Night/rain visibility degradation is modeled via sensor confidence gating, not photorealistic weather rendering.
