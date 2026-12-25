"""SURAKSHA-VRU unified CLI entry point.

Usage:
  python scripts/suraksha_cli.py dataset list
  python scripts/suraksha_cli.py dataset download
  python scripts/suraksha_cli.py dataset extract
  python scripts/suraksha_cli.py dataset validate
  python scripts/suraksha_cli.py dataset prepare
  python scripts/suraksha_cli.py model train
  python scripts/suraksha_cli.py model evaluate
  python scripts/suraksha_cli.py demo image
  python scripts/suraksha_cli.py demo video
  python scripts/suraksha_cli.py test
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run(cmd: list[str], cwd: Path | None = None) -> int:
    print(f"$ {' '.join(cmd)}", flush=True)
    return subprocess.run(cmd, cwd=str(cwd or ROOT)).returncode


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 0

    group = args[0]
    sub = args[1] if len(args) > 1 else ""

    if group == "dataset":
        if sub == "list":
            p = ROOT / "datasets" / "manifests" / "download_manifest.json"
            if p.is_file():
                d = json.loads(p.read_text(encoding="utf-8"))
                for k, v in d.get("datasets", {}).items():
                    print(f"  {k:18s} | {v.get('status')}")
                return 0
            print("No download_manifest.json found. Run: python scripts/suraksha_cli.py dataset download")
            return 1
        if sub == "download":
            return run([sys.executable, "scripts/datasets/download_datasets.py", "--all"])
        if sub == "extract":
            return run([sys.executable, "scripts/datasets/extract_archives.py"])
        if sub == "validate":
            return run([sys.executable, "scripts/datasets/verify_checksums.py"])
        if sub == "prepare":
            return run([sys.executable, "scripts/datasets/build_dataset.py"])
        if sub == "export-ui":
            rc = run([sys.executable, "scripts/datasets/export_gallery_assets.py"])
            return rc if rc != 0 else run([sys.executable, "scripts/datasets/export_dashboard_snapshot.py"])

    if group == "model":
        if sub == "train":
            return run([sys.executable, "training/train_detector.py", "--confirm-license", *args[2:]])
        if sub == "evaluate":
            return run([sys.executable, "training/evaluate_detector.py", *args[2:]])
        if sub == "export":
            return run([sys.executable, "training/export_model.py", *args[2:]])

    if group == "demo":
        if sub in ("image", "video"):
            return run([sys.executable, "ai_engine/inference/run_demo_visuals.py"])

    if group == "test":
        return run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py", "-v"], cwd=ROOT / "cv-engine")

    print(__doc__)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
