# Owner Action Runbook — SURAKSHA-VRU

These items require owner credentials, physical hardware, written site approval, or manual review and **cannot** be completed automatically by an agent.

## 1. Rotate Exposed Supabase Credentials (`SEC-03`)
1. Open Supabase Dashboard → **Account Settings → Access Tokens** and revoke any classic `sbp_...` token previously shared in chat or scripts. Create a **scoped** token limited to project `vajbplvyvnimwnbwcpyr`.
2. Open Project Settings → **API Keys** and rotate any previously exposed `sb_secret_...` key.
3. Update `SUPABASE_SECRET_KEY` in:
   - Local `.env` (gitignored)
   - Vercel project `suraksha-vru` environment variables (redeploy afterward)
   - Any deployed Python `cv-engine` worker host
4. Redeploy Edge Functions if secrets changed:
   ```bash
   supabase functions deploy ingest-risk-event --no-verify-jwt
   supabase functions deploy review-incident
   ```

## 2. Seed Organisations & Apply Staged Multi-Tenant RLS (`SEC-08`)
Verified live DB state (2026-12-25, read-only check):
- `public.organisations`: **`0` rows**
- `public.profiles`: **`2` rows** — **both** `role = 'VIEWER'` with `organisation_id = null`
- `public.cameras`: **`0` rows**
- `public.devices`: **`0` rows**

Before pushing `supabase/migrations/20261225180000_multi_tenant_org_rls.sql`:
```sql
-- 1) Create your primary pilot organisation
insert into public.organisations (name, organisation_type, location)
values ('SURAKSHA-VRU Pilot Org', 'RESEARCH', 'India')
returning id;

-- 2) Assign active operator profiles (replace <ORG_UUID> and emails)
update public.profiles
set organisation_id = '<ORG_UUID>'
where email in ('<OWNER_EMAIL>');

-- 3) Verify zero active operator profiles are missing organisation_id
select id, email, role, organisation_id from public.profiles;
```
Then apply & verify with a **two-user isolation test** (User A in Org 1 must not read Org 2 rows):
```bash
supabase db push
supabase db advisors --remote
```

## 3. Connect Physical ESP32 Alert Beacon & Authorized Camera
- Firmware lives in `hardware/esp32_alert_beacon/` (review its `README.md` for wiring, Wi-Fi config, and heartbeat API).
- Obtain written permission before mounting any camera or warning beacon on campus or public roads.
- Measure **4 surveyed ground-plane reference points (in metres)** at the crossing and populate `configs/camera_calibration_local.json` before switching `calibration_status` from `UNCALIBRATED_IMAGE_SPACE` to `CALIBRATED`.
- Start the local worker with anonymization enabled when saving retained clips:
  ```bash
  python cv-engine/worker.py --source 0 --allow-local --weights models/trained/suraksha_vru_yolov8n_50ep_gpu.pt --anonymize-output anonymized_sample.mp4 --blur-method gaussian
  ```

## 4. Field-Pilot Validation, Privacy Blur Benchmark & Retraining
- Real hardware detected on this workstation: `NVIDIA GeForce RTX 3050 Laptop GPU` (`4096 MiB` VRAM).
- Current held-out 517-image test (`imgsz=512`): `mAP@50 = 0.389`, `F1 = 0.4706`, `pedestrian recall = 0.2080`.
- **Measured privacy blur benchmark** (`datasets/reports/privacy_blur_benchmark.json`, `50` held-out IDD images):
  - Bundled OpenCV Haar cascades (`frontal_face`, `profile_face`, `plate_cascade`) are **unavailable** in this headless OpenCV build → cascade-only mode blurred **`0` faces / `0` plates** (`FACE_CASCADE_UNAVAILABLE`, `PLATE_CASCADE_UNAVAILABLE`).
  - **Detector-ROI safeguard mode** blurred all **`436` person/rider head ROIs** and **`658` motorized vehicle plate ROIs**:
    - `pixelate`: **`8.3 ms` mean** (`120.48 FPS`, p95 `13.46 ms`) — recommended for real-time edge use.
    - `gaussian`: **`49.08 ms` mean** (`20.37 FPS`, p95 `199.39 ms`).
  - Always pair `--anonymize-output` with `--blur-method pixelate` and manual QA before sharing retained clips.
- For higher pedestrian recall, train on additional IDD/ITD shards at `640px+` (e.g. via `training/SURAKSHA_VRU_GPU_Training.ipynb`) and evaluate separately on daylight, night, rain, and occluded **real** roadside clips (`200+` hand-annotated conflict windows via `/dashboard/annotate`).
