"""SURAKSHA-VRU real YOLO fine-tuning pipeline with hardware detection & experiment tracking.

Produces:
  - Fine-tuned weights copied to models/trained/suraksha_vru_<arch>.pt
  - Ultralytics training curves & confusion matrix
  - Styled 2x5 Advanced Training Graphs (training/evaluation/advanced_training_graphs.png)
  - Reproducible experiment record (training/experiments/latest_experiment.json)
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import platform
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import psutil
import torch

ROOT = Path(__file__).resolve().parents[1]
MODELS_PRETRAINED = ROOT / "models" / "pretrained"
MODELS_TRAINED = ROOT / "models" / "trained"
EXP_DIR = ROOT / "training" / "experiments"
EVAL_DIR = ROOT / "training" / "evaluation"
CKPT_DIR = ROOT / "training" / "checkpoints"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def detect_hardware() -> Dict[str, Any]:
    cuda = torch.cuda.is_available()
    info: Dict[str, Any] = {
        "os": platform.platform(),
        "python": platform.python_version(),
        "torch": torch.__version__,
        "cuda_available": cuda,
        "cpu_count": psutil.cpu_count(logical=True),
        "ram_total_gb": round(psutil.virtual_memory().total / (1024 ** 3), 2),
        "ram_available_gb": round(psutil.virtual_memory().available / (1024 ** 3), 2),
        "device": "0" if cuda else "cpu",
    }
    if cuda:
        props = torch.cuda.get_device_properties(0)
        info["gpu_name"] = props.name
        info["gpu_vram_gb"] = round(props.total_memory / (1024 ** 3), 2)
    else:
        # Report physical NVIDIA GPU if present even when PyTorch build is CPU-only
        try:
            import subprocess
            out = subprocess.check_output(
                ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                text=True,
                timeout=5,
            ).strip()
            info["physical_gpu_detected"] = out
            info["note"] = "PyTorch build is CPU-only; training executes on CPU fallback. Install CUDA PyTorch wheel on Python 3.12/3.13 or run on GPU cloud for faster multi-epoch full-dataset runs."
        except Exception:
            pass
    return info


def render_advanced_training_graphs(results_csv: Path, out_png: Path, title_suffix: str = "") -> bool:
    """Render 2x5 Advanced Training Graphs directly from real Ultralytics results.csv."""
    if not results_csv.is_file():
        return False
    rows: List[Dict[str, str]] = []
    with results_csv.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append({k.strip(): v.strip() for k, v in r.items() if k})
    if not rows:
        return False

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np

    epochs = [float(r.get("epoch", i + 1)) for i, r in enumerate(rows)]
    panels = [
        ("train/box_loss", "train/box_loss"),
        ("train/cls_loss", "train/cls_loss"),
        ("train/dfl_loss", "train/dfl_loss"),
        ("metrics/precision(B)", "metrics/precision(B)"),
        ("metrics/recall(B)", "metrics/recall(B)"),
        ("val/box_loss", "val/box_loss"),
        ("val/cls_loss", "val/cls_loss"),
        ("val/dfl_loss", "val/dfl_loss"),
        ("metrics/mAP50(B)", "metrics/mAP50(B)"),
        ("metrics/mAP50-95(B)", "metrics/mAP50-95(B)"),
    ]

    fig, axes = plt.subplots(2, 5, figsize=(16, 6.8), dpi=140)
    fig.patch.set_facecolor("#ffffff")
    fig.suptitle(f"Advanced Training Graphs — SURAKSHA-VRU {title_suffix}".strip(), fontsize=13, fontweight="bold", y=0.98)

    for ax, (col, label) in zip(axes.flat, panels):
        vals = []
        valid_ep = []
        for ep, r in zip(epochs, rows):
            if col in r and r[col] not in ("", "nan", "NaN"):
                try:
                    vals.append(float(r[col]))
                    valid_ep.append(ep)
                except ValueError:
                    pass
        if vals:
            ax.plot(valid_ep, vals, marker="o", markersize=4, linewidth=1.8, color="#2563eb", label="results")
            if len(vals) >= 3:
                kernel = np.ones(3) / 3.0
                smooth = np.convolve(vals, kernel, mode="valid")
                ax.plot(valid_ep[1:-1], smooth, linestyle="--", linewidth=1.4, color="#f59e0b", label="smooth")
        ax.set_title(label, fontsize=9.5, fontweight="semibold")
        ax.grid(True, linestyle=":", alpha=0.45)
        ax.tick_params(labelsize=8)
        if label == "train/box_loss" and vals:
            ax.legend(fontsize=7, loc="upper right")

    plt.tight_layout(rect=[0, 0, 1, 0.94])
    out_png.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_png)
    plt.close(fig)
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="SURAKSHA-VRU real YOLO fine-tuning")
    parser.add_argument("--data-yaml", type=Path, default=ROOT / "datasets" / "training" / "suraksha_vru.yaml")
    parser.add_argument("--manifest", type=Path, default=ROOT / "datasets" / "manifests" / "dataset_split_manifest.json")
    parser.add_argument("--model", default="yolov8n.pt", help="Pretrained YOLO weights")
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--imgsz", type=int, default=416)
    parser.add_argument("--batch", type=int, default=8)
    parser.add_argument("--patience", type=int, default=5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--max-train-images", type=int, default=0, help="Optional cap for fast local CPU experiments (0 = use all)")
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--confirm-license", action="store_true", help="Confirm license compliance for dataset & model")
    parser.add_argument("--run-name", default="suraksha_vru_yolov8n")
    args = parser.parse_args()

    if not args.confirm_license:
        print("Refusing to train: pass --confirm-license after verifying dataset & model licenses.", file=sys.stderr)
        return 2
    if not args.manifest.is_file():
        print(f"Split manifest missing: {args.manifest}", file=sys.stderr)
        return 2
    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    if not manifest.get("leakage_check_passed"):
        print("Refusing to train: leakage_check_passed is False.", file=sys.stderr)
        return 2
    if not args.data_yaml.is_file():
        print(f"Dataset YAML missing: {args.data_yaml}", file=sys.stderr)
        return 2

    hw = detect_hardware()
    print("Hardware:", json.dumps(hw, indent=2), flush=True)

    MODELS_PRETRAINED.mkdir(parents=True, exist_ok=True)
    MODELS_TRAINED.mkdir(parents=True, exist_ok=True)
    EXP_DIR.mkdir(parents=True, exist_ok=True)
    EVAL_DIR.mkdir(parents=True, exist_ok=True)
    CKPT_DIR.mkdir(parents=True, exist_ok=True)

    # Optionally build a deterministic capped train yaml for fast CPU runs
    data_yaml_to_use = args.data_yaml
    if args.max_train_images > 0:
        import yaml
        cfg = yaml.safe_load(args.data_yaml.read_text(encoding="utf-8"))
        base_path = Path(cfg["path"])
        all_train = sorted((base_path / cfg["train"]).glob("*.jpg"))
        capped = all_train[: args.max_train_images]
        list_file = EXP_DIR / f"{args.run_name}_train_subset.txt"
        list_file.write_text("\n".join(str(p.resolve()) for p in capped) + "\n", encoding="utf-8")
        cfg_sub = dict(cfg)
        cfg_sub["train"] = str(list_file.resolve())
        sub_yaml = EXP_DIR / f"{args.run_name}_data_subset.yaml"
        sub_yaml.write_text(yaml.safe_dump(cfg_sub, sort_keys=False), encoding="utf-8")
        data_yaml_to_use = sub_yaml
        print(f"Using deterministic training subset: {len(capped)}/{len(all_train)} images", flush=True)

    from ultralytics import YOLO  # type: ignore

    base_weights_path = MODELS_PRETRAINED / Path(args.model).name
    load_target = str(base_weights_path) if base_weights_path.is_file() else args.model
    model = YOLO(load_target)

    # Copy downloaded pretrained weights into models/pretrained if fetched to cwd
    if not base_weights_path.is_file() and (Path.cwd() / Path(args.model).name).is_file():
        shutil.copy2(Path.cwd() / Path(args.model).name, base_weights_path)

    t0 = time.monotonic()
    results = model.train(
        data=str(data_yaml_to_use),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=hw["device"],
        workers=0,  # Windows RAM-safe
        patience=args.patience,
        seed=args.seed,
        project=str(CKPT_DIR),
        name=args.run_name,
        exist_ok=True,
        resume=args.resume,
        verbose=True,
        plots=True,
        cache=False,
    )
    duration_s = round(time.monotonic() - t0, 2)

    save_dir = Path(results.save_dir)
    best_pt = save_dir / "weights" / "best.pt"
    last_pt = save_dir / "weights" / "last.pt"
    results_csv = save_dir / "results.csv"

    trained_copy = MODELS_TRAINED / f"{args.run_name}.pt"
    if best_pt.is_file():
        shutil.copy2(best_pt, trained_copy)

    graph_png = EVAL_DIR / "advanced_training_graphs.png"
    render_advanced_training_graphs(results_csv, graph_png, title_suffix=f"({args.run_name}, {args.epochs} epochs)")

    # Extract per-epoch metrics from real results.csv
    epoch_history = []
    if results_csv.is_file():
        with results_csv.open("r", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                clean_row = {}
                for k, v in row.items():
                    if not k:
                        continue
                    try:
                        clean_row[k.strip()] = round(float(v.strip()), 5)
                    except ValueError:
                        clean_row[k.strip()] = v.strip()
                epoch_history.append(clean_row)

    final_metrics = epoch_history[-1] if epoch_history else {}
    experiment = {
        "run_name": args.run_name,
        "status": "COMPLETED" if trained_copy.is_file() else "COMPLETED_NO_BEST_PT",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "duration_s": duration_s,
        "hardware": hw,
        "config": {
            "base_model": args.model,
            "epochs": args.epochs,
            "imgsz": args.imgsz,
            "batch": args.batch,
            "patience": args.patience,
            "seed": args.seed,
            "max_train_images": args.max_train_images,
            "data_yaml": str(data_yaml_to_use.relative_to(ROOT)),
        },
        "dataset_summary": {
            "split_counts": manifest.get("split_counts"),
            "classes": manifest.get("classes"),
            "leakage_check_passed": manifest.get("leakage_check_passed"),
        },
        "artifacts": {
            "best_checkpoint": str(best_pt.relative_to(ROOT)) if best_pt.is_file() else None,
            "last_checkpoint": str(last_pt.relative_to(ROOT)) if last_pt.is_file() else None,
            "trained_model_copy": str(trained_copy.relative_to(ROOT)) if trained_copy.is_file() else None,
            "trained_model_sha256": sha256_file(trained_copy) if trained_copy.is_file() else None,
            "trained_model_size_mb": round(trained_copy.stat().st_size / 1e6, 2) if trained_copy.is_file() else None,
            "results_csv": str(results_csv.relative_to(ROOT)) if results_csv.is_file() else None,
            "advanced_training_graphs": str(graph_png.relative_to(ROOT)) if graph_png.is_file() else None,
        },
        "final_val_metrics": final_metrics,
        "epoch_history": epoch_history,
        "promotion_status": "PENDING_HUMAN_REVIEW",
    }
    exp_path = EXP_DIR / "latest_experiment.json"
    exp_path.write_text(json.dumps(experiment, indent=2), encoding="utf-8")
    (EXP_DIR / f"{args.run_name}_{int(time.time())}.json").write_text(json.dumps(experiment, indent=2), encoding="utf-8")
    print(f"\nSaved experiment -> {exp_path}", flush=True)
    print(f"Duration: {duration_s}s | Model: {trained_copy} | Graphs: {graph_png}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
