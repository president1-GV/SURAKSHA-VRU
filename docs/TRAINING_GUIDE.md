# SURAKSHA-VRU Training, Evaluation & Live Camera Guide

## Reproducible Local Training
```powershell
# Train YOLOv8n on verified human-annotated IDD ground truth
python training/train_detector.py --model yolov8n.pt --epochs 8 --imgsz 320 --batch 8 --max-train-images 240 --run-name suraksha_vru_yolov8n --confirm-license

# Evaluate baseline COCO YOLOv8n vs fine-tuned model on strictly held-out test split
python training/evaluate_detector.py --imgsz 320 --max-images 120

# Export to ONNX (optional)
python training/export_model.py --format onnx --imgsz 320

# Run real image side-by-side & 4-panel ByteTrack video intelligence demos
python ai_engine/inference/run_demo_visuals.py

# Refresh lightweight public snapshot for Next.js / Vercel dashboard
python scripts/datasets/export_dashboard_snapshot.py
```

## Enabling GPU Acceleration (RTX 3050 Laptop GPU / Cloud GPU)
The current Windows Python 3.14 environment ships with `torch 2.16.0+cpu`, so local training runs on CPU fallback even though an `NVIDIA GeForce RTX 3050 Laptop GPU (4096 MiB VRAM)` is physically present.

For full-dataset multi-epoch GPU training (`--imgsz 640 --epochs 50 --batch 16 --max-train-images 0`):
1. Use a Python 3.12/3.13 virtualenv with CUDA-enabled PyTorch wheels (`--index-url https://download.pytorch.org/whl/cu124`) or an authorized cloud GPU (Colab / Kaggle / RunPod).
2. Run the exact same `training/train_detector.py` command — it auto-detects CUDA and switches `device="0"`.

## Live Camera & Authorized CCTV Monitoring
```powershell
# Local webcam preview/worker (explicit opt-in permission flag required)
python cv-engine/worker.py --source 0 --weights models/trained/suraksha_vru_yolov8n.pt --allow-local --max-frames 300

# Authorized RTSP camera (private LAN IPs require --allow-local after written permission)
python cv-engine/worker.py --source rtsp://USER:PASS@CAMERA_IP:554/stream1 --weights models/trained/suraksha_vru_yolov8n.pt --allow-local --push-supabase
```

- Cloud metadata / loopback / unapproved private IPs are blocked by SSRF validation in `cv-engine/worker.py`.
- Without valid ground-plane homography calibration, the risk engine explicitly operates in `UNCALIBRATED_IMAGE_SPACE` and refuses to emit fabricated meter-based TTC or km/h speeds.
- Recorded dataset clips are **always** watermarked `DATASET REPLAY` and never substituted for a failed live camera.
