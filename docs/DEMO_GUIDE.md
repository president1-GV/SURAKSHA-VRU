# Flagship Demonstration Guide — SURAKASHA-VRU

1. **Acceptance & Evidence Overview:** Open `/dashboard/acceptance` to show the **7 Mandatory Engineering Acceptance Questions** derived from real run `accept_20261225T043156Z` (52/52 tests, SUMO + TraCI executed, identical-seed match verified, downloadable JSON/CSV/HTML + SHA-256 checksums).
2. **Testing Laboratory:** Open `/dashboard/testing` to inspect individual test suites, durations, and statuses (`PASSED`/`FAILED`/`SKIPPED`).
3. **Interactive Digital Twin (SUMO 1.29 + TraCI):** Open `/dashboard/simulation` (`SIMULATION — NOT LIVE ROAD FOOTAGE`), compare safe crossing `S01` / yielding `S03` / parallel `S14` / staggered `S19` / far-lane `S20` against converging conflict `S04`, bus occlusion `S05`, and degraded sensing `S07`/`S11`.
4. **Real Indian Datasets & Fine-Tuned Model:** Open `/dashboard/datasets` (1,049 unique valid IDD images, 12,636 boxes, `INDIAN_ROAD` quarantined for noisy auto-labels), `/dashboard/ai-demo` (real MOTOR 1080p@30fps replay), and `/dashboard/models` (real baseline vs fine-tuned YOLOv8n comparison on 150 held-out test images).
5. **Live Monitoring & Stale Detection:** Open `/dashboard/live` to show honest `DISCONNECTED` / `STALE` badges when no live source is active (never substituting synthetic clips silently).
6. **Re-run Flagship Evidence Suite Live:**
   ```powershell
   python cv-engine\evaluation\run_acceptance_suite.py
   ```
