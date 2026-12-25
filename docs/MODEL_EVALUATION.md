# SURAKSHA-VRU Model Evaluation Report

Evaluated strictly on held-out sequence-grouped **IIIT Hyderabad IDD Detection** test images (`datasets/testing/`, free open-access subset `INDIAN-VRU-v2`: 1,755 unique valid images, 20,313 human-annotated boxes, zero sequence leakage).

## Latest Run — 50-Epoch RTX 3050 GPU (`suraksha_vru_yolov8n_50ep_gpu.pt`, `imgsz=512`)

**Hardware:** `NVIDIA GeForce RTX 3050 Laptop GPU` (4.0 GB VRAM), `torch 2.11.0+cu128`  
**Training duration:** `2,247.55s` (37m 27s) across 50 epochs (`patience=12`, `batch=8`)  
**Training val split (506 imgs / 6,529 instances):** `P=0.665`, `R=0.346`, `mAP@50=0.391`, `mAP@50-95=0.243` (`4.6 ms/img` forward pass)

### Held-Out Test Comparison (200 Test Images, IoU ≥ 0.50, `imgsz=512`, `conf=0.25`)

| Model | Precision (micro) | Recall (micro) | F1 (micro) | TP | FP | FN | Avg Latency | FPS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Pretrained COCO `yolov8n.pt` | `0.6180` | `0.1982` | `0.3001` | 589 | 364 | 2,383 | 55.91 ms | 17.88 |
| **Fine-Tuned `suraksha_vru_yolov8n_50ep_gpu.pt`** | **`0.7416`** | **`0.3631`** | **`0.4875`** | **1,079** | **376** | **1,893** | 58.94 ms | 16.97 |
| **Delta** | **`+0.1236`** | **`+0.1649`** | **`+0.1874`** | +490 | +12 | -490 | +3.03 ms | -0.91 |

### Full Native Ultralytics `val()` (517 Held-Out Test Images, 6,638 Instances)
- **mAP@50:** `0.3890` (up from `0.2186` on 8-epoch CPU baseline — **+78% relative**)
- **mAP@50:95:** `0.2396` (up from `0.1305` — **+84% relative**)
- **Precision:** `0.644` · **Recall:** `0.351`
- **GPU raw forward inference:** `7.1 ms/image` (~140 FPS)

### Per-Class Held-Out F1 (COCO Baseline → 50-Epoch GPU Fine-Tuned)
| Class | GT Count | Baseline P / R / F1 | Fine-Tuned P / R / F1 |
|---|---:|---:|---:|
| `pedestrian` | 509 | `0.367 / 0.224 / 0.278` | **`0.786 / 0.224 / 0.349`** |
| `motorcycle` | 584 | `0.869 / 0.194 / 0.317` | **`0.773 / 0.426 / 0.550`** |
| `auto_rickshaw` | 165 | `0.000 / 0.000 / 0.000` | **`0.683 / 0.418 / 0.519`** |
| `two_wheeler_rider` | 604 | `0.000 / 0.000 / 0.000` | **`0.761 / 0.348 / 0.477`** |
| `car` | 705 | `0.795 / 0.386 / 0.520` | **`0.762 / 0.431 / 0.551`** |
| `bus` | 183 | `0.689 / 0.230 / 0.344` | **`0.637 / 0.355 / 0.456`** |
| `truck` | 222 | `0.440 / 0.216 / 0.290` | **`0.618 / 0.306 / 0.410`** |

## Previous Baseline Run — 8-Epoch CPU (`suraksha_vru_yolov8n.pt`, `imgsz=320`)
- 150 test imgs: `P=0.7380`, `R=0.2032`, `F1=0.3187` (`+0.0848` over COCO); native `val()` 314 imgs: `mAP@50=0.2186`, `mAP@50:95=0.1305`.
- Preserved in `training/evaluation/model_comparison_prev_320_150.json`.

## Machine-Readable Evidence
- `training/evaluation/model_comparison.json`
- `training/evaluation/model_comparison.png`
- `training/evaluation/advanced_training_graphs.png`
- `training/experiments/latest_experiment.json`
