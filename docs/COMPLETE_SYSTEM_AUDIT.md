# Complete System Audit — SURAKSHA-VRU

**Audit Date:** 2026-12-25  
**Live Website:** https://suraksha-vru.vercel.app/  
**GitHub Repository:** https://github.com/president1-GV/SURAKSHA-VRU  
**Supabase Backend:** `vajbplvyvnimwnbwcpyr` (PostgreSQL 17, `eu-west-1`)

## Honest Classification Matrix

| Capability | Status | Evidence / Remaining Dependency |
|---|---|---|
| Public portal, MoRTH 2024 evidence & 6-stage architecture | **Fully implemented and verified** | Live on `https://suraksha-vru.vercel.app` (`HTTP 200`, security headers) |
| Supabase Auth, RLS, private Storage, Realtime & 3 Edge Functions | **Fully implemented and verified** | Auth `200`, anon REST `401`, Edge Functions `health` `200` / unauth `401`, Auth URLs set |
| Next.js 16 dashboard (29–31 routes, `/dashboard` redirect guard) | **Fully implemented and verified** | `LINT_EXIT=0`, `BUILD_EXIT=0`, live `307 /dashboard → /auth/login` |
| Python `RoadSafetyOrchestrator`, TTC/PET, ConflictZone & OpenCV quality | **Fully implemented and verified** | 21+/21+ unit tests passing, real OpenCV 5.1 RANSAC homography (`0.0m` error) |
| Indian Dataset Registry (all 9 datasets) & leakage-free prep script | **Implemented but unverified on real downloads** | `registry.json` + `prepare_dataset.py` + unit tests + `/dashboard/datasets`; raw GB datasets not downloaded |
| 10 labeled `DEMO` scenarios & `/dashboard/demo` | **Fully implemented and verified (DEMO only)** | Strictly isolated from live DB rows |
| Financial scenario calculator (`/dashboard/impact`) | **Fully implemented and verified (Estimates only)** | Editable Conservative / Base / Optimistic assumptions |
| Model monitoring (`/dashboard/models`) | **Fully implemented and verified (Honest)** | Displays `NOT YET EVALUATED` for unmeasured metrics |
| Authorized RTSP/CCTV live stream worker & YOLO/ByteTrack weights | **External permission required / Missing** | Needs `ultralytics`, licensed weights, and written camera authorization |
| Real-world trained model metrics (mAP, IDF1, HOTA, false alerts/hr) | **Missing** | Requires permissioned, dual-annotated Indian crossing footage |
| Physical LED/buzzer/ESP32 warning beacon | **External permission required / Missing** | No hardware connected; truthful `PENDING/UNACKNOWLEDGED` state only |
| Exposed `sbp_...` token & `sb_secret_...` key rotation | **Security risk (User action)** | Must be rotated in Supabase Dashboard (`Access Tokens` & `API Keys`) |
| Human-in-the-loop continuous learning retraining loop | **UI/schema ready, offline training pipeline pending** | Preserves officer reviews without auto-overwriting historical risk outputs |

## Key Reference Architecture (from user's uploaded reference diagram)
```text
Authorized real-time Indian road footage  (Actual camera input)
  ↓
YOLO + ByteTrack  (Detection and movement tracking)
  ↓
TTC + PET + Trajectory Engine  (Calibrated conflict analysis)
  ↓
Explainable AI Risk Engine  (Preventive warning decision)
  ↓
Supabase + Real-Time Dashboard  (Event storage, alerts and officer review)
  ↓
Human-reviewed model improvement  (Validated datasets and future model training)
```
Note: Reference image showed an elevated oblique roadside view of Indian mixed traffic (auto-rickshaw, two-wheelers, hatchback, white van, pedestrian crossing, counting line, bounding boxes). Camera calibration (`RoadPlaneCalibrator`) is essential for oblique roadside angles before reporting metric speeds or TTC.
