# Simulation Validation Report — SURAKSHA-VRU

**Date:** 2026-12-25  
**Scope Label:** **`SIMULATION_BENCHMARK` ONLY** — does NOT prove real-world Indian road performance or accident reduction.

## 1. Architecture & 3D Realism Assessment
- **Traffic Engine:** Real **Eclipse SUMO 1.29.0 + TraCI 1.29.0** (`cv-engine/simulation/sumo/crossing.net.xml`, compiled via `netconvert.exe` with `--offset.disable-normalization=true` and strictly `depart`-sorted mixed Indian routes).
- **3D Renderer:** Procedural **Three.js WebGL** (`suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx`) with metre-accurate dimensions, 6 camera presets (`SUMO 3D Iso`, `Street Crossing`, `Driver / Ego HUD`, `Top-Down SUMO`, `Mumbai CCTV`, `Free Orbit`), dynamic lighting/rain particles, 3D glowing signal cones, Indian green/yellow auto-rickshaws, city bus, motorcycle + rider (single track ID), pedestrians, and InterSim relation overlays.
- **Ground-Truth vs. Prediction Separation:** Simulation state is strictly tagged `SIMULATION`; sensor degradation scenarios (`S07`, `S08`, `S11`, `S13`, `S21`, `S22`, `S25`) explicitly lower confidence or drop frames before feeding `RiskEngine`.
- **Browser Fallback Transparency:** Interactive `S01`–`S25` stepping on static Vercel hosting uses a deterministic TypeScript mirror (`dataSource = 'SUMO-compatible simulation'`); the **Real SUMO + TraCI Trace** mode replays the exported 70-frame headless `sumo.exe` episode (`dataSource = 'SUMO simulation'`).

## 2. Real Headless Eclipse SUMO 1.29.0 + TraCI Execution
- **Frames captured:** `70` (`dt = 0.2 s`, `duration = 14.0 s`)
- **Unique tracks:** `13` (`pedestrian`, `motorcycle`, `auto_rickshaw`, `car`, `bus`, `bicycle`)
- **Conflict events detected via `cv_engine.RiskEngine`:** `12` (including `ped_3` + `moto_2` pedestrian–motorcycle conflict at `t = 6.0 s`, **`TTC = 1.954 s`**)
- **Wall-clock execution time:** `0.787 s`
- **Repeatability:** Identical `S04` runs with `random_seed = 42` matched identically (`acceptance_report.json`: `reproducibility.identical = true`).

## 3. Baseline Comparison (`S01`–`S25` Controlled Benchmark)
Executed by `cv-engine/evaluation/baseline_comparison.py` (`suraksha-app/public/pipeline/baseline_comparison.json`, `exposure_duration_s` across 25 scenarios, `10` ground-truth conflict scenarios):

| Method | TP | FP | FN | Precision | Recall | F1 | False Alerts/hr (sim) | Avg Compute | False-Positive Scenarios |
|---|---|---|---|---|---|---|---|---|---|
| Baseline A — Detection only | 10 | 13 | 0 | `0.4348` | `1.0000` | `0.6061` | `223.9` | `4.44 ms` | S01, S02, S03, S07, S08, S13, S14, S17, S19, S20, S21, S23, S25 |
| Baseline B — Proximity (`<10 m`) | 10 | 12 | 0 | `0.4545` | `1.0000` | `0.6250` | `206.7` | `6.22 ms` | S01, S02, S07, S08, S11, S13, S14, S17, S21, S22, S23, S25 |
| Baseline C — Raw TTC (`≤2.0 s`) | 10 | 10 | 0 | `0.5000` | `1.0000` | `0.6667` | `172.2` | `12.44 ms` | S02, S07, S08, S11, S13, S17, S21, S22, S23, S25 |
| **Proposed SURAKSHA-VRU** | **10** | **4** | **0** | **`0.7143`** | **`1.0000`** | **`0.8333`** | **`68.9`** | **`17.77 ms`** | **S02, S13, S17, S23** |

## 4. Honest Limitations & Tradeoffs
- **Remaining false positives:** `S02` (approaching caution crossing), `S13` (ID switch), `S17` (worker recovery window), and `S23` (sudden braking before stop) still crossed the `HIGH_RISK` threshold during transient approach frames — requires temporal persistence/deceleration modeling.
- **Compute tradeoff:** Proposed engine takes `17.77 ms` per scenario (`~4×` Baseline A) due to pairwise 2D TTC, polygon occupancy PET, and confidence/explanation generation.
- **SUMO modeling gap:** Lane-based car-following approximates India's unstructured sub-lane lateral filtering and informal jaywalking. Not yet calibrated against observed Indian intersection trajectory datasets (e.g., EyeonTraffic / INDRA).
