# SURAKSHA-VRU Complete System Audit

Date: 2026-12-25 · Branch: `docs/record-live-vercel-deploy` · Active App: `suraksha-app/` (Next.js 16.5.3) + `cv-engine/` (Python 3.14)

| Feature | Existing implementation | Actual status | Missing functionality | Required fix | Priority |
|---|---|---|---|---|---|
| Active frontend (`suraksha-app/`) | Next.js 16.5.3 + React 19 + Tailwind v4 | Working and verified | Upgrade `/dashboard/datasets` into tabbed Dataset Intelligence Centre | Build interactive gallery, annotation viewer/editor, quality, training, evaluation, inference & replay tabs | P0 |
| Legacy dashboard (`safecross-dashboard/index.html`) | Static HTML prototype | Partially implemented | Obsolete prototype — NOT deployed | Keep untouched as archive; do not deploy | P3 |
| Dataset discovery (`scripts/datasets/discover_sources.py`) | Probes GitHub, HF, IDD, SIDDI, MoRTH | Working and verified | Add CLI wrapper (`scripts/suraksha_cli.py`) | Wrap all stages cleanly in unified CLI | P1 |
| Dataset downloads (`scripts/datasets/download_datasets.py`) | Resumable HTTP, SHA-256, HF selective shard | Working and verified | SIDDI Google Drive manual browser access; ITD full request; `thirdeyelabs` HF gated | Document exact access steps honestly (never bypass) | P1 |
| Local dataset storage (`datasets/`) | 2.49 GB raw + extracted + split | Working and verified | Export compact thumbnails + JSON metadata for interactive gallery | Build `export_gallery_assets.py` (24 real IDD + quarantined samples + real video MP4 preview) | P0 |
| Dataset quality & QA gate (`scripts/datasets/build_dataset.py`) | PIL integrity, SHA-256, dHash, leakage check | Working and verified | Expose rejection manifest (`INDIAN_ROAD` quarantined) inside UI | Add Quarantine / Quality tab with downloadable JSON/CSV | P0 |
| YOLO training (`training/train_detector.py`) | Real YOLOv8n fine-tuning (8 ep, 320px CPU) | Working and verified | Full GPU 50-ep @ 640px run blocked by CPU-only PyTorch wheel | Document CUDA setup & expose real epoch history charts | P1 |
| Model evaluation (`training/evaluate_detector.py`) | COCO baseline vs fine-tuned on 150/314 held-out imgs | Working and verified | Surface interactive Charts/Console/System tabs in UI | Build tabbed metrics chart explorer using real `epoch_history` | P0 |
| CV risk engine (`cv-engine/cv_engine/`) | Homography, trajectory, 2D TTC, zone PET, cooldown | Working and verified | Connect trajectory prediction schematic to dataset replay view | Render real trajectory + 4-stage motion prediction diagram | P1 |
| Inference API (`cv-engine/api.py`) | FastAPI with `X-API-Key`, CORS, `/api/demo/run` | Implemented but unverified | Add real `/api/infer-image` endpoint serving trained `suraksha_vru_yolov8n.pt` | Wire safe, size-limited image inference endpoint | P1 |
| Supabase migrations (`supabase/migrations/`) | Core + RLS + orgs/calibrations + ML pipeline migration | Partially implemented | `20261225080000_ml_pipeline_and_datasets.sql` pending remote apply | Blocked by MCP permission (`-32600`); apply via `supabase db push` | P0 |
| Live CCTV / RTSP ingestion (`cv-engine/worker.py`) | SSRF-guarded OpenCV + ByteTrack worker | Implemented but unverified | No physical CCTV attached in current environment | Requires authorized site camera + homography calibration | P2 |
| Automated unit tests (`cv-engine/tests/`) | 31 Python unit tests (risk, security, dataset, worker) | Working and verified | Add test for gallery exporter / CLI | Run full suite + Next.js production build | P1 |
| Auth & RLS | Supabase Auth + `app_metadata.role` checks, `anon` revoked | Working and verified | Fine-grained `DATA_ENGINEER` / `ML_ENGINEER` roles in SQL | Document role extension in migration & security audit | P2 |
| Deployment (Vercel) | `https://suraksha-vru.vercel.app/` live | Working and verified | Redeploy after explicit user approval | Keep local files out of Git; copy lightweight `/pipeline/` assets | P1 |
