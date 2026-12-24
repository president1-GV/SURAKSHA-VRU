# Integration Audit — SURAKASHA-VRU

**Date:** 2026-12-25

| Integration | Endpoint / Mechanism | Verification | Status |
|---|---|---|---|
| Public Web Hosting (Vercel) | `https://suraksha-vru.vercel.app` | Live `GET /`, `/technology`, `/research`, `/privacy`, `/terms`, `/auth/*`, `/api/health` all `HTTP 200` | WORKING |
| Vercel `/api/health` | `GET https://suraksha-vru.vercel.app/api/health` | `HTTP 200`, `supabase_configured: true`, `cv_service_configured: false` | WORKING |
| Vercel Auth Guard | `GET https://suraksha-vru.vercel.app/dashboard` | `HTTP 307` redirect when unauthenticated | WORKING |
| Supabase Auth Health | `GET /auth/v1/health` (with publishable key) | `HTTP 200`, `GoTrue v2.200.0` | WORKING |
| Supabase Anonymous REST Block | `GET /rest/v1/cameras?select=*` (no JWT) | `HTTP 401` (blocked by RLS + `revoke all from anon`) | WORKING |
| Edge Function: `health` | `GET /functions/v1/health` | Live `HTTP 200` (`{"status":"ok","service":"suraksha-vru-edge"}`) | WORKING |
| Edge Function: `ingest-risk-event` | `POST /functions/v1/ingest-risk-event` | Live `HTTP 401` with no key AND with invalid `apikey`; authenticated insert E2E untested in this pass | PARTIALLY WORKING |
| Edge Function: `review-incident` | `POST /functions/v1/review-incident` | Live `HTTP 401` with no JWT; frontend `incidents/page.tsx` bypasses this function and writes directly via PostgREST | PARTIALLY WORKING |
| Password Reset Flow | `/auth/forgot-password` → `/auth/callback?next=/dashboard/settings` | Target page lacks password update form (`updateUser`) — **BUG-003** | BROKEN |
| Login Deep-Link & Error Return | `/auth/login` | Ignores `?next=` and `?error=` query parameters — **BUG-006** | PARTIALLY WORKING |
| Hotspot Map ↔ Risk Summary View | `/dashboard/hotspots` → `public.v_location_risk_summary` | Queries raw `cameras` instead of `v_location_risk_summary` | PARTIALLY WORKING |
| Video Upload ↔ DB ↔ Queue | `/dashboard/videos` → Storage + `video_sources` + `processing_jobs` | No rollback if DB insert fails after Storage upload; `processing_jobs` insert error ignored | PARTIALLY WORKING |
| Python CV Service (`cv-engine/api.py`) | FastAPI `/analyze-tracks` | Not deployed (`cv_service_configured: false`); CORS & API key gate missing | NOT CONFIGURED |
| Live YOLO + ByteTrack Inference | `cv-engine/cv_engine/pipeline.py` | Optional `cv2`, `ultralytics`, and weights absent locally | NOT CONFIGURED |
| Physical Alert Hardware | `devices` + `alerts` tables | No physical LED/buzzer/voice hardware connected | NOT CONFIGURED |
