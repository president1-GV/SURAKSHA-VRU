"""SURAKSHA-VRU model export & registry updater."""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description="Export trained YOLO checkpoint to ONNX / model registry")
    parser.add_argument("--weights", type=Path, default=ROOT / "models" / "trained" / "suraksha_vru_yolov8n.pt")
    parser.add_argument("--format", default="onnx", choices=["onnx", "torchscript"])
    parser.add_argument("--imgsz", type=int, default=416)
    args = parser.parse_args()

    if not args.weights.is_file():
        raise FileNotFoundError(f"Trained weights not found: {args.weights}")

    from ultralytics import YOLO  # type: ignore

    model = YOLO(str(args.weights))
    exported_path = Path(str(model.export(format=args.format, imgsz=args.imgsz)))
    reg_dir = ROOT / "models" / "trained"
    reg_dir.mkdir(parents=True, exist_ok=True)
    registry_path = ROOT / "training" / "evaluation" / "model_registry.json"
    registry_path.parent.mkdir(parents=True, exist_ok=True)

    weights_abs = args.weights.resolve()
    exported_abs = exported_path.resolve()
    entry = {
        "model_name": weights_abs.stem,
        "source_weights": str(weights_abs.relative_to(ROOT)) if weights_abs.is_relative_to(ROOT) else str(weights_abs),
        "source_sha256": sha256_file(weights_abs),
        "exported_format": args.format,
        "exported_path": str(exported_abs.relative_to(ROOT)) if exported_abs.is_relative_to(ROOT) else str(exported_abs),
        "exported_size_mb": round(exported_abs.stat().st_size / 1e6, 2) if exported_abs.is_file() else None,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "approval_status": "PENDING_HUMAN_REVIEW",
    }
    registry_path.write_text(json.dumps(entry, indent=2), encoding="utf-8")
    print(json.dumps(entry, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
