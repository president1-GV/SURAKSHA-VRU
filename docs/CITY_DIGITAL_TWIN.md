# SURAKSHA-VRU — Next-Generation 3D Indian City Emergency Digital Twin

**Branch:** `feat/3d-city-emergency-digital-twin` (branched cleanly from `main` / `3eb227a`)  
**Scope:** Upgrades `/dashboard/simulation` into a connected multi-block miniature Indian city digital twin demonstrating the complete **9-stage road accident, emergency response, closure, congestion, and recovery lifecycle** while preserving all existing modes (`Real SUMO + TraCI Trace`, `Interactive S01–S25`, `2.5D SVG`).

## 1. Selected Architecture
- **Rendering:** Native **Three.js `0.188.0`** (already installed; `dynamic(..., { ssr: false })`, `ACESFilmicToneMapping`, `PMREMGenerator`, `InstancedMesh` kerbs & guardrail posts, pooled `Map<trackId, ActorRig>`).
- **Simulation Source of Truth (Decoupled from Rendering):**
  - `suraksha-app/src/lib/city-emergency-engine.ts` — deterministic fixed-step (`dt = 0.2s`) physics engine, collision check, TTC/PET, road-network waypoint routing, emergent car-following queues, bypass diversion, and controlled countermeasure evaluator.
  - Preserved: `digital-twin-engine.ts` (`S01`–`S25`) and `digital_twin_telemetry.json` (`Eclipse SUMO 1.29.0 + TraCI 1.29.0`).

## 2. Connected City District & Road Graph
- **Main E–W Arterial:** `y = 0`, 4 lanes (`13.6m` wide), crisp zebra crossing, `SLOW` stencils, speed breakers, tactile yellow ramps, V2X edge unit & solar flashing beacons.
- **North Hospital Access Loop (`y = +26` / Three `z = -26`):** Connects **`CITY HOSPITAL & TRAUMA CENTRE`** (rooftop `H` helipad, glowing red cross, emergency bay) to main arterial via **West Connector (`x = -26`)**.
- **South Market Bypass Road (`y = -26` / Three `z = +26`):** Connected via West/East Connectors (`x = ±26`) for dynamic rerouting during **`FULL_ROAD_CLOSURE`**.
- **Landmarks:** `VIDYA PUBLIC SCHOOL`, `TRAFFIC POLICE CHOWKI`, `SHARMA MEDICAL`, `CHAI & TIFFIN`, `METRO AUTO CARE`, `CITY BAKERY`, `APNA BAZAAR`, modern glass office, residential apartment towers, landscaped City Park with neem trees.

## 3. 9-Stage Accident-to-Recovery Lifecycle
1. `NORMAL_TRAFFIC` → mixed Indian traffic flowing cleanly
2. `DEVELOPING_CONFLICT` → live closing speed, separation, and constant-velocity TTC
3. `COLLISION_OR_AVOIDANCE` → real geometric overlap check (`dist ≤ R1 + R2`) vs braking avoidance
4. `INCIDENT_DETECTED` → non-graphic incident marker & seated safety halo (**no blood / graphic injury**)
5. `EMERGENCY_ALERT` → **SIMULATED 108** notification (never sent to real emergency services)
6. `AMBULANCE_DISPATCH` → `AMB-108-A` & `POL-01` travel connected hospital/police road waypoints with flashing red/blue lightbars
7. `TRAFFIC_OBSTRUCTION` → emergent vehicle queues, congestion heatmap, optional bypass diversion
8. `EMERGENCY_RESPONSE` → temporary orange/white road barriers & safety cones deployed on scene
9. `CLEARANCE_AND_RECOVERY` → barriers lifted, lanes reopened, queue dissipates back to cruise speed

## 4. 12 Synchronized Camera Presets + Interaction
`City Overview`, `SUMO 3D Iso`, `Street`, `Ped POV`, `Driver HUD`, `CCTV`, `Accident`, `Ambulance`, `Congestion`, `Hospital`, `Top-Down`, `Orbit` (+ `2.5D SVG` fallback). Clicking any actor in 3D raycasts and displays live telemetry in the **Selected City Actor** inspector.

## 5. City Scenarios (`E01`–`E06`) & Countermeasure Evaluator
- `E01` Car–Pedestrian Collision → Full 9-Stage Response
- `E02` Motorcycle–Pedestrian Collision → Lane Blockage & Dispatch
- `E03` Bus-Occluded Near-Miss & Avoidance
- `E04` Full Road Closure → Bypass Diversion
- `E05` Ambulance Congestion vs Emergency Green Corridor
- `E06` Monsoon Rain Wet-Braking (`μ = 0.72` dry → `μ = 0.42` wet, documented scalar assumption)

Controlled before-vs-after comparison toggles (`Speed Breaker`, `Signalized Yield`, `30 km/h Limit`, `Green Corridor`) run identical seeds and report simulated deltas honestly (never claimed as proven real-world fatality reductions).

## 6. Asset & Dataset Licensing
- All 3D buildings, vehicles (`motorcycle`, `scooter`, `bicycle`, `auto_rickshaw`, `car`, `suv`, `bus`, `truck`, `ambulance`, `police`), articulated pedestrians, vegetation, signage, and PBR canvas textures are **100% original procedural Three.js / Canvas assets** (zero unlicensed models, zero unreliable CDN hotlinks).
- Existing Indian datasets referenced elsewhere in SURAKSHA-VRU (`IDD_Detection_CPPE5`, `ITD` sample, `MOTOR` clips, `MoRTH 2024`) retain their original documented licenses and are never mislabeled as 3D city geometry or live streams.

## 7. Honest Limitations & Rollback
- 2D kinematic braking & simplified deterministic bypass routing; response times are scaled for interactive demonstration.
- Visual `Atmosphere` lighting presets are separate from physical friction/confidence degradation (`E06` / `S07` / `S08`).
- **Rollback:** Keep production pointing at `dpl_6MyC7ACTqtTtixymF5Rt2h4SRd8U` (`3eb227a`) or `git revert` the merge commit on `main`.
