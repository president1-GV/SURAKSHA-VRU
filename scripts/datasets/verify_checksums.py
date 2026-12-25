"""SURAKSHA-VRU dataset integrity & checksum verifier."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / "datasets" / "manifests" / "download_manifest.json"
REPORT_PATH = ROOT / "datasets" / "reports" / "checksum_verification.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_all() -> Dict[str, Any]:
    if not MANIFEST_PATH.is_file():
        return {"ok": False, "error": "download_manifest.json not found"}
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    checks: List[Dict[str, Any]] = []
    passed = 0
    failed = 0

    for ds_name, ds_info in manifest.get("datasets", {}).items():
        file_entries = []
        if isinstance(ds_info.get("files"), list):
            file_entries.extend(ds_info["files"])
        if isinstance(ds_info.get("file"), dict):
            file_entries.append(ds_info["file"])
        for fe in file_entries:
            rel = fe.get("path")
            expected = fe.get("sha256")
            if not rel or not expected:
                continue
            p = ROOT / rel
            if not p.is_file():
                failed += 1
                checks.append({"dataset": ds_name, "path": rel, "status": "MISSING"})
                continue
            actual = sha256_file(p)
            ok = actual == expected
            if ok:
                passed += 1
            else:
                failed += 1
            checks.append({
                "dataset": ds_name,
                "path": rel,
                "bytes": p.stat().st_size,
                "expected_sha256": expected[:16] + "...",
                "actual_sha256": actual[:16] + "...",
                "status": "OK" if ok else "MISMATCH",
            })

    report = {
        "verified_at": datetime.now(timezone.utc).isoformat(),
        "passed": passed,
        "failed": failed,
        "ok": failed == 0 and passed > 0,
        "checks": checks,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    r = verify_all()
    print(json.dumps(r, indent=2))
