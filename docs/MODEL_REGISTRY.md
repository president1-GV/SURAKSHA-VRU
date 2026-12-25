# SURAKSHA-VRU Model Registry

Machine-readable registry: `training/evaluation/model_registry.json`

| Model Name | Format | Size | Source SHA-256 (prefix) | Dataset Version | mAP@50 (Test) | Status |
|---|---|---:|---|---|---:|---|
| `yolov8n` (COCO baseline) | PyTorch `.pt` | 6.55 MB | Ultralytics release v8.4.0 | COCO 80-class | N/A (6/8 classes) | `BASELINE` |
| `suraksha_vru_yolov8n` (8 ep CPU) | PyTorch `.pt` / TorchScript | 6.46 / 12.90 MB | `ddd5f3c6e4cf259e` | `INDIAN-VRU-v1` (IDD) | `0.2186` | `ARCHIVED` |
| **`suraksha_vru_yolov8n_50ep_gpu`** | PyTorch `.pt` | **6.48 MB** | **`ba040d25dc2ed1a5`** | **`INDIAN-VRU-v2` (IDD)** | **`0.3890`** | `PENDING_HUMAN_REVIEW` |
| **`suraksha_vru_yolov8n_50ep_gpu`** | TorchScript `.torchscript` | **12.94 MB** | **`ba040d25dc2ed1a5`** | **`INDIAN-VRU-v2` (IDD)** | **`0.3890`** | `PENDING_HUMAN_REVIEW` |

## Governance Rules
- Model weights are excluded from Git tracking via `.gitignore` (`*.pt`, `*.onnx`, `*.torchscript`).
- No trained checkpoint is auto-promoted to field deployment without human review and held-out test verification.
- Review Ultralytics **AGPL-3.0** license terms before commercial SaaS redistribution.
