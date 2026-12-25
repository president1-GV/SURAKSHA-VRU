# SURAKSHA-VRU Model Evaluation Report

Evaluated strictly on held-out sequence-grouped **IDD** test images (`datasets/testing/`).

## Held-Out Test Comparison (150 Test Images, IoU ≥ 0.50, `imgsz=320`, `conf=0.25`)

| Model | Precision (micro) | Recall (micro) | F1 (micro) | TP | FP | FN | Avg Latency | FPS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Pretrained COCO `yolov8n.pt` | `0.5931` | `0.1457` | `0.2339` | 309 | 212 | 1812 | 36.78 ms | 27.19 |
| **Fine-Tuned `suraksha_vru_yolov8n.pt`** | **`0.7380`** | **`0.2032`** | **`0.3187`** | **431** | **153** | **1690** | **35.49 ms** | **28.17** |
| **Delta** | **`+0.1449`** | **`+0.0575`** | **`+0.0848`** | +122 | -59 | -122 | -1.29 ms | +0.98 |

## Full Native Ultralytics `val()` (314 Held-Out Test Images, 4,095 Instances)

- **mAP@50:** `0.2186` · **mAP@50:95:** `0.1305` · **Precision:** `0.443` · **Recall:** `0.227`
- **Inference speed:** `11.9 ms/image` on CPU (`Intel i7-12700H`, `torch 2.16.0+cpu`)

## Per-Class F1 Gains (Held-Out Test Set)
- `auto_rickshaw`: `0.0000 → 0.2500` (Precision `0.4737`)
- `two_wheeler_rider`: `0.0000 → 0.2810` (Precision `0.8172`)
- `motorcycle`: `0.2270 → 0.3903` (Precision `0.8188`)
- `bus`: `0.2953 → 0.3288` (Precision `0.7059`)
- `car`: `0.4284 → 0.4191` (Precision `0.7592`)
- `pedestrian`: `0.2015 → 0.1693` (Precision rose `0.3396 → 0.6167`, recall needs more GPU epochs & higher resolution)

## Machine-Readable Evidence
- `training/evaluation/model_comparison.json`
- `training/evaluation/model_comparison.png`
- `training/evaluation/advanced_training_graphs.png`
- `training/experiments/latest_experiment.json`
