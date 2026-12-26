# SURAKSHA-VRU — Realistic 3D Indian Intersection Digital Twin

**Branch:** `feat/realistic-3d-digital-twin-reconstruction` (base `origin/main` `55b50e7`)  
**Scope:** Reconstruct `/dashboard/simulation` (and shared `/dashboard/sandbox` viewport) from primitive untextured blocks into a modular, pooled PBR Indian urban intersection digital twin while preserving all SUMO/TraCI telemetry, TTC/PET math, V2X solar beacons, Supabase persistence, SSR safety (`dynamic(..., { ssr: false })`), and PR #43 model metrics.

## 1. Repository Audit Summary (Pre-Upgrade)
- **Active Frontend:** `suraksha-app/` (Next.js `16.5.3`, React `19.3.1`, Three.js `0.188.0`, Tailwind v4).
- **Root Cause of Flat/Blocky Appearance:** `origin/main`'s `DigitalTwin3D.tsx` (873 lines) used untextured `BoxGeometry` buildings, flat asphalt planes, sphere-on-stick trees, static cylinder pedestrians, and boxy vehicles without PBR maps, wheel rotation, or walk animation, and rebuilt every actor mesh (`disposeGroup(s.actorsGroup)`) on every simulation tick.
- **Coordinate Verification:** Verified directly against `suraksha-app/public/pipeline/digital_twin_telemetry.json` (`t=5.2s`): eastbound traffic (`angle=90°`) occupies `y = -1.6 / -4.8` (`z = +1.6 / +4.8`, LHT south lanes), westbound traffic (`angle=270°`) occupies `y = +1.6 / +4.8` (`z = -1.6 / -4.8`, LHT north lanes), and pedestrians cross northbound/southbound inside the `7.2m` N–S crosswalk corridor (`x ∈ [-3.6, +3.6]`). Stop bars align at `x = -4.35` (eastbound) and `x = +4.35` (westbound).

## 2. Engine Selection & Justification
- **Selected Engine:** **Native Three.js `0.188.0`** (already installed; zero new paid or peer-conflicting dependencies).
- **Why not React Three Fiber:** Avoids React `19.3.1` peer-dependency churn and preserves direct imperative control over `InstancedMesh`, pooled `ActorRig` transforms, `PMREMGenerator` environment maps (wrapped in `try/catch` for software WebGL fallback), `ACESFilmicToneMapping`, dynamic shadow-map tiers, and deterministic GPU resource disposal.
- **Preserved Traffic Backend:** Real **Eclipse SUMO `1.29.0` + TraCI `1.29.0`** replay (`digital_twin_telemetry.json`) and deterministic in-browser `S01`–`S25` engine (`digital-twin-engine.ts`) remain strictly separated from rendering.

## 3. Architecture
```text
Deterministic Simulation State (SUMO 1.29 + TraCI OR S01–S25 Engine)
        │  (position, heading, speed, yielding, occlusion, TTC, PET, riskState)
        ▼
DigitalTwin3D.tsx (dynamic ssr:false, Pooled WebGL + ACESFilmic + PMREM)
  ├── pbr-textures.ts       → Procedural Canvas PBR albedo/bump/roughness/emissive maps & signage
  ├── geometry-batch.ts     → Static world-space BufferGeometryUtils.mergeGeometries batcher
  ├── asset-loader.ts       → GLTFLoader + SkeletonUtils + AnimationMixer + asset-manifest.json
  ├── risk-overlay.ts       → Isolated trajectory, forecast, separation badge & conflict-ring renderer
  ├── indian-environment.ts → Indian urban intersection, shared materials, instanced kerbs, 8 buildings,
  │                           bus shelter, V2X edge unit + dome cam + solar beacons, trees, sky, rain
  └── indian-actors.ts      → Pooled articulated rigs + SharedActorMaterials (neutral pedestrians,
                              motorcycles w/ mirrors + riders, scooters, autos, buses, cars, bicycles, trucks)
        │
        ▼
Live Performance Telemetry (renderer.info → FPS, Frame ms, Draw calls, Triangles, Pooled rigs)
```

## 4. Modified & Added Files
- `suraksha-app/src/components/digital-twin/geometry-batch.ts` *(static draw-call batcher)*
- `suraksha-app/src/components/digital-twin/asset-loader.ts` *(GLTFLoader + SkeletonUtils + AnimationMixer pipeline)*
- `suraksha-app/src/components/digital-twin/risk-overlay.ts` *(isolated overlay & disposal manager)*
- `suraksha-app/public/models/asset-manifest.json` *(asset licensing & provenance manifest)*
- `suraksha-app/src/components/digital-twin/pbr-textures.ts` *(procedural Canvas PBR maps)*
- `suraksha-app/src/components/digital-twin/indian-environment.ts` *(shared building materials + batched static env + V2X edge unit & solar beacons)*
- `suraksha-app/src/components/digital-twin/indian-actors.ts` *(SharedActorMaterials + safe dispose + mirrors + scooter + neutral pedestrians)*
- `suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx` *(honest TTC/risk HUD labels, `SIMULATED CCTV` watermark, AssetLoader & RiskOverlayRenderer)*
- `suraksha-app/src/app/dashboard/simulation/page.tsx` *(`RECORDED SUMO SIMULATION` / `INTERACTIVE SIMULATION` / `Live SUMO Worker: Offline` labels)*
- `cv-engine/tests/test_digital_twin.py` *(added deterministic repeatability & degraded-state tests)*
- `docs/REALISTIC_3D_DIGITAL_TWIN.md` *(updated)*

## 5. 3D Asset Inventory, Licensing & Ethical Representation
All procedural textures, signage, buildings, vegetation, vehicles, and articulated pedestrian rigs are **100% original project-owned HTML5 Canvas + Three.js assets** (zero third-party copyrighted models, zero CDN hotlinks).
- **Ethical Representation:** Pedestrian height/attire/backpack variations are purely deterministic non-demographic silhouettes (`seed % 3`); zero age, gender, identity, or vulnerability inference is performed from appearance.
- **Provenance Separation:** Every view displays `SIMULATION` / `SIMULATION ONLY` and saves exclusively to `simulation_runs` / `simulation_events` (separate from real `risk_events`).
- **Atmosphere Assumption:** Toolbar `Atmosphere` (`Clear Day`, `Morning`, `Evening`, `Night`, `Rain`, `Fog`) alters **visual PBR lighting, sky dome, fog, streetlights, headlight cones, and wet-road roughness only**. Physical sensing degradation (`DEGRADED`) is driven by scenarios `S07`/`S08` or the `Visibility` selector.

## 6. Preserved Views & Upgraded Controls
- **All 7 views preserved on the same simulation state:** `SUMO 3D Iso` (unobstructed south plaza sightline), `Street Crossing`, `Driver / Ego HUD`, `Top-Down SUMO`, `Mumbai CCTV`, `Free Orbit`, and `2.5D SVG`.
- **Upgraded overlays & controls:** `Atmosphere`, `Q: High/Med/Low` quality tiers, `Dist` separation line + badge, `IDs` track labels, `Fullscreen`, live measured `FPS`/`Frame ms`/`Draw calls`/`Tris`/`Pooled`, restored V2X solar flashing beacons & `⚠ PEDESTRIAN AHEAD` (`SIMULATED V2X`) banner.
- **Preserved controls:** `Real SUMO + TraCI Trace` / `Interactive S01–S15`, `S01`–`S25`, `Pause`/`Resume`/`Start`, `Step`, `Stop`, `Reset`, `Save to Supabase`, `Trails`, `Forecast`, `Cones`, `InterSim`, speed/flow/TTC threshold sliders, `Visibility`, `Random Seed`.

## 7. Known Limitations
- Vehicle dynamics are kinematic/SUMO-trajectory-driven (no rigid-body suspension or tyre-slip physics; visual braking pitch-dive is a cue driven by `yielding`).
- Procedural buildings and vehicles prioritize browser performance and recognizability; Draco-compressed Blender GLB assets can drop in later behind the `ActorRig` interface.
- Software/headless WebGL renderers report lower FPS than desktop GPUs; verify live metrics on your target hardware.

## 8. Polish Fixes, Deployment & Rollback
- **Visual QA & Performance Polish (ported cleanly onto PR #46 / `7eeaf77`):**
  1. Split N-S paver walkway into north/south segments (`z = ±16.9`) so the asphalt carriageway and **white zebra crosswalk stripes** are completely unobstructed (`y = 0.052`).
  2. Shrank track label sprites (`1.75×0.47`) and distance badge (`2.3×0.58`), and hid close-up floating badges in `Driver / Ego HUD`.
  3. Moved the `crossing` sign ahead of the speed breaker (`x = -12.2`), reframed `Street Crossing` (`-7.6, 2.3, 8.8`), and aligned `Top-Down SUMO` (`0, 46, 0.08`) horizontally.
  4. Replaced per-bar balcony railings with single balustrade panels and instanced guardrail posts to cut draw calls, and defaulted quality tier to `medium` (user can switch to `high` or `low`).
- **Pre-Polish Production Verification (PR #46, `7eeaf77`):** `0` WebGL errors, `0` console errors, `0` React hydration errors (`dynamic ssr: false`).
- **Production Rollback Points:** `dpl_8X1sDzAUg2XgFkzxHzTdosRWsNwF` (`7eeaf77`) and `dpl_7ip86nPdwFbsYsD5hbE4iBxT3n4L` (`55b50e7`).
