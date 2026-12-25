# 3D Simulation Validation Report — SURAKSHA-VRU

**Date:** 2026-12-25  
**Scope:** Validation of the preserved 3D Digital Twin (`/dashboard/simulation`), TTC Sandbox (`/dashboard/sandbox`), Eclipse SUMO 1.29 + TraCI trace, and `S01`–`S25` Python risk engine.

## Verified Components & Measured Outputs
| Component | Source / Evidence | Measured Output |
|---|---|---|
| Headless Eclipse SUMO + TraCI | `suraksha-app/public/pipeline/digital_twin_telemetry.json` | Eclipse SUMO `1.29.0`, TraCI `1.29.0`, `70` frames, `13` tracks, `12` conflict events |
| Three.js WebGL 3D Scene | `DigitalTwin3D.tsx` + live browser verification | `943×430` `<canvas>`, 6 camera presets (`iso_sumo`, `street_crossing`, `top_down`, `mumbai_cctv`, `driver_hud`, `free_orbit`), `0` console errors |
| Hydration Safety | `suraksha-app/src/lib/digital-twin-engine.ts` | React error `#418` eliminated by removing SSR/client `performance.now()` divergence |
| Scenario Pack (`S01`–`S25`) | `suraksha-app/public/pipeline/sandbox_3d_pack.json` | Reproducible deterministic suite (`seed=42`) |
| Baseline A/B/C vs SURAKSHA-VRU | `suraksha-app/public/pipeline/baseline_comparison.json` | `SIMULATION_BENCHMARK`: Baseline A `F1=0.6061` (`FP=13`), B `0.6250` (`FP=12`), C `0.6667` (`FP=10`), Proposed **`F1=0.8333` (`FP=4`, `FN=0`)** |
| Interactive Quick TTC Explorer | `/dashboard/sandbox` (`formula2d` tab) | Verified live: `12m / 6m/s / 90%` → `2.00s High risk`; `24m / 8m/s` → `3.00s Caution`; `intersect=off` → `Normal`; `40% conf` → `Degraded` |

## Honest Limitations
- Simulation uses lane-based SUMO car-following; India's unstructured lateral filtering and aggressive gap forcing are approximated.
- Synthetic fog/rain/night shaders and bus-occlusion volumes validate **logic**, not real-world camera optical physics.
- `SIMULATION_BENCHMARK` metrics are **NOT** real-world Indian road collision-prediction accuracy or fatality-reduction proof.
- Real-world position error, speed error, TTC error, and PET error against surveyed field CCTV remain `NOT YET MEASURED` until a calibrated roadside pilot is executed.
