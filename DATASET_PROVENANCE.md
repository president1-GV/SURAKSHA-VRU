# Dataset Provenance — SURAKASHA-VRU

See also [docs/DATASET_PROVENANCE.md](docs/DATASET_PROVENANCE.md) and [datasets/reports/dataset_quality_report.json](datasets/reports/dataset_quality_report.json).

- **IDD (India Driving Dataset, IIIT Hyderabad):** **1,049** unique valid images, **12,636** valid bboxes, **0** leakage (sequence-grouped splits), 13 near-duplicate dhash frames removed. Used to fine-tune `models/trained/suraksha_vru_yolov8n.pt` (held-out F1=`0.3187`, mAP50=`0.2186` vs COCO baseline F1=`0.2339` on 150 test images at `imgsz=320`).
- **MOTOR (Indian Traffic Videos):** 4 valid 1080p@30fps MP4 clips (`06_004.mp4`, `07_030.mp4`, `10_047.mp4`, `10_074.mp4`); real ByteTrack replay saved to `/pipeline/motor_demo.mp4`.
- **INDIAN_ROAD:** **QUARANTINED** (299 candidates excluded due to noisy misaligned auto-labels discovered during visual QA).
- **ITD v1.2 (IIT Roorkee):** Cataloged (`CC BY-NC 4.0` non-commercial license — verify before commercial use).
- **SIDDI (IIIT Sri City):** External access-restricted folder (manual download required; never bypassed).
- **MoRTH *Road Accidents in India 2024*:** Victim-category baseline (81,780 two-wheeler, 36,526 pedestrian = 118,306 / 66.8% of 1,77,175 reported deaths). **Not** crash-causation percentages and **not** ML training data.
- **Limitation:** None of the public detection datasets include independent near-miss conflict/TTC/PET ground-truth labels.
