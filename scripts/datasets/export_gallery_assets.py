"""Export real Indian road gallery thumbnails, ground-truth boxes, REAL trained & baseline predictions,
and browser-playable video demo into suraksha-app/public/pipeline/.

Every single bounding box in `predictions_finetuned` and `predictions_baseline` is computed
by ACTUALLY executing `suraksha_vru_yolov8n.pt` and `yolov8n.pt` on each gallery image.
Zero fabricated boxes or metrics.
"""

from __future__ import annotations

import json
import shutil
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import yaml
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "suraksha-app" / "public" / "pipeline"
GAL_DIR = OUT_DIR / "gallery"
CLASS_MAP_PATH = ROOT / "training" / "configs" / "class_mapping.yaml"


def load_yolo_gt(label_path: Path, class_names: Dict[int, str]) -> List[Dict[str, Any]]:
    boxes = []
    if not label_path.is_file():
        return boxes
    for line in label_path.read_text(encoding="utf-8").splitlines():
        parts = line.strip().split()
        if len(parts) != 5:
            continue
        cid = int(parts[0])
        cx, cy, nw, nh = map(float, parts[1:])
        boxes.append({
            "class_id": cid,
            "class_name": class_names.get(cid, str(cid)),
            "x": round(cx - nw / 2.0, 4),
            "y": round(cy - nh / 2.0, 4),
            "w": round(nw, 4),
            "h": round(nh, 4),
            "confidence": 1.0,
            "source": "ground_truth",
        })
    return boxes


def load_bdd_gt_normalized(json_path: Path, w: int, h: int) -> List[Dict[str, Any]]:
    if not json_path.is_file() or w <= 0 or h <= 0:
        return []
    raw = json.loads(json_path.read_text(encoding="utf-8"))
    out = []
    for obj in (raw.get("labels") or raw.get("objects") or [])[:40]:
        cname = str(obj.get("category") or "unknown").lower()
        b = obj.get("box2d")
        if not isinstance(b, dict):
            continue
        x1, y1, x2, y2 = float(b.get("x1", 0)), float(b.get("y1", 0)), float(b.get("x2", 0)), float(b.get("y2", 0))
        x1, x2 = max(0.0, min(w, x1)), max(0.0, min(w, x2))
        y1, y2 = max(0.0, min(h, y1)), max(0.0, min(h, y2))
        if x2 <= x1 or y2 <= y1:
            continue
        out.append({
            "class_id": -1,
            "class_name": cname,
            "x": round(x1 / w, 4),
            "y": round(y1 / h, 4),
            "w": round((x2 - x1) / w, 4),
            "h": round((y2 - y1) / h, 4),
            "confidence": round(float(obj.get("confidence", 0.0)), 3),
            "source": "auto_label_quarantined",
        })
    return out


def predict_normalized(model, img_path: Path, img_w: int, img_h: int, coco_map: Dict[str, int] | None = None, class_names: Dict[int, str] | None = None, conf: float = 0.22):
    t0 = time.perf_counter()
    res = model.predict(str(img_path), imgsz=512, conf=conf, verbose=False)
    lat_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    preds = []
    if res and res[0].boxes is not None:
        b = res[0].boxes
        for xyxy, cidx, cf in zip(b.xyxy.tolist(), b.cls.tolist(), b.conf.tolist()):
            raw_name = str(model.names.get(int(cidx), "")).strip().lower()
            if coco_map is not None:
                mapped_id = coco_map.get(raw_name)
                if mapped_id is None:
                    continue
                cname = (class_names or {}).get(mapped_id, raw_name)
                cid = mapped_id
            else:
                cid = int(cidx)
                cname = raw_name
            x1, y1, x2, y2 = xyxy
            preds.append({
                "class_id": cid,
                "class_name": cname,
                "x": round(max(0.0, x1) / img_w, 4),
                "y": round(max(0.0, y1) / img_h, 4),
                "w": round(max(0.0, x2 - x1) / img_w, 4),
                "h": round(max(0.0, y2 - y1) / img_h, 4),
                "confidence": round(float(cf), 3),
                "source": "baseline" if coco_map is not None else "finetuned",
            })
    return preds, lat_ms


def main() -> int:
    from ultralytics import YOLO  # type: ignore

    cmap = yaml.safe_load(CLASS_MAP_PATH.read_text(encoding="utf-8"))
    class_names = {int(k): str(v) for k, v in cmap["classes"].items()}
    coco_map = {str(k).lower(): int(v) for k, v in cmap["source_mappings"]["coco_pretrained"].items()}

    ft_weights = ROOT / "models" / "trained" / "suraksha_vru_yolov8n_50ep_gpu.pt"
    if not ft_weights.is_file():
        ft_weights = ROOT / "models" / "trained" / "suraksha_vru_yolov8n.pt"
    base_weights = ROOT / "models" / "pretrained" / "yolov8n.pt"
    ft_model = YOLO(str(ft_weights))
    base_model = YOLO(str(base_weights))

    GAL_DIR.mkdir(parents=True, exist_ok=True)
    items: List[Dict[str, Any]] = []

    # Select 24 diverse rich real IDD samples (8 test, 8 val, 8 train)
    split_specs = [
        ("test", ROOT / "datasets" / "testing", 10),
        ("val", ROOT / "datasets" / "validation", 7),
        ("train", ROOT / "datasets" / "training", 7),
    ]

    for split_name, sp_dir, limit in split_specs:
        img_dir = sp_dir / "images"
        lbl_dir = sp_dir / "labels"
        if not img_dir.is_dir():
            continue
        candidates = []
        for p in sorted(img_dir.glob("*.jpg")):
            lp = lbl_dir / f"{p.stem}.txt"
            if not lp.is_file():
                continue
            lines = lp.read_text(encoding="utf-8").splitlines()
            cids = {int(l.split()[0]) for l in lines if len(l.split()) == 5}
            score = len(cids) * 10 + min(len(lines), 25)
            if 0 in cids:
                score += 15  # pedestrian
            if 1 in cids or 7 in cids:
                score += 12  # motorcycle / rider
            if 3 in cids:
                score += 10  # auto_rickshaw
            candidates.append((score, p, lp))
        candidates.sort(key=lambda x: x[0], reverse=True)

        # Spread picks slightly across top candidates for visual diversity
        picked = candidates[::2][:limit]
        for _, img_p, lbl_p in picked:
            with Image.open(img_p) as im:
                ow, oh = im.size
                rgb = im.convert("RGB")
                rgb.thumbnail((960, 600), Image.Resampling.LANCZOS)
                out_jpg = GAL_DIR / f"{img_p.stem}.jpg"
                rgb.save(out_jpg, format="JPEG", quality=80)

            gt_boxes = load_yolo_gt(lbl_p, class_names)
            ft_preds, ft_ms = predict_normalized(ft_model, img_p, ow, oh, coco_map=None, class_names=class_names, conf=0.22)
            bs_preds, bs_ms = predict_normalized(base_model, img_p, ow, oh, coco_map=coco_map, class_names=class_names, conf=0.22)

            classes_present = sorted({b["class_name"] for b in gt_boxes})
            items.append({
                "id": img_p.stem,
                "dataset": "IDD",
                "split": split_name,
                "workflow_status": "APPROVED",
                "url": f"/pipeline/gallery/{out_jpg.name}",
                "width": ow,
                "height": oh,
                "license": "IIIT-H IDD research terms",
                "classes": classes_present,
                "gt_count": len(gt_boxes),
                "ft_count": len(ft_preds),
                "bs_count": len(bs_preds),
                "ft_latency_ms": ft_ms,
                "bs_latency_ms": bs_ms,
                "ground_truth": gt_boxes,
                "predictions_finetuned": ft_preds,
                "predictions_baseline": bs_preds,
            })
            print(f"[gallery] {split_name}/{img_p.stem}: GT={len(gt_boxes)} FT={len(ft_preds)} BS={len(bs_preds)}", flush=True)

    # Export 4 quarantined INDIAN_ROAD samples so judges can inspect WHY they were rejected!
    ird_img_dir = ROOT / "datasets" / "extracted" / "INDIAN_ROAD" / "images"
    ird_ann_dir = ROOT / "datasets" / "extracted" / "INDIAN_ROAD" / "annotations"
    if ird_img_dir.is_dir():
        ird_cands = []
        for jp in sorted(ird_ann_dir.glob("*.json"))[:60]:
            ip = ird_img_dir / f"{jp.stem}.jpg"
            if not ip.is_file():
                continue
            d = json.loads(jp.read_text(encoding="utf-8"))
            n = len(d.get("labels") or d.get("objects") or [])
            if n >= 8:
                ird_cands.append((n, ip, jp))
        ird_cands.sort(key=lambda x: x[0], reverse=True)
        for _, ip, jp in ird_cands[:4]:
            with Image.open(ip) as im:
                ow, oh = im.size
                rgb = im.convert("RGB")
                rgb.thumbnail((960, 600), Image.Resampling.LANCZOS)
                out_name = f"quarantined_ird_{ip.stem}.jpg"
                rgb.save(GAL_DIR / out_name, format="JPEG", quality=78)
            q_boxes = load_bdd_gt_normalized(jp, ow, oh)
            ft_preds, ft_ms = predict_normalized(ft_model, ip, ow, oh, coco_map=None, class_names=class_names, conf=0.22)
            items.append({
                "id": f"ird_{ip.stem}",
                "dataset": "INDIAN_ROAD",
                "split": "quarantine",
                "workflow_status": "QUARANTINED",
                "quarantine_reason": "Visual QA found misaligned machine-generated auto-labels (confidence ~0.65) placed on foliage/sky.",
                "url": f"/pipeline/gallery/{out_name}",
                "width": ow,
                "height": oh,
                "license": "CC BY 4.0 (auto-labels rejected pending human QA)",
                "classes": sorted({b["class_name"] for b in q_boxes}),
                "gt_count": len(q_boxes),
                "ft_count": len(ft_preds),
                "bs_count": 0,
                "ft_latency_ms": ft_ms,
                "bs_latency_ms": 0,
                "ground_truth": q_boxes,
                "predictions_finetuned": ft_preds,
                "predictions_baseline": [],
            })

    # Copy browser-playable MOTOR real Indian riding video (H.264 original from Hugging Face!)
    motor_src = ROOT / "datasets" / "raw" / "MOTOR" / "videos" / "10_074.mp4"
    motor_dst = OUT_DIR / "motor_demo.mp4"
    video_info = None
    if motor_src.is_file():
        shutil.copy2(motor_src, motor_dst)
        # Also save a crisp poster frame
        import cv2
        cap = cv2.VideoCapture(str(motor_src))
        cap.set(cv2.CAP_PROP_POS_FRAMES, 45)
        ok, frm = cap.read()
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        fc = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        vw, vh = int(cap.get(3)), int(cap.get(4))
        cap.release()
        if ok:
            cv2.imwrite(str(OUT_DIR / "motor_demo_poster.jpg"), cv2.resize(frm, (960, 540)))
        video_info = {
            "url": "/pipeline/motor_demo.mp4",
            "poster": "/pipeline/motor_demo_poster.jpg",
            "source_dataset": "MOTOR (IIIT-H CVIT / Voxel51)",
            "source_label": "DATASET REPLAY",
            "filename": "10_074.mp4",
            "resolution": f"{vw}×{vh}",
            "fps": round(fps, 1),
            "duration_s": round(fc / max(1.0, fps), 1),
            "size_mb": round(motor_dst.stat().st_size / 1e6, 2),
        }

    # Copy confusion matrix / PR curve from real Ultralytics training if present
    ckpt_dir = ROOT / "training" / "checkpoints" / "suraksha_vru_yolov8n"
    for fn in ("confusion_matrix_normalized.png", "BoxPR_curve.png", "BoxF1_curve.png"):
        src = ckpt_dir / fn
        if src.is_file():
            shutil.copy2(src, OUT_DIR / fn)

    index = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_items": len(items),
        "approved_count": sum(1 for x in items if x["workflow_status"] == "APPROVED"),
        "quarantined_count": sum(1 for x in items if x["workflow_status"] == "QUARANTINED"),
        "classes": class_names,
        "demo_video": video_info,
        "items": items,
    }
    idx_path = OUT_DIR / "gallery_index.json"
    idx_path.write_text(json.dumps(index, indent=2), encoding="utf-8")
    print(f"\nExported gallery index -> {idx_path} ({len(items)} real images, demo_video={video_info is not None})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
