# AI / ML & Surrogate Safety Evaluation — SURAKSHA-VRU

**Updated:** 2026-12-25  
**Source of truth:** `suraksha-app/public/pipeline/pipeline_summary.json` (real local training & held-out evaluation run on 2026-12-24).

## 1. Real Trained Object Detector (`suraksha_vru_yolov8n.pt`)
- **Architecture:** Ultralytics YOLOv8n (`6.46 MB`, SHA-256 `ddd5f3c6e4cf259e903105eb42ccb2e1d0c4d6b1b9ec281ea1f0e49cfb74c56c`, TorchScript exported).
- **Training data:** Clean subset of **IDD (`izzako/IDD_Detection_CPPE5`)**, `1,049` unique valid images (`train=442`, `val=293`, `test=314`), `12,636` human-annotated GT bounding boxes, `8` unified classes, `804` scene groups, `random_seed=42`, **`leakage_check_passed = true`**.
- **Training config (CPU fallback):** `8` epochs, `imgsz=320`, `batch=8`, `240` train images sampled, `duration=275.83 s` on Python 3.14.3 CPU (`PyTorch 2.16.0+cpu`). *Physical RTX 3050 GPU present, CUDA wheel unavailable on Python 3.14.*

### Held-Out Test Comparison (`150` strictly held-out IDD images, `2,121` GT boxes, `conf=0.25`, `iou=0.50`)

| Metric | Pretrained YOLOv8n (COCO baseline) | Fine-Tuned SURAKSHA-VRU YOLOv8n | Delta |
|---|---|---|---|
| Micro Precision | `0.5931` | **`0.7380`** | `+0.1449` |
| Micro Recall | `0.1457` | **`0.2032`** | `+0.0575` |
| Micro F1 | `0.2339` | **`0.3187`** | `+0.0848` |
| `mAP@50` (native) | `N/A` (COCO class mismatch) | **`0.2186`** | — |
| `mAP@50-95` (native) | `N/A` | **`0.1305`** | — |
| Avg latency (CPU `320px`) | `36.78 ms` (`27.19 FPS`) | **`35.49 ms` (`28.17 FPS`)** | `-1.29 ms` |

### Per-Class Held-Out Test Breakdown (Fine-Tuned)
| Class | GT Count | TP | FP | FN | Precision | Recall | F1 |
|---|---|---|---|---|---|---|---|
| `pedestrian` | 377 | 37 | 23 | 340 | `0.6167` | `0.0981` | `0.1693` |
| `motorcycle` | 441 | 113 | 25 | 328 | `0.8188` | `0.2562` | `0.3903` |
| `auto_rickshaw` | 106 | 18 | 20 | 88 | `0.4737` | `0.1698` | `0.2500` |
| `car` | 501 | 145 | 46 | 356 | `0.7592` | `0.2894` | `0.4191` |
| `bus` | 112 | 24 | 10 | 88 | `0.7059` | `0.2143` | `0.3288` |
| `truck` | 136 | 18 | 12 | 118 | `0.6000` | `0.1324` | `0.2169` |
| `two_wheeler_rider` | 448 | 76 | 17 | 372 | `0.8172` | `0.1696` | `0.2810` |
| `bicycle` | 0 | 0 | 0 | 0 | `0.0000` | `0.0000` | `0.0000` |

> **Honest Limitations:** Recall (`0.2032` overall; `0.0981` for pedestrians) is **too low for safety-critical road deployment** because training ran at `320px` for `8` epochs on a `240`-image CPU subset. `640px+` GPU retraining across all shards (notebook ready: `training/SURAKSHA_VRU_GPU_Training.ipynb`) is required.

## 2. Real-World Conflict Evaluation & Multi-Condition Breakdown
| Evaluation | Status | Reason / Blocker |
|---|---|---|
| Daylight / Night / Rain / Glare stratified detector metrics | `NOT EVALUABLE` | IDD shard metadata has `environmental_conditions: { "unknown": 1049 }` |
| Real-world TTC/PET estimation error | `NOT EVALUABLE` | Ground-truth calibrated roadside conflict video annotations required |
| Real-world ByteTrack ID switches / HOTA / IDF1 | `NOT EVALUABLE` | Requires annotated tracking video sequences |
| Real-world crash / fatality reduction | **NOT CLAIMED** | Requires permissioned before/after field pilot with exposure counts |

## 3. Dataset Quality Gate Action
- **`INDIAN_ROAD` (`addu1209/indian-road-dataset`)**: 300 images extracted; visual QA caught misaligned machine-generated bounding boxes (foliage/sky labeled as bus/bicycle/rider). **Quarantined and excluded from training** pending human re-annotation.
