# SURAKSHA-VRU Implementation Gap Analysis

| Area | Gap Identified | Concrete Resolution | Remaining External Blocker |
|---|---|---|---|
| Real Gallery Assets | Vercel cannot read local `datasets/extracted/` directly | Export 24 resized real IDD + 4 quarantined `INDIAN_ROAD` thumbnails, exact YOLO GT boxes, real fine-tuned & baseline model predictions, and web-ready `MOTOR` MP4 into `suraksha-app/public/pipeline/` | Full 40K+ archive requires cloud object storage (S3/R2/Supabase Storage) |
| Interactive Training Charts | Static PNG alone isn't hoverable/tabbed | Render real interactive SVG charts (`precision(B)`, `recall(B)`, `mAP50(B)`, `mAP50-95(B)`, losses) directly from `latest_experiment.json.epoch_history` | Live epoch streaming requires persistent GPU worker + Supabase Realtime |
| Annotation Workflow | Read-only previews lacked human review controls | Client-side interactive annotation editor (add/delete/reclass box, toggle GT vs AI predictions, change review status, export YOLO `.txt` or JSON) | Multi-user DB persistence requires applying ML migration to Supabase |
| Trajectory & Conflict Schematic | Only raw 4-panel PNG existed | Add interactive 4-panel Trajectory & Possible-Motion Risk schematic (`Bounding box → Long-term goal → Past trajectory → Possible motion`) | Metric TTC/PET on real video requires site-specific homography calibration |
| FastAPI Live Inference | `api.py` lacked image-inference route | Add `POST /api/infer-image` in `cv-engine/api.py` (strict MIME/size validation, real `suraksha_vru_yolov8n.pt`) | Local inference worker must be running for live browser uploads |
| GPU Acceleration | `torch 2.16.0+cpu` installed on Python 3.14 | Auto-detects CPU cleanly; documented exact `cu124` Python 3.12/3.13 / Colab workflow | Installing CUDA wheels on Python 3.14 requires compatible upstream release |
| Supabase Schema Sync | `20261225080000_ml_pipeline_and_datasets.sql` not applied remotely | Complete RLS-hardened migration committed locally | MCP returned `-32600` permission denied — owner runs `supabase db push` |
