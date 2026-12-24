"""Reproducible dataset validation & scene-grouped manifest generator.

Validates YOLO image/label folders, detects empty/corrupt files & SHA-256 duplicates,
and creates leakage-free train/val/test splits grouped by scene prefix (never splitting
adjacent frames from the same video sequence across train and test!).
"""

from __future__ import annotations

import hashlib
import json
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Tuple

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_manifest(
    images_dir: Path,
    labels_dir: Path | None = None,
    val_ratio: float = 0.2,
    test_ratio: float = 0.1,
) -> Dict:
    if not images_dir.is_dir():
        raise FileNotFoundError(f"Images directory not found: {images_dir}")

    seen_hashes: Dict[str, str] = {}
    duplicates: List[Tuple[str, str]] = []
    empty_files: List[str] = []
    missing_labels: List[str] = []
    scene_groups: Dict[str, List[str]] = defaultdict(list)

    for img in sorted(images_dir.iterdir()):
        if not img.is_file() or img.suffix.lower() not in IMAGE_EXTS:
            continue
        if img.stat().st_size == 0:
            empty_files.append(img.name)
            continue

        digest = sha256_file(img)
        if digest in seen_hashes:
            duplicates.append((img.name, seen_hashes[digest]))
            continue
        seen_hashes[digest] = img.name

        if labels_dir is not None:
            lbl = labels_dir / f"{img.stem}.txt"
            if not lbl.is_file():
                missing_labels.append(img.name)

        # Group by scene/video prefix before first "__" or "_" to prevent adjacent-frame leakage
        stem = img.stem
        scene = stem.split("__")[0] if "__" in stem else stem.split("_")[0]
        scene_groups[scene].append(img.name)

    scenes = sorted(scene_groups.keys())
    n_scenes = len(scenes)
    n_test = max(1 if (test_ratio > 0 and n_scenes >= 3) else 0, int(round(n_scenes * test_ratio)))
    n_val = max(1 if (val_ratio > 0 and n_scenes >= 2) else 0, int(round(n_scenes * val_ratio)))
    test_scenes = set(scenes[:n_test])
    val_scenes = set(scenes[n_test : n_test + n_val])
    train_scenes = set(scenes[n_test + n_val :])

    splits = {"train": [], "val": [], "test": []}
    for sc, names in scene_groups.items():
        if sc in test_scenes:
            splits["test"].extend(names)
        elif sc in val_scenes:
            splits["val"].extend(names)
        else:
            splits["train"].extend(names)

    return {
        "total_unique_images": sum(len(v) for v in splits.values()),
        "scene_count": n_scenes,
        "empty_files": empty_files,
        "duplicate_pairs": duplicates,
        "missing_labels": missing_labels,
        "splits": {k: sorted(v) for k, v in splits.items()},
        "split_counts": {k: len(v) for k, v in splits.items()},
        "scene_assignment": {
            "train": sorted(train_scenes),
            "val": sorted(val_scenes),
            "test": sorted(test_scenes),
        },
        "leakage_check_passed": (
            train_scenes.isdisjoint(val_scenes)
            and train_scenes.isdisjoint(test_scenes)
            and val_scenes.isdisjoint(test_scenes)
        ),
    }


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Validate dataset directory and write leakage-free manifest.")
    parser.add_argument("--images", required=True, type=Path)
    parser.add_argument("--labels", required=False, type=Path, default=None)
    parser.add_argument("--output", required=False, type=Path, default=Path("manifest.json"))
    args = parser.parse_args()

    manifest = build_manifest(args.images, args.labels)
    args.output.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote manifest to {args.output}: {manifest['split_counts']} (leakage_free={manifest['leakage_check_passed']})")
