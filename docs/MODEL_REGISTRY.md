# SURAKSHA-VRU Model Registry

Machine-readable registry: `training/evaluation/model_registry.json`

| Model Name | Format | Size | Source SHA-256 (prefix) | Dataset Version | Status |
|---|---|---:|---|---|---|
| `yolov8n` (COCO baseline) | PyTorch `.pt` | 6.55 MB | Ultralytics release v8.4.0 | COCO 80-class | `BASELINE` |
| `suraksha_vru_yolov8n` | PyTorch `.pt` | 6.46 MB | `ddd5f3c6e4cf259e` | `INDIAN-VRU-v1` (IDD) | `PENDING_HUMAN_REVIEW` |
| `suraksha_vru_yolov8n` | TorchScript `.torchscript` | 12.90 MB | `ddd5f3c6e4cf259e` | `INDIAN-VRU-v1` (IDD) | `PENDING_HUMAN_REVIEW` |

## Governance Rules
- Model weights are excluded from Git tracking via `.gitignore` (`*.pt`, `*.onnx`, `*.torchscript`).
- No trained checkpoint is auto-promoted to production without human review and held-out test verification.
- Review Ultralytics **AGPL-3.0** license terms before commercial SaaS redistribution.
