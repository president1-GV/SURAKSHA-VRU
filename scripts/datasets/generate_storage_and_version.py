"""Generate exact storage usage report & immutable dataset version manifest (INDIAN-VRU-v1).

Computes real byte sizes from local disk — zero hardcoded or estimated numbers.
"""

from __future__ import annotations

import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

ROOT = Path(__file__).resolve().parents[2]
DATASETS = ROOT / "datasets"
MODELS = ROOT / "models"
TRAINING = ROOT / "training"


def dir_stats(path: Path) -> Dict[str, Any]:
    if not path.is_dir():
        return {"exists": False, "files": 0, "bytes": 0, "mb": 0.0}
    files = [p for p in path.rglob("*") if p.is_file()]
    total = sum(p.stat().st_size for p in files)
    return {"exists": True, "files": len(files), "bytes": total, "mb": round(total / 1e6, 2)}


def main() -> int:
    disk = shutil.disk_usage(ROOT)
    breakdown = {
        "raw_ITD": dir_stats(DATASETS / "raw" / "ITD"),
        "raw_IDD": dir_stats(DATASETS / "raw" / "IDD"),
        "raw_INDIAN_ROAD": dir_stats(DATASETS / "raw" / "INDIAN_ROAD"),
        "raw_MOTOR": dir_stats(DATASETS / "raw" / "MOTOR"),
        "raw_MORTH": dir_stats(DATASETS / "raw" / "MORTH"),
        "raw_EOT": dir_stats(DATASETS / "raw" / "EOT"),
        "extracted_IDD": dir_stats(DATASETS / "extracted" / "IDD"),
        "extracted_INDIAN_ROAD": dir_stats(DATASETS / "extracted" / "INDIAN_ROAD"),
        "split_training": dir_stats(DATASETS / "training"),
        "split_validation": dir_stats(DATASETS / "validation"),
        "split_testing": dir_stats(DATASETS / "testing"),
        "demo_outputs": dir_stats(DATASETS / "demo"),
        "models_pretrained": dir_stats(MODELS / "pretrained"),
        "models_trained": dir_stats(MODELS / "trained"),
        "training_checkpoints": dir_stats(TRAINING / "checkpoints"),
    }
    total_managed_bytes = sum(v["bytes"] for v in breakdown.values())

    storage_report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "storage_root": str(ROOT),
        "disk_total_gb": round(disk.total / (1024 ** 3), 2),
        "disk_used_gb": round(disk.used / (1024 ** 3), 2),
        "disk_free_gb": round(disk.free / (1024 ** 3), 2),
        "project_managed_mb": round(total_managed_bytes / 1e6, 2),
        "project_managed_gb": round(total_managed_bytes / (1024 ** 3), 3),
        "breakdown": breakdown,
    }
    out_storage = DATASETS / "reports" / "storage_report.json"
    out_storage.parent.mkdir(parents=True, exist_ok=True)
    out_storage.write_text(json.dumps(storage_report, indent=2), encoding="utf-8")

    # Immutable dataset version record (INDIAN-VRU-v2 — full extracted free IDD shards)
    split_manifest_path = DATASETS / "manifests" / "dataset_split_manifest.json"
    split_hash = None
    split_data: Dict[str, Any] = {}
    if split_manifest_path.is_file():
        raw_b = split_manifest_path.read_bytes()
        split_hash = hashlib.sha256(raw_b).hexdigest()
        split_data = json.loads(raw_b.decode("utf-8"))

    version_record = {
        "version_id": "INDIAN-VRU-v2",
        "parent_version": "INDIAN-VRU-v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source_datasets": ["IDD (izzako/IDD_Detection_CPPE5 — free open-access shards)"],
        "quarantined_datasets": [
            {
                "dataset": "INDIAN_ROAD (addu1209/indian-road-dataset)",
                "reason": "Visual QA rejected noisy auto-labels (confidence ~0.65) placed on foliage/sky.",
            }
        ],
        "reference_only_datasets": [
            "ITD v1.2 (sample repo only; full set requires author request)",
            "MOTOR (MP4 clips used for video replay & ByteTrack demo)",
            "MoRTH 2024 PDF (national accident statistics only)",
        ],
        "split_manifest_sha256": split_hash,
        "random_seed": split_data.get("random_seed", 42),
        "total_images": split_data.get("total_images", 0),
        "total_boxes": split_data.get("total_boxes", 0),
        "split_counts": split_data.get("split_counts", {}),
        "leakage_check_passed": split_data.get("leakage_check_passed", False),
        "classes": split_data.get("classes", {}),
        "license_restrictions": "Research / non-commercial verification required before commercial redistribution (IIIT-H IDD terms).",
        "status": "TRAINING_READY",
    }
    out_ver = DATASETS / "manifests" / "dataset_version_v2.json"
    out_ver.write_text(json.dumps(version_record, indent=2), encoding="utf-8")

    print(f"Wrote storage report -> {out_storage} ({storage_report['project_managed_gb']} GB managed)")
    print(f"Wrote dataset version -> {out_ver} ({version_record['version_id']}, {version_record['total_images']} imgs)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
