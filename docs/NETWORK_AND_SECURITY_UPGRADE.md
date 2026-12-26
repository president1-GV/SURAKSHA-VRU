# SURAKSHA-VRU — City-Scale Road-Network Traffic, Dataset Provenance & Security Upgrade

**Branch:** `feat/network-traffic-and-security-upgrade` (from `main` / `cff86ba`)

## 1. Root Cause of the Empty-Secondary-Road Bug
- **Previous Code (`city-emergency-engine.ts`):** All 10 background vehicles were hardcoded strictly along the single E–W arterial (`laneY = -1.6, -4.2, 1.8, 3.6, 5.1`). Secondary roads (`North Hospital Loop`, `South Market Bypass`, `West/East Connectors`) had **zero road-graph edges, zero OD spawn points, and zero routing**.
- **Permanent Fix (`suraksha-app/src/lib/city-road-network.ts`):**
  - Replaced hardcoded lanes with an authoritative **13-node, 18-bidirectional-edge (36 directed lane flows)** connected city road graph (`x ∈ [-52, +52]`, `y ∈ [-26, +26]`).
  - Added **real Dijkstra shortest-path routing** (`findShortestRoute`) respecting closed edges and vehicle-class permissions.
  - Added **Origin–Destination demand generator** (`generateNetworkTrafficPlan`) across 8 presets (`Low`, `Normal`, `High`, `Peak Hour`, `Heavy Congestion`, `Festival`, `Emergency`, `Custom`). Phase 1 guarantees every open secondary road receives active demand; Phase 2 scales bidirectional flow by edge capacity.
  - Enforced **strict Indian Left-Hand Traffic (LHT)** lateral lane offset (`[-uy, +ux] * laneOffsetM`) for every directed edge.
  - Aligned **rendered 3D asphalt geometry 1:1** with the graph (`indian-environment.ts`), adding `Far-West Service Rd`, `Far-East Ring Rd`, extended North/South corridors, and SE Petrol Station.

## 2. Dataset-to-Simulation Provenance (`dataset-replay-catalog.ts`)
- Clearly labels every dataset (`REAL_DATA_REPLAY`, `DATASET_DERIVED`, `HYBRID`, `SYNTHETIC`, `LIVE_INPUT`).
- Image-only datasets (`IDD_Detection_CPPE5`, `ITD` sample) and aggregate stats (`MoRTH 2024`) honestly explain they **cannot** be replayed as measured temporal trajectories; `IDD_Detection_CPPE5` informs Indian mixed-traffic class weights only.
- Live camera worker remains honestly marked `OFFLINE` when unattached.

## 3. Viewport Controls (`Normal` / `Maximized` / `Minimized` / `Fullscreen`)
- Added **Minimize** (collapses canvas into a slim bar while preserving live simulation state, time, actors, and active road count), **Maximize** (`fixed inset-0 z-50`, `Escape` exits cleanly), **Restore**, and **Native Fullscreen** (with graceful CSS fallback if Fullscreen API fails).
- `ResizeObserver` immediately updates WebGL aspect ratio & projection matrix; `Follow Actor` camera mode added; `Ultra` quality tier added (`4096×4096` shadow map).

## 4. Weather Physics Coupling (`WEATHER_PHYSICS`)
8 presets (`Clear Day`, `Overcast`, `Dawn`, `Dusk`, `Night`, `Rain`, `Heavy Rain`, `Fog`) drive BOTH PBR atmosphere AND documented scalar simulation parameters: friction `μ` (`0.72` → `0.32`), cruise speed factor (`100%` → `58%`), visibility (`180m` → `28m`), reaction time (`0.90s` → `1.45s`), and detector uncertainty (`0.05` → `0.44`).

## 5. Defensive Security Audit Results
| Check | Scope | Result |
|---|---|---|
| Hardcoded secrets (`sbp_`, `sb_secret_`, `eyJhbGciOi`) | Entire repo & history check | **0 real token matches** (only documentation/CI regex rules). Owner rotation of any key previously pasted in chat remains documented in `docs/OWNER_ACTION_RUNBOOK.md`. |
| `SERVICE_ROLE` / `eval` / `dangerouslySetInnerHTML` | `suraksha-app/src/**` | **0 matches**. |
| `innerHTML` usage | `DigitalTwin3D.tsx:241` | Replaced `el.innerHTML = ''` with `el.replaceChildren()` for clean DOM hygiene. |
| Security HTTP headers | `suraksha-app/next.config.ts` | Verified `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`, `CSP frame-ancestors 'none'`. |
| API Auth & Rate Limiting | `/api/cv/analyze` | Verified Supabase `getClaims()` JWT check, per-user rate limit (`30 req/min`), SSRF host blocklist (`169.254.169.254`, `metadata.google.internal`), content-type & `256 KB` body size validation, timeout. |
| Supabase Migrations & RLS | `supabase/migrations/` (6 migrations) | Verified non-destructive; RLS + multi-tenant org policies preserved. |
| Dependency vulnerabilities | `suraksha-app/package.json` | No new npm packages introduced; zero peer-dependency churn. |

## 6. Automated Regression Tests
Run via `verify_city_network.mjs`:
1. Road-graph connectivity (`verifyGraphConnectivity`) → all 13 nodes reachable from `MA0`.
2. Empty-road regression test (`normal` demand = 28 vehicles) → **18/18 open roads active** (100% of secondary roads carry real vehicles!).
3. Indian Left-Hand Traffic (LHT) offset test → verified eastbound `y < 0` (left), westbound `y > 0` (left).
4. Road-closure Dijkstra rerouting → closing `E_MA_12` routes `MA0 → MA4` cleanly via North Hospital Loop / South Market Bypass.
5. Weather physics braking/speed delta → `heavy_rain` (`μ=0.32`, `58%` speed) vs `clear_day` (`μ=0.72`, `100%` speed).

## 7. Honest Limitations
- Browser network traffic uses continuous deterministic loop routing; live SUMO/TraCI worker remains `Offline` in this cloud deployment.
- Weather physics uses documented scalar coefficients rather than full hydroplaning or optical scattering models.
- Larger geographic extents (`1×1 km` / `2×2 km` aerial presets) adjust camera framing and road-density metrics over the connected 13-node urban district core.
