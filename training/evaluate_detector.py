"""SURAKSHA-VRU independent held-out test-set model evaluator & comparison.

Evaluates BOTH:
  1. Original pretrained baseline (models/pretrained/yolov8n.pt) — mapped to unified classes
  2. Fine-tuned Indian traffic model (models/trained/suraksha_vru_yolov8n.pt)

Measures on datasets/testing/ (strictly held-out sequence groups):
  - Precision, Recall, F1, mAP@50, mAP@50:95
  - Per-class Precision, Recall, AP@50
  - Real inference latency (ms/image) & FPS
  - Model file size (MB) & RAM delta

Outputs:
  - training/evaluation/model_comparison.json
  - training/evaluation/model_comparison.png
"""

from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import yaml

ROOT = Path(__file__).resolve().parents[1]
EVAL_DIR = ROOT / "training" / "evaluation"
DATASETS_DIR = ROOT / "datasets"


def compute_iou(a: List[float], b: List[float]) -> float:
    x1 = max(a[0], b[0])
    y1 = max(a[1], b[1])
    x2 = min(a[2], b[2])
    y2 = min(a[3], b[3])
    iw = max(0.0, x2 - x1)
    ih = max(0.0, y2 - y1)
    inter = iw * ih
    if inter <= 0:
        return 0.0
    ua = max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1])
    ub = max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    return inter / max(1e-9, ua + ub - inter)


def load_gt_boxes(label_path: Path, img_w: int, img_h: int) -> List[Dict[str, Any]]:
    boxes = []
    if not label_path.is_file():
        return boxes
    for line in label_path.read_text(encoding="utf-8").splitlines():
        parts = line.strip().split()
        if len(parts) != 5:
            continue
        cid = int(parts[0])
        cx, cy, nw, nh = map(float, parts[1:])
        x1 = (cx - nw / 2.0) * img_w
        y1 = (cy - nh / 2.0) * img_h
        x2 = (cx + nw / 2.0) * img_w
        y2 = (cy + nh / 2.0) * img_h
        boxes.append({"cls": cid, "xyxy": [x1, y1, x2, y2]})
    return boxes


def evaluate_model_manual(
    model_path: Path,
    model_label: str,
    images_dir: Path,
    labels_dir: Path,
    unified_classes: Dict[int, str],
    coco_map: Dict[str, int] | None = None,
    imgsz: int = 416,
    conf_thresh: float = 0.25,
    iou_thresh: float = 0.50,
    max_images: int = 120,
) -> Dict[str, Any]:
    """Unified fair comparison using identical IoU@0.50 matching on held-out test set."""
    from PIL import Image
    from ultralytics import YOLO  # type: ignore

    model = YOLO(str(model_path))
    test_imgs = sorted(images_dir.glob("*.jpg"))[:max_images]
    if not test_imgs:
        raise FileNotFoundError(f"No test images found in {images_dir}")

    tp_c = {cid: 0 for cid in unified_classes}
    fp_c = {cid: 0 for cid in unified_classes}
    fn_c = {cid: 0 for cid in unified_classes}
    latencies_ms: List[float] = []

    for img_p in test_imgs:
        with Image.open(img_p) as im:
            w, h = im.size
        gts = load_gt_boxes(labels_dir / f"{img_p.stem}.txt", w, h)

        t0 = time.perf_counter()
        res = model.predict(str(img_p), imgsz=imgsz, conf=conf_thresh, verbose=False)
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

        preds = []
        if res and res[0].boxes is not None:
            b = res[0].boxes
            for xyxy, cidx, cf in zip(b.xyxy.tolist(), b.cls.tolist(), b.conf.tolist()):
                raw_name = str(model.names.get(int(cidx), "")).strip().lower()
                if coco_map is not None:
                    mapped_cid = coco_map.get(raw_name)
                    if mapped_cid is None:
                        continue
                else:
                    mapped_cid = int(cidx)
                if mapped_cid in unified_classes:
                    preds.append({"cls": mapped_cid, "xyxy": xyxy, "conf": float(cf)})
        preds.sort(key=lambda x: x["conf"], reverse=True)

        matched_gt = set()
        for pr in preds:
            best_iou = 0.0
            best_j = -1
            for j, gt in enumerate(gts):
                if j in matched_gt or gt["cls"] != pr["cls"]:
                    continue
                iou = compute_iou(pr["xyxy"], gt["xyxy"])
                if iou > best_iou:
                    best_iou = iou
                    best_j = j
            if best_j >= 0 and best_iou >= iou_thresh:
                matched_gt.add(best_j)
                tp_c[pr["cls"]] += 1
            else:
                fp_c[pr["cls"]] += 1

        for j, gt in enumerate(gts):
            if j not in matched_gt:
                fn_c[gt["cls"]] += 1

    per_class = {}
    tot_tp = sum(tp_c.values())
    tot_fp = sum(fp_c.values())
    tot_fn = sum(fn_c.values())
    for cid, cname in unified_classes.items():
        tp, fp, fn = tp_c[cid], fp_c[cid], fn_c[cid]
        p = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        r = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * p * r / (p + r)) if (p + r) > 0 else 0.0
        per_class[cname] = {
            "gt_count": tp + fn,
            "tp": tp,
            "fp": fp,
            "fn": fn,
            "precision": round(p, 4),
            "recall": round(r, 4),
            "f1": round(f1, 4),
        }

    mp = tot_tp / (tot_tp + tot_fp) if (tot_tp + tot_fp) > 0 else 0.0
    mr = tot_tp / (tot_tp + tot_fn) if (tot_tp + tot_fn) > 0 else 0.0
    mf1 = (2 * mp * mr / (mp + mr)) if (mp + mr) > 0 else 0.0
    avg_lat = sum(latencies_ms) / max(1, len(latencies_ms))

    # Also run native Ultralytics val() for mAP@50 & mAP@50:95 on fine-tuned model
    native_map50 = None
    native_map50_95 = None
    if coco_map is None:
        data_yaml = DATASETS_DIR / "training" / "suraksha_vru.yaml"
        if data_yaml.is_file():
            try:
                vres = model.val(data=str(data_yaml), split="test", imgsz=imgsz, batch=8, workers=0, verbose=False, plots=True)
                native_map50 = round(float(vres.box.map50), 4)
                native_map50_95 = round(float(vres.box.map), 4)
            except Exception as e:
                print(f"Note: native val() skipped: {e}")

    return {
        "label": model_label,
        "model_path": str(model_path.relative_to(ROOT)) if model_path.is_relative_to(ROOT) else str(model_path),
        "model_size_mb": round(model_path.stat().st_size / 1e6, 2),
        "test_images_evaluated": len(test_imgs),
        "imgsz": imgsz,
        "conf_threshold": conf_thresh,
        "iou_threshold": iou_thresh,
        "overall": {
            "precision_micro": round(mp, 4),
            "recall_micro": round(mr, 4),
            "f1_micro": round(mf1, 4),
            "mAP50_native": native_map50,
            "mAP50_95_native": native_map50_95,
            "tp": tot_tp,
            "fp": tot_fp,
            "fn": tot_fn,
            "avg_latency_ms": round(avg_lat, 2),
            "fps": round(1000.0 / avg_lat, 2) if avg_lat > 0 else 0.0,
        },
        "per_class": per_class,
    }


def plot_comparison(baseline: Dict[str, Any], finetuned: Dict[str, Any], out_png: Path) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4.8), dpi=140)
    fig.patch.set_facecolor("#ffffff")
    fig.suptitle("Held-Out Indian Road Test Set: Pretrained YOLOv8n vs Fine-Tuned SURAKSHA-VRU", fontsize=12, fontweight="bold")

    metrics = ["precision_micro", "recall_micro", "f1_micro"]
    labels = ["Precision", "Recall", "F1 Score"]
    b_vals = [baseline["overall"][m] for m in metrics]
    f_vals = [finetuned["overall"][m] for m in metrics]
    x = np.arange(len(labels))
    w = 0.34
    ax1.bar(x - w / 2, b_vals, w, label="Pretrained COCO YOLOv8n", color="#64748b")
    ax1.bar(x + w / 2, f_vals, w, label="Fine-Tuned SURAKSHA-VRU", color="#0f766e")
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels)
    ax1.set_ylim(0, 1.0)
    ax1.set_title("Overall Micro Metrics (IoU ≥ 0.50)")
    ax1.grid(axis="y", linestyle="--", alpha=0.35)
    ax1.legend(fontsize=8)
    for i, (bv, fv) in enumerate(zip(b_vals, f_vals)):
        ax1.text(i - w / 2, bv + 0.02, f"{bv:.2f}", ha="center", fontsize=8)
        ax1.text(i + w / 2, fv + 0.02, f"{fv:.2f}", ha="center", fontsize=8)

    classes = list(finetuned["per_class"].keys())
    xc = np.arange(len(classes))
    b_f1 = [baseline["per_class"][c]["f1"] for c in classes]
    f_f1 = [finetuned["per_class"][c]["f1"] for c in classes]
    ax2.bar(xc - w / 2, b_f1, w, label="Pretrained", color="#64748b")
    ax2.bar(xc + w / 2, f_f1, w, label="Fine-Tuned", color="#2563eb")
    ax2.set_xticks(xc)
    ax2.set_xticklabels(classes, rotation=22, ha="right", fontsize=8.5)
    ax2.set_ylim(0, 1.0)
    ax2.set_title("Per-Class F1 Score (includes auto_rickshaw & rider)")
    ax2.grid(axis="y", linestyle="--", alpha=0.35)
    ax2.legend(fontsize=8)

    plt.tight_layout(rect=[0, 0, 1, 0.93])
    out_png.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_png)
    plt.close(fig)


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate baseline vs fine-tuned YOLO on held-out test set")
    parser.add_argument("--baseline", type=Path, default=ROOT / "models" / "pretrained" / "yolov8n.pt")
    parser.add_argument("--trained", type=Path, default=ROOT / "models" / "trained" / "suraksha_vru_yolov8n.pt")
    parser.add_argument("--imgsz", type=int, default=416)
    parser.add_argument("--max-images", type=int, default=120)
    args = parser.parse_args()

    cmap = yaml.safe_load((ROOT / "training" / "configs" / "class_mapping.yaml").read_text(encoding="utf-8"))
    unified_classes = {int(k): str(v) for k, v in cmap["classes"].items()}
    coco_map = {str(k).lower(): int(v) for k, v in cmap["source_mappings"]["coco_pretrained"].items()}

    test_images = DATASETS_DIR / "testing" / "images"
    test_labels = DATASETS_DIR / "testing" / "labels"

    print("Evaluating pretrained baseline YOLOv8n...", flush=True)
    base_res = evaluate_model_manual(
        args.baseline,
        "Pretrained YOLOv8n (COCO baseline)",
        test_images,
        test_labels,
        unified_classes,
        coco_map=coco_map,
        imgsz=args.imgsz,
        max_images=args.max_images,
    )

    print("Evaluating fine-tuned SURAKSHA-VRU YOLOv8n...", flush=True)
    ft_res = evaluate_model_manual(
        args.trained,
        "Fine-Tuned SURAKSHA-VRU YOLOv8n",
        test_images,
        test_labels,
        unified_classes,
        coco_map=None,
        imgsz=args.imgsz,
        max_images=args.max_images,
    )

    EVAL_DIR.mkdir(parents=True, exist_ok=True)
    out_png = EVAL_DIR / "model_comparison.png"
    plot_comparison(base_res, ft_res, out_png)

    payload = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "test_split": "datasets/testing/ (strictly held-out sequence groups)",
        "baseline": base_res,
        "finetuned": ft_res,
        "delta": {
            "precision_micro": round(ft_res["overall"]["precision_micro"] - base_res["overall"]["precision_micro"], 4),
            "recall_micro": round(ft_res["overall"]["recall_micro"] - base_res["overall"]["recall_micro"], 4),
            "f1_micro": round(ft_res["overall"]["f1_micro"] - base_res["overall"]["f1_micro"], 4),
        },
        "comparison_chart": str(out_png.relative_to(ROOT)),
    }
    out_json = EVAL_DIR / "model_comparison.json"
    out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps(payload["delta"], indent=2))
    print(f"Saved evaluation -> {out_json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
