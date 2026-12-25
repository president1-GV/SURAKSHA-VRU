# SURAKSHA-VRU Dataset Storage & Hybrid Architecture

Machine-readable disk report: `datasets/reports/storage_report.json`  
Dataset version manifest: `datasets/manifests/dataset_version_v1.json`

## Storage Layout
- **Local storage (`datasets/` — gitignored raw/extracted/splits):** raw Parquet/TAR/MP4/PDF archives, extracted images & JSON annotations, leakage-free train/val/test YOLO directories, quarantine, and demo outputs (`2.37 GB` managed across raw + extracted + splits + models).
- **Supabase PostgreSQL:** metadata, manifests, job status, training metrics, risk events, incident reviews, alerts, audit logs, and RBAC/RLS policies (never raw video frames).
- **Vercel public static previews (`suraksha-app/public/pipeline/`):** `9.51 MB` of lightweight resized gallery thumbnails, real chart PNGs, and the 10s `MOTOR 10_074.mp4` replay clip.

## Destructive-Action Guardrails
- Raw datasets under `datasets/raw/` are never overwritten or auto-deleted.
- Large binaries (`*.pt`, `*.onnx`, `*.torchscript`, `*.parquet`, `*.tar`, `*.zip`, `*.pdf`, raw `*.mp4`) stay excluded from Git via `.gitignore`.
