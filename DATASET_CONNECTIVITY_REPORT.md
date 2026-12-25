# Dataset Connectivity Report — SURAKSHA-VRU

**Date:** 2026-12-25  
**Important distinction:** None of the research datasets below are continuously streaming live CCTV feeds.

## Connected & Verified Local Datasets (`datasets/`)

| Dataset | Source URL | License / Terms | Status | Local Assets Verified | Role in Pipeline |
|---|---|---|---|---|---|
| **IDD** (`izzako/IDD_Detection_CPPE5`, upstream IIIT-H) | https://idd.insaan.iiit.ac.in/ | Verify IIIT-H non-commercial terms before commercial use | `DOWNLOADED_SUBSET` | `1,100` raw imgs → **`1,049` clean valid imgs**, `12,636` human GT boxes (`13` dHash near-dups removed, `leakage_check_passed=true`) | YOLOv8n training/val/test |
| **MOTOR** (`Voxel51/motor_two_wheel_rider`) | https://huggingface.co/datasets/Voxel51/motor_two_wheel_rider | Verify ICRA 2026 research terms | `DOWNLOADED_SUBSET` | `4` valid `1920×1080@30fps` MP4s (`06_004`, `07_030`, `10_047`, `10_074.mp4`) | ByteTrack replay (`DATASET REPLAY`) |
| **INDIAN_ROAD** (`addu1209/indian-road-dataset`) | https://huggingface.co/datasets/thirdeyelabs/indian-road-dataset (`gated:auto`) | CC BY 4.0 mirror (no gate bypassed) | `QUARANTINED_NOISY_AUTO_LABELS` | `300` imgs extracted; `4` samples displayed in QA tab | **Excluded from training** pending human QA |
| **ITD v1.2** (IIT Roorkee TSIM Lab) | https://github.com/tsim-iitr/ITD-Indian-traffic-dataset | CC BY-NC 4.0 (model weights); full dataset requires author request | `PARTIAL_SAMPLE_REPO_DOWNLOADED` | `3` sample images cloned | Reference / future request |
| **EoT — EyeonTraffic** | https://github.com/NaveenKumar-1311/EoT-EyeonTraffic | Verify repo license | `CODE_REPO_CLONED` | Code repo cloned locally | Future trajectory calibration reference |
| **MoRTH 2024 Statistics** | https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf | Gov. of India public report | `DOWNLOADED` | `37.59 MB` PDF (SHA-256 verified) | National victim baseline ONLY (not CV data) |
| **SIDDI** (IIIT Sri City EIDS Lab) | https://drive.google.com/drive/folders/1roseEnOTW7dPQ_dtyIUZb5bVYuCyiRKW?usp=sharing | Verify research permission | `ACCESS_REQUIRED` | Manual browser download required | Future rural/semi-urban validation |

## Live Camera & Stream Status
- **Live RTSP Roadside Camera:** **`LIVE CAMERA NOT CONNECTED`** (`cv_service_configured: false` on live `/api/health`).
- **Browser Webcam (`/dashboard/live`):** Available client-side via explicit `getUserMedia` permission; no continuous backend stream attached.
- **Storage footprint:** `2.49 GB` total local managed (`1.38 GB` raw, `0.65 GB` extracted, `0.46 GB` training-ready); `267.69 GB` free disk space.
