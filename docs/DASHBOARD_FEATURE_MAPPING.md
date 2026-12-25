# Dashboard Feature Mapping — 7 Primary Categories (Zero Feature Loss)

**Date:** 2026-12-25  
Every single one of the **24 existing dashboard routes** is preserved verbatim at its original URL inside **exactly 7 primary top-level navigation categories** (`suraksha-app/src/components/dashboard-shell.tsx`). Zero routes were removed, zero backend integrations were replaced, and all bookmarks remain valid.

| Existing feature | Existing route | New category | New location | Backend preserved | Verification |
|---|---|---|---|---|---|
| Overview KPIs & live Realtime feed | `/dashboard` | 1. Command Center | Command Center → Overview tab | Supabase exact counts + Realtime `risk_events` | Preserved verbatim |
| System Health & connectivity | `/dashboard/health` | 1. Command Center | Command Center → System Health tab | `/api/health` + Supabase `system_health` | Preserved verbatim |
| Evaluator Command Centre (95 Qs, rubric, checklist) | `/dashboard/evaluator` | 1. Command Center | Command Center → Evaluator Centre tab | `/pipeline/acceptance_report.json` + `baseline_comparison.json` | Preserved verbatim |
| 7-Question Acceptance Proof | `/dashboard/acceptance` | 1. Command Center | Command Center → Acceptance (7 Qs) tab | `/pipeline/acceptance_report.json` | Preserved verbatim |
| Python Testing Lab (59/59 log) | `/dashboard/testing` | 1. Command Center | Command Center → Testing Lab tab | `/pipeline/test_report.json` | Preserved verbatim |
| Live Camera Monitoring | `/dashboard/live` | 2. Live Monitoring | Live Monitoring → Live Feeds tab | Browser `getUserMedia` + honest disconnected state | Preserved verbatim |
| Camera Registry & Heartbeats | `/dashboard/cameras` | 2. Live Monitoring | Live Monitoring → Cameras tab | Supabase `cameras` table (RLS) | Preserved verbatim |
| Private Video Uploads & Workflow | `/dashboard/videos` | 2. Live Monitoring | Live Monitoring → Video Processing tab | Supabase private Storage + `video_sources` | Preserved verbatim |
| Real AI Model Demo (YOLOv8n + ByteTrack) | `/dashboard/ai-demo` | 2. Live Monitoring | Live Monitoring → AI Model Demo tab | `/pipeline/pipeline_summary.json` + assets | Preserved verbatim |
| 4-Point Homography Calibration | `/dashboard/calibration` | 2. Live Monitoring | Live Monitoring → Calibration tab | Supabase `camera_calibrations` | Preserved verbatim |
| Risk Events List & Explanations | `/dashboard/risk-events` | 3. Risk Intelligence | Risk Intelligence → Risk Events tab | Supabase `risk_events` (RLS) | Preserved verbatim |
| Incident Review & False-Positive Workflow | `/dashboard/incidents` | 3. Risk Intelligence | Risk Intelligence → Incident Review tab | Edge Function `review-incident` + `incidents` | Preserved verbatim |
| 3D Digital Twin (SUMO 1.29 + Three.js) | `/dashboard/simulation` | 4. 3D Simulation Lab | 3D Simulation Lab → 3D Digital Twin tab | `/pipeline/digital_twin_telemetry.json` + `SIM_SCENARIOS` | Preserved verbatim |
| Interactive TTC Sandbox (2D/3D SIM) | `/dashboard/sandbox` | 4. 3D Simulation Lab | 3D Simulation Lab → TTC Sandbox tab | `/pipeline/sandbox_3d_pack.json` + `risk-math.ts` | Preserved verbatim |
| Demo Console & Scenario Runner | `/dashboard/demo` | 4. 3D Simulation Lab | 3D Simulation Lab → Demo Console tab | `demo_scenarios` / deterministic replay | Preserved verbatim |
| Indian Datasets Intelligence Centre | `/dashboard/datasets` | 5. Data & Analytics | Data & Analytics → Indian Datasets tab | `/pipeline/pipeline_summary.json` + `gallery_index.json` | Preserved verbatim |
| Ground-Truth Video Annotation Workbench | `/dashboard/annotate` | 5. Data & Analytics | Data & Analytics → GT Annotation tab | Client GT JSON export | Preserved verbatim |
| Model Training, Eval & Registry | `/dashboard/models` | 5. Data & Analytics | Data & Analytics → Model Monitoring tab | `model_comparison.json` + training curves | Preserved verbatim |
| Safety Analytics & Intervention Triggers | `/dashboard/analytics` | 5. Data & Analytics | Data & Analytics → Analytics tab | Supabase `risk_events` + `cameras` + `alerts` | Preserved verbatim |
| Spatial Hotspot Map (Leaflet/OSM) | `/dashboard/hotspots` | 5. Data & Analytics | Data & Analytics → Hotspot Map tab | Supabase real `risk_events` + Leaflet/OSM | Preserved verbatim |
| Reports & Formula-Safe CSV Export | `/dashboard/reports` | 5. Data & Analytics | Data & Analytics → Reports & Export tab | Supabase `risk_events` + `escapeCsvCell` | Preserved verbatim |
| Impact Calculator, BOM & 4-Phase Pilot | `/dashboard/impact` | 5. Data & Analytics | Data & Analytics → Impact Calculator tab | Editable sensitivity model (labeled estimates) | Preserved verbatim |
| Alert Devices & Delivery Lifecycle | `/dashboard/devices` | 6. Alerts & Devices | Alerts & Devices (single primary page) | Supabase `devices` + `alerts` (`PENDING/SENT/FAILED`) | Preserved verbatim |
| Account Settings, Role & Preferences | `/dashboard/settings` | 7. Administration | Administration (single primary page) | Supabase Auth + `profiles` (RLS) | Preserved verbatim |

**Total primary sidebar options:** **7** (exact requirement).  
**Total preserved routes:** **24 / 24** (`100%`).  
**Deleted features:** **0**.
