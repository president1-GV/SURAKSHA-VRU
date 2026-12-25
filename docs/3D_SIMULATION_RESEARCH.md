# 3D Simulation Research & Architecture Notes — SURAKSHA-VRU

**Date:** 2026-12-25

## Authoritative Technical References
1. **Three.js Documentation** — WebGL rendering, lighting, instancing, shadows, camera presets, and resource disposal (`https://threejs.org/docs/`).
2. **Eclipse SUMO & TraCI (v1.29.0)** — Microscopic traffic simulation, road network compilation, vehicle types (`vType`), and Python TraCI state stepping (`https://sumo.dlr.de/docs/`).
3. **FHWA Surrogate Safety Assessment Model (SSAM)** — Foundational definitions of Time-to-Collision (TTC) and Post-Encroachment Time (PET) for crossing conflicts (`https://www.fhwa.dot.gov/publications/research/safety/08051/`).
4. **Integrated VISSIM–SSAM Indian Crossing Study (2024)** — DOI `10.1016/j.cstp.2024.101153`; urban Indian crossing surrogate safety framing.
5. **IDD-PeD (IIIT Hyderabad)** — Pedestrian intention & trajectory prediction under unstructured Indian traffic and occlusion (`https://cvit.iiit.ac.in/research/projects/cvit-projects/iddped`).
6. **ByteTrack (ECCV 2022)** — Multi-object tracking association (`https://arxiv.org/abs/2110.06864`).

## Architectural Choices in SURAKSHA-VRU
- **Physics & Telemetry Source:** Real headless Eclipse SUMO 1.29.0 + TraCI trace (`digital_twin_telemetry.json`: `70` frames, `13` tracks, `12` conflicts) paired with deterministic Python scenario engine (`cv-engine/simulation/scenarios.py`, `S01`–`S25`).
- **Rendering Layer:** Lazy-loaded Three.js WebGL component (`suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx`) with `ssr: false` dynamic import to prevent Next.js hydration mismatches and keep main dashboard bundle lean.
- **Google Flow / Media Tools Note:** Visual-generation tools such as Google Flow (`https://labs.google/flow/about`) are suitable only for reference moodboards/demo visuals — **never** as a substitute for the interactive, physics-driven Three.js + SUMO simulation engine. No generated video is disguised as simulation output.
- **Ground-Truth Separation:** Simulation overlays explicitly distinguish simulated positions, tracks, predicted trajectories, conflict zones, and ground-truth labels, and never claim simulated outcomes are real Indian road crash reductions.
