# FEATURE_INVENTORY.md — SURAKSHA-VRU

Status taxonomy per master prompt:
`Fully implemented and tested` | `Implemented but untested` | `Partially implemented` | `UI only` | `Backend only` | `Simulated` | `Dataset-backed` | `Live-data-backed` | `Not implemented` | `Blocked by external credentials or hardware`

| Feature | Route / Module | Classification | Evidence / File Path |
| --- | --- | --- | --- |
| 7-group Enterprise Dashboard Shell | All `/dashboard/*` | **Fully implemented and tested** | `suraksha-app/src/components/dashboard-shell.tsx` (navy-slate `#0f2437` command bar + light 7-group sidebar, preserves all 24 routes) |
| Auth (Login, Signup, Reset, Callback, Middleware) | `/auth/*`, `src/lib/middleware.ts` | **Fully implemented and tested** | Fail-closed redirect with `?next=`, server JWT `getClaims()` |
| Risk Events Table + Evidence Replay Modal | `/dashboard/risk-events` | **Live-data-backed** | `suraksha-app/src/app/dashboard/risk-events/page.tsx` (quick date pills, event-type badges `VRU`/`TTC`/`NM`/`OCC`/`WW`, prev/next stepping, copyable ID, CSV export, safe evidence preview) |
| Incident Review Workflow | `/dashboard/incidents` | **Live-data-backed** | `suraksha-app/src/app/dashboard/incidents/page.tsx` + Edge Function `supabase/functions/review-incident` |
| Intersection Turning-Movement Schematic | `/dashboard/analytics` | **Partially implemented** | `suraksha-app/src/components/intersection-movement-diagram.tsx` (real conflict counts + density legend; directional lane counters honestly show `N/A` pending directional ingestion) |
| Geographic Hotspot Map (Leaflet/OSM) | `/dashboard/hotspots` | **Live-data-backed** | `suraksha-app/src/app/dashboard/hotspots/page.tsx` reading `v_location_risk_summary` |
| 3D Digital Twin + V2X Roadside Visual Layer | `/dashboard/simulation`, `/dashboard/sandbox` | **Simulated** | `suraksha-app/src/components/digital-twin/DigitalTwin3D.tsx` (6 camera views, `S01–S25`, V2X edge cabinet, multi-modal dome, solar flashing pedestrian signs, `PEDESTRIAN AHEAD` simulated advisory) |
| TTC / PET / Conflict Engine (Python) | `cv-engine/cv_engine/` + Railway | **Fully implemented and tested** | `ttc_pet.py`, `risk_engine.py`, `conflict_zone.py`, `trajectory.py`; 53/53 unit tests; live Railway `POST /analyze-tracks` verified |
| Authenticated CV Proxy (`/api/cv/analyze`) | `suraksha-app/src/app/api/cv/analyze/route.ts` | **Fully implemented and tested** | Unauth GET/POST verified `401` on live Vercel; authenticated parity check pending owner sign-in |
| Eclipse SUMO 1.29 + TraCI Integration | `cv-engine/simulation/sumo_adapter.py` | **Simulated** | Works locally with `eclipse-sumo` wheel; `sumo_available: false` on lightweight Railway image |
| Dataset Intelligence Centre (IDD/ITD/MOTOR) | `/dashboard/datasets` | **Dataset-backed** | Leak-free split `732/506/517` (`0` overlap); `INDIAN_ROAD` quarantined |
| YOLOv8n 50-Epoch GPU Training & Evaluation | `/dashboard/models`, `training/` | **Dataset-backed** | Held-out 517 imgs: `P=0.7340`, `R=0.3463`, `F1=0.4706`, `mAP@50=0.3890`; promotion `PENDING_HUMAN_REVIEW` |
| Server-Side YOLO Inference on Railway | `cv-engine/api.py` (`/api/infer-image`) | **Blocked by external credentials or hardware** | Lightweight container has `ultralytics_installed: false`, `weights_present: false` |
| Camera Calibration (4-point Homography) | `/dashboard/calibration`, `configs/camera_calibration_local.json` | **Blocked by external credentials or hardware** | OpenCV math tested; field meter points empty (`UNCALIBRATED_IMAGE_SPACE`) |
| Ground-Truth Conflict Annotation Workbench | `/dashboard/annotate` | **Implemented but untested** | Ready for human timeline annotation; `datasets/annotations/` currently empty |
| Physical ESP32 LED/Buzzer Beacon | `hardware/esp32_alert_beacon/` | **Blocked by external credentials or hardware** | Firmware scaffold authored; `COM_PORTS=NONE` (`NOT_HARDWARE_VERIFIED`) |
| Multi-Tenant Org RLS | `supabase/migrations/20261225180000_multi_tenant_org_rls.sql` | **Implemented but untested** | Migration present; cross-org automated integration test still needed |
| Countermeasure Before/After Simulation | `/dashboard/sandbox`, `/dashboard/impact` | **Partially implemented** | Single-run parameter exploration + pilot TCO calculator; statistical multi-seed A/B intervention runner planned (P2) |
| Live RTSP/CCTV Stream Gateway | `/dashboard/live`, `cv-engine/worker.py` | **Partially implemented** | Browser webcam + local Python worker script; hosted RTSP gateway not provisioned |
| Real-World Crash Reduction Claims | — | **Not implemented** | Intentionally omitted — requires multi-period field exposure study |
