# Test Results — SURAKSHA-VRU (Updated 2026-12-26)

**Branch:** `fix/fullstack-security-and-bug-hardening` (base `7259a27`)  
**Live Target Audited:** `https://suraksha-vru.vercel.app` (current production `dpl_BfJWWUeDn96rxdYm5Mh8JvxiuHfp`)

## 1. Automated Verification (Hardening Branch)

| Check | Command / Tool | Result | Status |
|---|---|---|---|
| Python CV, Risk Engine, API & Security Suite | `python -m unittest discover -s tests -v` | `Ran 68 tests in 2.686s — OK (skipped=1)` *(includes new `test_pet_rejects_non_finite_timestamps`; 1 skip lacks gitignored raw dataset/weights in clean worktree)* | **PASS** |
| Dependency Security Audit | `npm audit` (`suraksha-app/`) | `0` vulnerabilities (`info/low/moderate/high/critical = 0`) | **PASS** |
| Frontend ESLint | `npm run lint` (worktree) | `0` errors, `16` pre-existing `@next/next/no-img-element` warnings | **PASS** |
| Frontend TypeScript | `npx tsc --noEmit` (worktree) | `0` errors | **PASS** |
| Secret Pattern Scan | `git grep -nE ...` (worktree) | `0` matches (`GREP_EXIT=1`) | **PASS** |
| Production Next.js Build | GitHub Actions CI (`Next.js Lint & Build`) | Local worktree junction rejected by Turbopack root check; verified via PR CI before merge | **CI_PENDING** |

## 2. Live Browser Audit (`https://suraksha-vru.vercel.app`, 2026-12-26)

- **Authenticated session:** `VIEWER` role (`0` DB writes or deletions performed).
- **Viewports:** Public routes tested at desktop `1280×800` and mobile `390×844`; all 7 dashboard categories (24 screens) tested at `1280×800`.
- **Totals across 30 tested URLs:** `0` console errors, `0` React hydration errors, `0` CSP violations, `0` HTTP `>=400` responses, `0` horizontal overflow on public mobile/desktop pages.

| Area | Routes Verified | Result | Key Evidence |
|---|---|---|---|
| Public & Health | `/`, `/research`, `/technology`, `/privacy`, `/terms`, `/api/health` | **PASS** | All HTTP `200`; `/api/health` returned `supabase_configured: true`, `cv_service_configured: true`; wide tables wrapped cleanly on `390×844`. |
| 1. Command Center | `/dashboard`, `/health`, `/evaluator`, `/acceptance`, `/testing` | **PASS** | Quick Jump `"hotspots"` navigated cleanly; sidebar collapse/expand worked; `Realtime: SUBSCRIBED`; 6 health checks `OK`, `Alert Hardware Beacon: NOT_CONFIGURED`. |
| 2. Live Monitoring | `/live`, `/cameras`, `/videos`, `/ai-demo`, `/calibration` | **PASS** | Source selector switched to `TEST_VIDEO`; honest `DEGRADED / NO CAMERA FEED`; `/ai-demo` `2/2` detection images loaded. |
| 3. Risk Intelligence | `/risk-events`, `/incidents` | **PASS** | Filters interactive; `Submit review` properly disabled when `0` events selected. |
| 4. 3D Simulation Lab | `/simulation`, `/sandbox`, `/demo` | **PASS** | WebGL `<canvas>` mounted on `/simulation` (`943×430`) & `/sandbox` (`622×430`); `/demo` DEMO 3 → `HIGH` (`68/100`, `TTC 2.6s`); `/sandbox` 2D explorer (`TTC 2.00s`, `HIGH 83.6`) & S01–S25 pack (`21/25 MATCH`, `4 DIVERGED`). |
| 5. Data & Analytics | `/datasets`, `/annotate`, `/models`, `/analytics`, `/hotspots`, `/reports`, `/impact` | **PASS** | `7` datasets / `1,755` images / `28` gallery items; `/hotspots` `12/12` OSM tiles `200`; `/models` `2/2` charts loaded; `/impact` calculator updated accurately (`5 → 10` sites). |
| 6. Alerts & Devices | `/devices` | **PASS** | Empty state clean (`0` devices, `0` alerts); form dropdown interactive (not submitted). |
| 7. Administration | `/settings` | **PASS** | Profile loaded (`VIEWER` role); profile/password forms present (not submitted). |

## 3. Historical Baseline (640px GPU Model, `7259a27`)
- Trained `suraksha_vru_yolov8n_640_50ep_gpu.pt` (`6.50 MB`, 50 epochs, RTX 3050 GPU), evaluated on `517` held-out IDD test images (`6,638` GT instances, `imgsz=640`):
  - `mAP@50`: `0.4308` | `mAP@50-95`: `0.2693` | Micro P/R/F1: `0.7564 / 0.3882 / 0.5131`
  - `pedestrian` F1 (Recall): `0.4023 (0.2698)` | `motorcycle` F1: `0.5522` | `auto_rickshaw` F1: `0.5743` | `two_wheeler_rider` F1: `0.4892`
  - Latency / FPS: `37.30 ms / 26.81 FPS`

## 4. Not Executed / Externally Blocked
- Live roadside RTSP CCTV feed with 4-point homography calibration (no physical camera connected).
- Physical ESP32 buzzer/LED warning hardware test.
- Two-user multi-tenant RLS isolation test (requires applying staged `20261225180000_multi_tenant_org_rls.sql`).
- Remote `rls_auto_enable()` (`SEC-09`) & Auth admin settings (`SEC-10`) inspection (MCP permission scope `-32600`).
- Local Docker daemon build (`cv-engine/Dockerfile` inspected statically only).
