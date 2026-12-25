# 3D Digital Twin Sandbox Architecture — SURAKASHA-VRU

**Target Route:** `https://suraksha-vru.vercel.app/dashboard/sandbox`  
**3D Engine:** Three.js `^0.188.0` (`OrbitControls`) via shared reusable component `suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx`  
**Authoritative Physics & Risk Service:** `cv-engine/simulation/engine.py` → `ObjectTrack` → `ConflictZone` → `compute_ttc_2d` / `compute_pet` → `RiskEngine`

## Single Source of Truth Data Flow
```text
cv-engine/simulation/scenarios.py (S01–S25 deterministic specs)
  └─ cv-engine/simulation/export_sandbox_3d_pack.py
       ├─ Executes all 25 scenarios through real Python SimulationEngine & RiskEngine
       ├─ Separates `ground_truth` (expected spec) from `predicted` (engine output)
       └─ Outputs suraksha-app/public/pipeline/sandbox_3d_pack.json (1.57 MB raw)
              │
              ▼
/dashboard/sandbox (Next.js 16 + React 19 + Three.js)
  ├─ DigitalTwin3D (6 camera presets, Indian left-hand road, procedural vehicles)
  ├─ Playback Controls (Play/Pause/Step/Reset/Speed/Scrubber/Fullscreen/Overlays)
  ├─ Live Metrics & Explainable Risk Panel (TTC, observed PET, min sep, reason codes)
  ├─ Ground-Truth vs Python Comparison Matrix (all 25 clickable scenarios)
  ├─ Optional Save to Supabase (simulation_runs + simulation_events — separate from REAL)
  └─ Preserved 2D Manual TTC Formula Explorer tab (clearly labelled offline fallback)
```

## Procedural 3D Assets (Zero Copyrighted External Models)
- Pedestrian, Motorcycle, Auto-rickshaw, Bicycle, Car, Bus — built procedurally in `DigitalTwin3D.tsx` using Three.js primitives.
- 6 Camera Presets: `iso_sumo`, `street_crossing`, `top_down`, `mumbai_cctv`, `driver_hud`, `free_orbit`.

## Operating Mode Provenance
- **Mode A:** 3D Digital Twin (`SIMULATED` — active on `/dashboard/sandbox`)
- **Mode B:** Recorded Video (`/dashboard/videos`, `REAL_VIDEO`)
- **Mode C:** Live Camera (`/dashboard/live`, `LIVE_CAMERA`)
- **Mode D:** Offline Demo (`/dashboard/demo`, `DEMO`)
