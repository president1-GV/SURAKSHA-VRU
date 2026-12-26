# SURAKSHA-VRU — Realistic 3D Indian Intersection Digital Twin

**Branch:** `feat/realistic-3d-digital-twin`  
**Scope:** Upgrade `/dashboard/simulation` from primitive untextured blocks to a realistic, modular, pooled PBR Indian urban intersection digital twin.

## 1. Repository Audit Summary (Pre-Upgrade)
- **Active Frontend:** `suraksha-app/` (Next.js `16.5.3`, React `19.3.1`, Three.js `0.188.0`, Tailwind v4).
- **Root Cause of Block-Based Look:** `DigitalTwin3D.tsx` previously constructed untextured `BoxGeometry` buildings, smooth flat asphalt strips, sphere-on-stick trees, static cylinder pedestrians, and boxy vehicles with **no PBR textures, no skeletal/wheel animation, and no environment reflections**.
- **Performance Bottleneck:** Every state tick called `disposeGroup(s.actorsGroup)` and rebuilt every vehicle/pedestrian mesh from scratch.
- **Foreground Camera Obstruction (Before Screenshot Verified):** In the live baseline screenshot (`iso_sumo` at `(-28, 20, 32)`), the south-west building roof partially occluded the lower foreground of the intersection.
- **Local Tooling Check:** `node.exe` / `npm.ps1` available; `blender` and `sumo` desktop binaries are not installed in this Windows PATH, so high-detail procedural Three.js + Canvas PBR textures were engineered with zero external asset dependencies (and full compatibility with future GLB/Blender models).

## 2. Engine Selection & Justification
- **Selected Engine:** **Native Three.js `0.188.0`** (already installed).
- **Why not React Three Fiber:** Avoids React 19.3.1 peer-dependency churn and keeps imperative control over `InstancedMesh`, pooled `ActorRig` transforms, `PMREMGenerator` environment maps, `ACESFilmicToneMapping`, dynamic shadow-map quality tiers, and deterministic GPU disposal.
- **Preserved Traffic Backend:** Real **Eclipse SUMO `1.29.0` + TraCI `1.29.0`** replay (`digital_twin_telemetry.json`) and deterministic in-browser `S01`–`S25` engine (`digital-twin-engine.ts`) remain completely separated from the rendering layer.

## 3. Architecture
```text
Deterministic Simulation State (SUMO 1.29 + TraCI OR S01–S25 Engine)
        │  (position, heading, speed, yielding, occlusion, TTC, PET, riskState)
        ▼
DigitalTwin3D.tsx (Pooled WebGL Renderer + ACESFilmic + PMREM Env)
  ├── pbr-textures.ts       → Procedural Canvas PBR albedo/bump/roughness/emissive maps & signage
  ├── indian-environment.ts → Indian urban intersection, instanced kerbs, 8 buildings, bus shelter, trees, sky dome, rain streaks
  └── indian-actors.ts      → Pooled articulated rigs (pedestrians, motorcycles + riders, autos, buses, cars, bicycles, trucks)
        │
        ▼
Live Performance Telemetry (renderer.info → FPS, Frame ms, Draw calls, Triangles, Pooled rigs)
```

## 4. Modified & Added Files
- `suraksha-app/src/components/digital-twin/pbr-textures.ts` *(new)*
- `suraksha-app/src/components/digital-twin/indian-environment.ts` *(new)*
- `suraksha-app/src/components/digital-twin/indian-actors.ts` *(new)*
- `suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx` *(upgraded)*
- `suraksha-app/src/app/dashboard/simulation/page.tsx` *(upgraded)*
- `docs/REALISTIC_3D_DIGITAL_TWIN.md` *(new)*

## 5. 3D Asset Inventory & Licensing
All textures, signage, buildings, vegetation, vehicles, and articulated pedestrian rigs are **100% original procedural Three.js + HTML5 Canvas assets** created inside this repository (MIT/project-owned). **Zero third-party copyrighted models, zero unreliable CDN hotlinks.**

| Category | Asset | Details | License |
|---|---|---|---|
| Ground / Road | Asphalt, interlocking pavers, grass verge, scuffed kerbstones | Canvas PBR albedo + bump + rain wet-roughness (`0.86` dry → `0.22` wet) | Original (Project) |
| Infrastructure | Speed breaker + chevrons, `SLOW` stencil, storm drains, tactile crossing ramps, pedestrian guardrails, bus stop shelter, Indian road signs (`STOP`, `School Zone`, `30`, `Crossing`), cantilever LED traffic signals, streetlights | Multi-part procedural meshes; kerbstones batched via `InstancedMesh` | Original (Project) |
| Buildings (8) | Apartments with balconies & Syntex tanks, commercial shops (`SHARMA MEDICAL`, `CHAI & TIFFIN`, `METRO AUTO CARE`, `CITY BAKERY`), glass office, `VIDYA PUBLIC SCHOOL` with compound wall | Recessed window bands, *chajjas*, awnings, parapets, stairwell *mumty*, night emissive window masks | Original (Project) |
| Vegetation (8) | Multi-branch Neem / Rain-tree roadside trees + planted median shrubs/flowers | Tapered bark-textured trunk, 4 diverging branches, 7-cluster irregular leaf canopy | Original (Project) |
| Actors | Articulated pedestrians (adult/school-age/elderly), motorcycles + helmeted riders, bicycles, green-and-yellow Indian auto-rickshaws, BEST/BMTC-inspired buses (`M-14 DADAR STN`), sculpted cars, trucks | Pooled rigs with wheel spin (`v / r`), hip/shoulder walk gait, headlight cones, braking tail LEDs, track ID sprites | Original (Project) |

## 6. Preserved Views & Upgraded Controls
- **All 7 views preserved & unobstructed:** `SUMO 3D Iso` (reframed through the open south plaza so zero building roofs block the crosswalk), `Street Crossing`, `Driver / Ego HUD`, `Top-Down SUMO`, `Mumbai CCTV`, `Free Orbit`, `2.5D SVG` fallback.
- **Added working controls:** `Atmosphere` selector (`Auto Weather`, `Clear Day`, `Morning`, `Evening`, `Night`, `Rain`, `Fog`), `Quality` tier (`High` / `Med` / `Low`), `Fullscreen` toggle, `Dist` distance-indicator line + badge, `IDs` floating track labels, live measured FPS/frame-time/draw-call/triangle HUD.
- **Preserved controls:** `Real SUMO + TraCI Trace` / `Interactive S01–S15`, `S01`–`S25` scenario selector, `Pause`/`Resume`/`Start`, `Step`, `Stop`, `Reset`, `Save to Supabase`, `Trails`, `Forecast`, `Cones`, `InterSim`, speed/flow/TTC threshold sliders, `Visibility`, `Random Seed`.

## 7. Honest Limitations & Weather Assumptions
- The toolbar `Atmosphere` preset alters **visual PBR lighting, sky dome, fog, streetlights, headlight cones, and wet-road roughness only**. Physical detection-confidence degradation (`DEGRADED` state) is triggered by scenarios `S07`/`S08` or the `Visibility` parameter, never silently faked from shaders.
- Procedural buildings and vehicles prioritize smooth browser FPS and Indian recognizability; future photorealistic upgrades can swap in Draco-compressed Blender GLB models behind the same `ActorRig` interface.
- Measured FPS/triangle metrics vary by user GPU; verify live numbers directly in the telemetry strip on `/dashboard/simulation`.
- All simulation TTC/PET outputs are **SIMULATION ONLY** and are kept strictly separate from live camera `risk_events`.

## 8. Build, Verification & Rollback
- **Next.js Build:** `npm run build` compiled `38/38` routes cleanly (`0` errors).
- **Python Test Suite:** `unittest discover -s tests` passed (`59/59` tests in `28.684s`).
- **Live Preview Measured Telemetry (Pass #1, browser pane):**
  - `Q: High` (10–12 active tracks): `FPS: 20.5–27.4`, `Frame: 36.5–48.9 ms`, `Draw calls: 872–921`, `Tris: 38,520–40,168`, `Pooled: 10–12`.
  - `Q: Low` (9 active tracks): `FPS: 22.8`, `Frame: 43.9 ms`, `Draw calls: 448`, `Tris: 17,604`, `Pooled: 9`.
- **Visual QA Fixes Applied After Preview Pass #1:**
  1. Split N-S paver walkway into north/south segments (`z = ±16.9`) so the asphalt carriageway and **white zebra crosswalk stripes** are completely unobstructed (`y = 0.052`).
  2. Shrank track label sprites (`1.75×0.47`) and distance badge (`2.3×0.58`), and hid close-up floating badges in `Driver / Ego HUD` so the HUD stays sleek and legible.
  3. Moved `crossing` sign ahead of the speed breaker (`x = -12.2`), reframed `Street Crossing` (`-7.6, 2.3, 8.8`) for a clean crosswalk sightline, and aligned `Top-Down SUMO` (`0, 46, 0.08`) horizontally.
  4. Replaced per-bar balcony railings with single balustrade panels and instanced guardrail posts to reduce draw calls, and defaulted quality tier to `medium` (user can switch to `high` or `low`).
- **Preview-First Deployment:** Deployed as a Vercel **preview** deployment from branch `feat/realistic-3d-digital-twin` before any production promotion.
- **Known Console Observation:** One pre-existing React hydration error (`#418`) occurred on initial page load outside Three.js; `0` WebGL/Three.js console errors or warnings.
- **Rollback:** Keep production pointing at the previous deployment (`dpl_H7aviyLJPcioSPMh1AHUXeESUz6w`) or `git revert` the merge commit on `main`.
