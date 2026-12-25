"""Generate a single consolidated real-data snapshot JSON for the Next.js dashboard.

Copies ONLY lightweight public-safe research previews & real computed stats into
suraksha-app/public/pipeline/ so Vercel displays genuine dataset annotations,
real YOLO training graphs, real model evaluation comparison, and real 4-panel
video inference outputs with zero fake numbers or local filesystem assumptions.
"""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

ROOT = Path(__file__).resolve().parents[2]
APP_PUBLIC = ROOT / "suraksha-app" / "public" / "pipeline"
REPORTS = ROOT / "datasets" / "reports"
MANIFESTS = ROOT / "datasets" / "manifests"
EXP = ROOT / "training" / "experiments"
EVAL = ROOT / "training" / "evaluation"


def load_json_safe(p: Path) -> Dict[str, Any]:
    if p.is_file():
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def main() -> int:
    APP_PUBLIC.mkdir(parents=True, exist_ok=True)

    assets_to_copy = [
        (REPORTS / "real_annotations_preview.jpg", "real_annotations_preview.jpg"),
        (REPORTS / "class_distribution.png", "class_distribution.png"),
        (EVAL / "advanced_training_graphs.png", "advanced_training_graphs.png"),
        (EVAL / "model_comparison.png", "model_comparison.png"),
        (REPORTS / "image_detection_demo.jpg", "image_detection_demo.jpg"),
        (REPORTS / "video_intelligence_4panel.jpg", "video_intelligence_4panel.jpg"),
    ]
    copied_assets: Dict[str, str] = {}
    for src, dst_name in assets_to_copy:
        if src.is_file():
            shutil.copy2(src, APP_PUBLIC / dst_name)
            copied_assets[dst_name.rsplit(".", 1)[0]] = f"/pipeline/{dst_name}"

    snapshot = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "assets": copied_assets,
        "download_manifest": load_json_safe(MANIFESTS / "download_manifest.json"),
        "extraction_manifest": load_json_safe(MANIFESTS / "extraction_manifest.json"),
        "split_manifest": load_json_safe(MANIFESTS / "dataset_split_manifest.json"),
        "quality_report": load_json_safe(REPORTS / "dataset_quality_report.json"),
        "latest_experiment": load_json_safe(EXP / "latest_experiment.json"),
        "model_comparison": load_json_safe(EVAL / "model_comparison.json"),
        "video_inference": load_json_safe(REPORTS / "video_inference_events.json"),
        "checksum_verification": load_json_safe(REPORTS / "checksum_verification.json"),
        "storage_report": load_json_safe(REPORTS / "storage_report.json"),
        "dataset_version": load_json_safe(MANIFESTS / "dataset_version_v2.json") or load_json_safe(MANIFESTS / "dataset_version_v1.json"),
        "model_registry": load_json_safe(EVAL / "model_registry.json"),
    }

    out = APP_PUBLIC / "pipeline_summary.json"
    out.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    print(f"Wrote dashboard snapshot -> {out} ({len(copied_assets)} real preview assets copied)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
