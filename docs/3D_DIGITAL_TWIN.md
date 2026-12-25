# 3D Digital Twin Architecture — SURAKSHA-VRU

## Overview
The SURAKSHA-VRU Digital Twin pairs **real Eclipse SUMO 1.29.0 + TraCI** microsimulation with an interactive **Three.js WebGL 3D scene** (`suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx`) inside `/dashboard/simulation`.

## Coordinate System
- **Simulation frame (SUMO / Python):** `(x, y)` in metres (`+X` Eastbound carriageway, `+Y` Northbound pedestrian crossing, node `C` at `(40.0, 0.0)` with `--offset.disable-normalization=true`).
- **Three.js frame (Y-up WebGL):** `(x - crossingX, height_y, -y)`.
- Dimensions match real metres: Pedestrian `~1.75 m` tall, Motorcycle `2.1 m`, Auto-rickshaw `2.6 m`, Car `4.35 m`, City Bus `10.2 m`.

## 6 Camera Views (Inspired by Reference Engineering Diagrams)
1. **SUMO 3D Iso** — Urban buildings, trees, footpaths, translucent glowing red/green 3D signal cones hovering over traffic signal heads.
2. **Street Crossing** — Street-level pedestrian zebra crossing view with green/yellow auto-rickshaws, green city bus, motorcycles with riders, and black-and-yellow Indian kerbs.
3. **Driver / Ego HUD** — Dark perspective view positioned behind the approaching motorcycle with `Time to Collision` readout, amber wireframe VRU bounding cylinder, and predicted impact crosshair ring.
4. **Top-Down SUMO** — Overhead orthographic-style view with crisp zebra crosswalks, red/green stop bars, brake/turn indicators, and `≈10m` scale bar.
5. **Mumbai CCTV** — Elevated oblique roadside junction pole angle.
6. **Free Orbit** — Full OrbitControls (drag to orbit, scroll to zoom, right-click to pan) with dynamic Clear Day / Night Low Light / Heavy Rain atmosphere.

## Scientific Overlays
- Trajectory trails (`Trails`), constant-velocity forecast arcs (`Forecast`), 3D traffic signal cones (`Cones`), InterSim relation colors (`Ego` cyan / `Relevant` yellow / `Irrelevant` green), conflict zone polygon, bus occlusion volume (`S05`/`S08`), and predicted impact crosshair.

## Scenario Library (`S01`–`S25`)
25 deterministic, seed-reproducible scenarios (`cv-engine/simulation/scenarios.py` mirrored in `suraksha-app/src/lib/digital-twin-engine.ts`), covering safe crossings, yielding, conflicts, bus occlusion, overtaking, night/rain degradation, ID switches, camera loss, network interruption, false-positive suppression, alert failure, sudden pedestrian flips, worker recovery, calibration drift (`S21`), pole vibration (`S22`), sudden braking (`S23`), simultaneous multi-conflicts (`S24`), and delayed/missing telemetry (`S25`).

## Honest Limitations
- Procedural low-poly Three.js meshes are used (zero external unattributed GLB files).
- Lane-based SUMO car-following approximates India's unstructured lateral mixing.
- Browser-side `S01`–`S25` interactive stepping runs a deterministic TypeScript mirror when no live FastAPI `sumo.exe` worker is attached; the **Real SUMO + TraCI Trace** mode replays verified exported Eclipse SUMO 1.29.0 telemetry.
