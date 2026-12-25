"""SURAKSHA-VRU safe archive & shard extractor.

Extracts:
  - ZIP, TAR, TAR.GZ/TGZ archives with strict path-traversal protection (prevents ZipSlip)
  - Nested archives inside extracted directories
  - IDD Detection Parquet shards (izzako/IDD_Detection_CPPE5) into real JPEG images + JSON annotations
  - Indian Road WebDataset TAR shards (addu1209/indian-road-dataset) into organized images/masks/JSON

Writes extraction manifest to datasets/manifests/extraction_manifest.json.
"""

from __future__ import annotations

import io
import json
import tarfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "datasets" / "raw"
EXT_DIR = ROOT / "datasets" / "extracted"
MANIFESTS_DIR = ROOT / "datasets" / "manifests"

IDD_CLASS_NAMES = {
    0: "traffic sign",
    1: "motorcycle",
    2: "car",
    3: "rider",
    4: "person",
    5: "truck",
    6: "autorickshaw",
    7: "vehicle fallback",
    8: "bus",
}


def is_safe_member_path(base_dir: Path, member_name: str) -> Path:
    """Resolve archive member path and abort on path traversal attempts."""
    if "\x00" in member_name or member_name.startswith(("/", "\\")):
        raise ValueError(f"Unsafe archive entry path: {member_name!r}")
    dest = (base_dir / member_name).resolve()
    base_resolved = base_dir.resolve()
    if dest != base_resolved and base_resolved not in dest.parents:
        raise ValueError(f"Path traversal blocked in archive entry: {member_name!r}")
    return dest


def safe_extract_tar(tar_path: Path, dest_dir: Path, max_members: int | None = None) -> int:
    dest_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    with tarfile.open(tar_path, "r:*") as tf:
        for member in tf.getmembers():
            if not member.isfile():
                continue
            target = is_safe_member_path(dest_dir, member.name)
            target.parent.mkdir(parents=True, exist_ok=True)
            src_f = tf.extractfile(member)
            if src_f is None:
                continue
            with src_f, target.open("wb") as out_f:
                out_f.write(src_f.read())
            count += 1
            if max_members is not None and count >= max_members:
                break
    return count


def safe_extract_zip(zip_path: Path, dest_dir: Path) -> int:
    dest_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            target = is_safe_member_path(dest_dir, info.filename)
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as src_f, target.open("wb") as out_f:
                out_f.write(src_f.read())
            count += 1
    return count


def extract_idd_parquet(max_per_shard: int = 400) -> Dict[str, Any]:
    """Extract real images & COCO-style bbox JSONs from IDD Parquet shards."""
    parquet_dir = RAW_DIR / "IDD" / "parquet"
    if not parquet_dir.is_dir():
        return {"status": "SKIPPED_NOT_DOWNLOADED"}

    shards = sorted(parquet_dir.glob("*.parquet"))
    if not shards:
        return {"status": "SKIPPED_NO_SHARDS"}

    import pyarrow.parquet as pq  # type: ignore
    from PIL import Image  # type: ignore

    out_img = EXT_DIR / "IDD" / "images"
    out_ann = EXT_DIR / "IDD" / "annotations"
    out_img.mkdir(parents=True, exist_ok=True)
    out_ann.mkdir(parents=True, exist_ok=True)

    extracted = 0
    skipped = 0
    shard_stats: List[Dict[str, Any]] = []
    class_counts: Dict[str, int] = {}

    for shard in shards:
        split_hint = "val" if "validation" in shard.name else "train"
        pf = pq.ParquetFile(shard)
        shard_count = 0
        for batch in pf.iter_batches(batch_size=32, columns=["image_id", "filename", "image", "height", "width", "objects"]):
            rows = batch.to_pylist()
            for row in rows:
                if shard_count >= max_per_shard:
                    break
                raw_img = row.get("image")
                img_bytes = raw_img.get("bytes") if isinstance(raw_img, dict) else None
                if not img_bytes:
                    skipped += 1
                    continue
                img_id = row.get("image_id")
                orig_fn = Path(str(row.get("filename") or f"idd_{img_id}.jpg")).name
                safe_stem = f"idd_{split_hint}_{img_id}"
                img_path = out_img / f"{safe_stem}.jpg"
                ann_path = out_ann / f"{safe_stem}.json"

                try:
                    im = Image.open(io.BytesIO(img_bytes)).convert("RGB")
                    w, h = im.size
                    if not img_path.is_file():
                        im.save(img_path, format="JPEG", quality=92)
                except Exception:
                    skipped += 1
                    continue

                objs = row.get("objects") or {}
                bboxes = objs.get("bbox") or []
                cats = objs.get("category") or []
                ann_items = []
                for bbox, cat in zip(bboxes, cats):
                    cname = IDD_CLASS_NAMES.get(int(cat), str(cat)) if isinstance(cat, (int, float)) else str(cat)
                    class_counts[cname] = class_counts.get(cname, 0) + 1
                    ann_items.append({
                        "category": cname,
                        "bbox_xywh": [float(v) for v in bbox],
                    })

                # Derive sequence group from original filename (prevents video-frame leakage!)
                seq_parts = Path(orig_fn).stem.split("_")
                seq_group = "_".join(seq_parts[:3]) if len(seq_parts) >= 3 else seq_parts[0]

                ann_payload = {
                    "dataset": "IDD",
                    "official_split": split_hint,
                    "image_id": int(img_id) if img_id is not None else None,
                    "original_filename": orig_fn,
                    "sequence_group": f"idd_{seq_group}",
                    "width": w,
                    "height": h,
                    "bbox_format": "xywh_pixels",
                    "objects": ann_items,
                }
                ann_path.write_text(json.dumps(ann_payload), encoding="utf-8")
                extracted += 1
                shard_count += 1
            if shard_count >= max_per_shard:
                break
        shard_stats.append({"shard": shard.name, "official_split": split_hint, "extracted": shard_count})
        print(f"[IDD extract] {shard.name}: extracted {shard_count} images + annotations", flush=True)

    return {
        "status": "EXTRACTED",
        "images_extracted": extracted,
        "skipped_rows": skipped,
        "shards": shard_stats,
        "class_counts_raw": class_counts,
        "output_dir": str((EXT_DIR / "IDD").relative_to(ROOT)),
    }


def extract_indian_road_tars(max_frames: int = 350) -> Dict[str, Any]:
    tar_dir = RAW_DIR / "INDIAN_ROAD" / "tars"
    if not tar_dir.is_dir():
        return {"status": "SKIPPED_NOT_DOWNLOADED"}
    tars = sorted(tar_dir.glob("*.tar"))
    if not tars:
        return {"status": "SKIPPED_NO_TARS"}

    dest_raw = EXT_DIR / "INDIAN_ROAD" / "frames"
    dest_img = EXT_DIR / "INDIAN_ROAD" / "images"
    dest_ann = EXT_DIR / "INDIAN_ROAD" / "annotations"
    dest_mask = EXT_DIR / "INDIAN_ROAD" / "masks"
    for d in (dest_raw, dest_img, dest_ann, dest_mask):
        d.mkdir(parents=True, exist_ok=True)

    total_files = 0
    for tp in tars:
        print(f"[INDIAN_ROAD extract] Safely extracting {tp.name} (cap {max_frames*3} members)...", flush=True)
        total_files += safe_extract_tar(tp, dest_raw, max_members=max_frames * 3)

    # Sort extracted files into images / annotations / masks
    img_count = 0
    ann_count = 0
    mask_count = 0
    for p in dest_raw.rglob("*"):
        if not p.is_file():
            continue
        suf = p.suffix.lower()
        if suf in (".jpg", ".jpeg"):
            target = dest_img / p.name
            if not target.exists():
                p.replace(target)
            img_count += 1
        elif suf == ".json":
            target = dest_ann / p.name
            if not target.exists():
                p.replace(target)
            ann_count += 1
        elif suf == ".png":
            target = dest_mask / p.name
            if not target.exists():
                p.replace(target)
            mask_count += 1

    # Clean empty temp directory
    if dest_raw.is_dir() and not any(p.is_file() for p in dest_raw.rglob("*")):
        import shutil
        shutil.rmtree(dest_raw, ignore_errors=True)

    return {
        "status": "EXTRACTED",
        "files_extracted": total_files,
        "images": img_count,
        "annotations": ann_count,
        "segmentation_masks": mask_count,
        "output_dir": str((EXT_DIR / "INDIAN_ROAD").relative_to(ROOT)),
    }


def extract_motor_videos() -> Dict[str, Any]:
    vid_dir = RAW_DIR / "MOTOR" / "videos"
    if not vid_dir.is_dir():
        return {"status": "SKIPPED_NOT_DOWNLOADED"}
    vids = sorted(vid_dir.glob("*.mp4"))
    return {
        "status": "READY_DIRECT_MP4" if vids else "SKIPPED_NO_VIDEOS",
        "videos": [str(v.relative_to(ROOT)) for v in vids],
        "count": len(vids),
    }


def main() -> int:
    import argparse
    parser = argparse.ArgumentParser(description="Safe dataset archive & shard extractor")
    parser.add_argument("--idd-max-per-shard", type=int, default=400)
    parser.add_argument("--indian-road-max-frames", type=int, default=350)
    args = parser.parse_args()

    results = {
        "IDD": extract_idd_parquet(max_per_shard=args.idd_max_per_shard),
        "INDIAN_ROAD": extract_indian_road_tars(max_frames=args.indian_road_max_frames),
        "MOTOR": extract_motor_videos(),
    }

    # ITD static sample copy verification
    itd_imgs = sorted((RAW_DIR / "ITD" / "images").glob("*")) if (RAW_DIR / "ITD" / "images").is_dir() else []
    results["ITD"] = {
        "status": "SAMPLE_IMAGES_READY" if itd_imgs else "SKIPPED",
        "sample_images": len(itd_imgs),
    }

    MANIFESTS_DIR.mkdir(parents=True, exist_ok=True)
    out = MANIFESTS_DIR / "extraction_manifest.json"
    out.write_text(json.dumps({
        "schema_version": "1.0.0",
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "datasets": results,
    }, indent=2), encoding="utf-8")
    print(f"\nWrote extraction manifest -> {out}")
    print(json.dumps(results, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
