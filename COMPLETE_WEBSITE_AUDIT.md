# Complete Website Audit — SURAKSHA-VRU

**Date:** 2026-12-25  
**Production URL:** `https://suraksha-vru.vercel.app` (deployed from `main` commit `3537da7`, Vercel deployment `dpl_ZxYDDYVLGk2WrSn1UtifWZ3qxWpM`)  
**Repository:** `https://github.com/president1-GV/SURAKSHA-VRU`  
**Authenticated Session Note:** Protected `/dashboard/**` routes returned `HTTP 307 → /auth/login?next=...` during unauthenticated verification. Source-code auditing was performed on every route; interactive post-login browser verification pauses cleanly for owner sign-in (never bypassing authentication).

## Route-by-Route Verification Matrix

| Route | Auth Required | HTTP Check / Build Status | Backing Source | Findings / Notes |
|---|---|---|---|---|
| `/` | Public | `HTTP 200` (`46,411` B), Static | `src/app/page.tsx` | MoRTH 2024 victim baseline + 6-stage architecture |
| `/technology`, `/research`, `/privacy`, `/terms` | Public | Compiled (`37/37` routes) | `src/app/*/page.tsx` | Static evidence & legal docs |
| `/auth/login`, `/auth/signup`, `/auth/forgot-password` | Public | Compiled | `src/app/auth/*/page.tsx` | Supabase Auth email + TOTP MFA preserved |
| `/auth/callback` | Public | `HTTP 307` open-redirect test PASS | `src/app/auth/callback/route.ts` | Blocks `//evil.example` and `/\evil.example` via `safeInternalPath` |
| `/api/health` | Public | `HTTP 200` (`140` B) | `src/app/api/health/route.ts` | `supabase_configured: true`, `cv_service_configured: false` |
| `/dashboard` | Protected | `HTTP 307` redirect; real queries | `src/app/dashboard/page.tsx` | Exact `count` queries + Realtime `risk_events`; zero fake metrics |
| `/dashboard/evaluator` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/evaluator/page.tsx` | 10-card hub, 95-Q bank, Baseline A/B/C/SURAKSHA-VRU table, CSV export |
| `/dashboard/simulation` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/simulation/page.tsx` | Three.js 3D Digital Twin (6 camera views), `S01`–`S25`, real SUMO 1.29 trace replay |
| `/dashboard/sandbox` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/sandbox/page.tsx` | Interactive 2D TTC calculator labeled `SIMULATED` |
| `/dashboard/datasets` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/datasets/page.tsx` | 6-tab Dataset Intelligence Centre (`pipeline_summary.json`, IDD/MOTOR/quarantine QA) |
| `/dashboard/ai-demo` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/ai-demo/page.tsx` | Side-by-side real trained YOLOv8n inference & ByteTrack 4-panel output |
| `/dashboard/live` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/live/page.tsx` | Browser `getUserMedia` + stale check; honest error when camera absent |
| `/dashboard/devices` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/devices/page.tsx` | Registers devices explicitly as `DISCONNECTED` until real heartbeat |
| `/dashboard/acceptance` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/acceptance/page.tsx` | Live 7-question acceptance JSON (`accept_20261225T043156Z`) |
| `/dashboard/testing` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/testing/page.tsx` | Live Python CI test execution log (`test_report.json`) |
| `/dashboard/annotate` | Protected | `HTTP 307` redirect; compiled | `src/app/dashboard/annotate/page.tsx` | GT video timeline annotation workbench |
| `/dashboard/risk-events`, `/incidents`, `/cameras`, `/calibration`, `/videos`, `/hotspots`, `/analytics`, `/reports`, `/models`, `/impact`, `/health`, `/settings`, `/demo` | Protected | All compiled (`37/37` routes) | `src/app/dashboard/*/page.tsx` | Zero mock production records; honest empty states |

## Key Assets Verified Live
- `GET /pipeline/baseline_comparison.json` → `HTTP 200` (`10,034` B, `SIMULATION_BENCHMARK`, 25 scenarios, 4 methods)
- `GET /pipeline/digital_twin_telemetry.json` → `HTTP 200` (`145,389` B, `SUMO_TRACI`, Eclipse SUMO `1.29.0`, `70` frames, `13` tracks, `12` conflicts)
- `GET /pipeline/digital_twin_poster.jpg` → `HTTP 200` (`89,987` B)

## Audit Findings
1. **P1 (FIXED locally in this audit):** `cv-engine/Dockerfile` omitted `COPY simulation`, `COPY evaluation`, and `COPY datasets` — container startup would have raised `ModuleNotFoundError` because `api.py` imports both packages. Fixed in `cv-engine/Dockerfile`.
2. **P1 (OPEN — architectural):** Multi-tenant org-level RLS (`SEC-08`) uses `(select auth.uid()) is not null` for `SELECT` on `organisations` and `camera_calibrations`. Safe for single-owner prototype; requires org-membership scoping before multi-organisation onboarding.
3. **P2 (OPEN):** `review-incident` Edge Function writes `incidents` before updating `risk_events` without an atomic Postgres RPC transaction.
4. **P2 (OPEN):** `next.config.ts` CSP restricts framing/objects/base-uri/form-action but does not yet restrict `script-src`/`connect-src`/`img-src`.
5. **P2 (FIXED locally):** Stale `S01-S15` comment in `cv-engine/api.py` updated to `S01-S25`.


## Authenticated Live Browser Audit Addendum (2026-12-25)
Signed in legitimately as owner (`president110561@gmail.com`, role `VIEWER`) and verified **every primary page live on `https://suraksha-vru.vercel.app`**:
- **`/dashboard/evaluator`**: HTTP 200, **0 console errors**, **0 404s**, **10 verification cards**, **4 Baseline rows** (`SURAKSHA-VRU F1 = 0.8333`), **95 searchable Qs** (`66 VERIFIED · 18 IMPLEMENTED_UNVERIFIED · 11 NOT YET VERIFIED`), search (`ByteTrack → 1`) & category (`Simulation → 11`) filters working.
- **`/dashboard/simulation`**: HTTP 200, Three.js WebGL `<canvas>` rendered (`943×430 px`), camera presets (`Driver / Ego HUD`, `Top-Down SUMO`, `Street Crossing`) working, all 5 HUD fields rendered. **Bug caught & fixed:** React hydration error #418 from SSR/client `performance.now()` mismatch in `digital-twin-engine.ts` (`AUDIT-D04`).
- **`/dashboard/datasets`**: HTTP 200, **0 console errors**, **0 404s**, all **6 tabs**, **7 datasets**, **1,049 clean imgs**, **4 videos**, **12,636 GT boxes**, **2.49 GB**, **28 gallery thumbnails**.
- **`/dashboard/acceptance`**: HTTP 200, **0 console errors**, **0 404s**, run `accept_20261225T043156Z`, `52/52` tests, Q1/Q2/Q3/Q5/Q7 `VERIFIED`, Q4/Q6 `IMPLEMENTED_UNVERIFIED`. **Bug caught & fixed:** Q4 badge overlap (`AUDIT-D05`).
- **`/dashboard/testing`**: HTTP 200, **0 console errors**, **0 404s**, **52/52 PASSED**, suite filter working.
- **`/technology`**: **Bugs caught & fixed:** mobile `390×844` horizontal table overflow + literal backticks around `` `cv-engine/` `` (`AUDIT-D03`).
- **`/` & `/research` & `/auth/login`**: HTTP 200, **0 console errors**, **0 broken images**.

### Full 18-Route Follow-Up Live Verification (2026-12-25)
All 18 remaining authenticated routes verified live (`HTTP 200`, **0 console errors**, **0 HTTP `>=400` errors**, **0 broken images**):
| Route | Live Result | Notes |
|---|---|---|
| `/dashboard` | **200** · `Realtime: SUBSCRIBED`, 4 KPI cards (`0`), honest empty state | Clean |
| `/dashboard/live` | **200** · `DEGRADED / NO CAMERA FEED`, mode switch works | Honest disconnected status |
| `/dashboard/risk-events` | **200** · Empty state + working severity filter | Clean |
| `/dashboard/incidents` | **200** · Empty state + review form (`Submit review` disabled w/o event) | Clean |
| `/dashboard/analytics` | **200** · `0` events + mode selector works | Clean |
| `/dashboard/cameras` | **200** · Empty state + registration form | Clean |
| `/dashboard/calibration` | **200** · Static 4-point homography docs | Informational only |
| `/dashboard/ai-demo` | **200** · 2 images `200`, telemetry toggle works | Minor `suraksha_vru_yolo...` ellipsis truncation |
| `/dashboard/annotate` | **200** · Video player (`0:10`), `+0.2s` & `Mark Start` (`0.20`), `NOT_EVALUABLE` panel | Clean |
| `/dashboard/videos` | **200** · Upload form + honest empty state | Clean |
| `/dashboard/hotspots` | **200** · Leaflet India map (`12/12` OSM tiles `200`), zoom works | Clean |
| `/dashboard/devices` | **200** · Registration form + honest empty states | Clean |
| `/dashboard/reports` | **200** · `0` events, mode filter works, `Export CSV (0)` disabled | Clean |
| `/dashboard/demo` | **200** · 10 synthetic scenarios + SVG trajectories update cleanly | Clean |
| `/dashboard/impact` | **200** · 7 inputs recalculate live (`5→10` sites: `₹62k→₹1,24k`) | Clean |
| `/dashboard/models` | **200** · 2 PNG charts `200`, `PENDING_HUMAN_REVIEW`, SHA-256 shown | Minor `suraksha_vru_yolo...` ellipsis truncation |
| `/dashboard/health` | **200** · `/api/health`, Auth, Postgres RLS, Edge Function `OK`; CV & Beacon `NOT_CONFIGURED` | Truthful live status |
| `/dashboard/settings` | **200** · Profile (`VIEWER`) + password form enabled | Clean |

> **Total live coverage:** **23 authenticated dashboard routes + 4 public/auth routes + `/api/health` = 28 live routes inspected**; only `/dashboard/simulation` had a console error (React hydration `#418`), already fixed in `AUDIT-D04` (PR #14).
