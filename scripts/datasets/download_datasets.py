"""SURAKSHA-VRU reusable automated dataset downloader.

Supports:
  - Direct HTTPS downloads with resume (Range headers), retries, SHA-256 & progress
  - Hugging Face Hub selective shard/file downloads (respecting gating — never bypasses auth)
  - GitHub repository cloning / verification (ITD, EoT)
  - Google Drive public folder checks via gdown (never bypasses restricted permissions)
  - Disk-space verification before downloading
  - Download manifest tracking in datasets/manifests/download_manifest.json

Usage:
  python scripts/datasets/download_datasets.py --all
  python scripts/datasets/download_datasets.py --dataset idd --max-shards 2
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "datasets" / "raw"
MANIFESTS_DIR = ROOT / "datasets" / "manifests"
UA = "Mozilla/5.0 (compatible; SURAKSHA-VRU-Downloader/1.0)"


def check_disk_space_gb(path: Path, min_gb: float = 2.0) -> float:
    path.mkdir(parents=True, exist_ok=True)
    free_gb = shutil.disk_usage(path).free / (1024 ** 3)
    if free_gb < min_gb:
        raise RuntimeError(f"Insufficient disk space at {path}: {free_gb:.2f} GB free (need >= {min_gb:.2f} GB)")
    return free_gb


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download_url_resumable(
    url: str,
    dest: Path,
    retries: int = 3,
    timeout: int = 120,
) -> Dict[str, Any]:
    """Download a file with HTTP Range resume, retries, and byte-level integrity."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_suffix(dest.suffix + ".part")

    if dest.is_file() and dest.stat().st_size > 0:
        return {
            "status": "ALREADY_EXISTS",
            "path": str(dest.relative_to(ROOT)),
            "bytes": dest.stat().st_size,
            "sha256": sha256_file(dest),
        }

    last_err = None
    for attempt in range(1, retries + 1):
        try:
            existing = part.stat().st_size if part.is_file() else 0
            headers = {"User-Agent": UA}
            if existing > 0:
                headers["Range"] = f"bytes={existing}-"
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                status = getattr(resp, "status", 200)
                mode = "ab" if (existing > 0 and status == 206) else "wb"
                if mode == "wb":
                    existing = 0
                total_hdr = resp.headers.get("Content-Length")
                total_bytes = existing + int(total_hdr) if total_hdr and total_hdr.isdigit() else None
                downloaded = existing
                t0 = time.monotonic()
                last_log = t0
                with part.open(mode) as f:
                    while True:
                        chunk = resp.read(1 << 17)  # 128 KB
                        if not chunk:
                            break
                        f.write(chunk)
                        downloaded += len(chunk)
                        now = time.monotonic()
                        if now - last_log >= 2.0:
                            mb = downloaded / 1e6
                            if total_bytes:
                                pct = downloaded * 100.0 / total_bytes
                                print(f"  [{dest.name}] {mb:.1f}/{total_bytes/1e6:.1f} MB ({pct:.1f}%)", flush=True)
                            else:
                                print(f"  [{dest.name}] {mb:.1f} MB", flush=True)
                            last_log = now
                if total_bytes is not None and downloaded < total_bytes:
                    raise IOError(f"Incomplete download: {downloaded}/{total_bytes} bytes")
            part.replace(dest)
            return {
                "status": "DOWNLOADED",
                "url": url,
                "path": str(dest.relative_to(ROOT)),
                "bytes": dest.stat().st_size,
                "sha256": sha256_file(dest),
                "attempts": attempt,
            }
        except Exception as e:
            last_err = str(e)
            print(f"  [retry {attempt}/{retries}] {dest.name}: {last_err}", file=sys.stderr, flush=True)
            if attempt < retries:
                time.sleep(2 * attempt)

    return {"status": "FAILED", "url": url, "error": last_err}


def hf_list_tree(repo_id: str, subdir: str = "") -> List[Dict[str, Any]]:
    path_part = f"/{subdir.strip('/')}" if subdir else ""
    url = f"https://huggingface.co/api/datasets/{repo_id}/tree/main{path_part}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def hf_resolve_url(repo_id: str, filename: str) -> str:
    return f"https://huggingface.co/datasets/{repo_id}/resolve/main/{filename}"


def download_itd() -> Dict[str, Any]:
    target = RAW_DIR / "ITD" / "_repo"
    target.mkdir(parents=True, exist_ok=True)
    if not (target / ".git").is_dir():
        proc = subprocess.run(
            ["git", "clone", "--depth", "1", "https://github.com/tsim-iitr/ITD-Indian-traffic-dataset.git", str(target)],
            capture_output=True,
            text=True,
            timeout=180,
        )
        if proc.returncode != 0:
            return {"dataset": "ITD", "status": "FAILED", "error": proc.stderr[:500]}

    # Organize static sample images into datasets/raw/ITD/images without modifying _repo
    img_dir = RAW_DIR / "ITD" / "images"
    meta_dir = RAW_DIR / "ITD" / "metadata"
    img_dir.mkdir(parents=True, exist_ok=True)
    meta_dir.mkdir(parents=True, exist_ok=True)
    copied = []
    for p in (target / "static").glob("ITD_example*"):
        dest = img_dir / p.name
        if not dest.exists():
            shutil.copy2(p, dest)
        copied.append(str(dest.relative_to(ROOT)))
    for fn in ("README.md", "LICENSE"):
        src = target / fn
        if src.is_file():
            shutil.copy2(src, meta_dir / fn)

    return {
        "dataset": "ITD",
        "source": "https://github.com/tsim-iitr/ITD-Indian-traffic-dataset",
        "license": "CC BY-NC 4.0 (model weights); full dataset requires author request",
        "status": "PARTIAL_SAMPLE_REPO_DOWNLOADED",
        "sample_images": copied,
        "full_dataset_note": "Full 9,200+ ITD v1.2 image dataset requires research access request per official README.md; cloned sample imagery and model links preserved.",
    }


def download_idd_cppe5(train_shards: int = 1, val_shards: int = 1) -> Dict[str, Any]:
    repo_id = "izzako/IDD_Detection_CPPE5"
    out_dir = RAW_DIR / "IDD" / "parquet"
    meta_dir = RAW_DIR / "IDD" / "metadata"
    out_dir.mkdir(parents=True, exist_ok=True)
    meta_dir.mkdir(parents=True, exist_ok=True)

    print(f"[IDD] Listing shards from {repo_id}...", flush=True)
    items = hf_list_tree(repo_id, "data")
    train_files = sorted([x for x in items if x.get("path", "").startswith("data/train-") and x.get("path", "").endswith(".parquet")], key=lambda x: x["path"])
    val_files = sorted([x for x in items if x.get("path", "").startswith("data/validation-") and x.get("path", "").endswith(".parquet")], key=lambda x: x["path"])

    # README metadata
    readme_res = download_url_resumable(hf_resolve_url(repo_id, "README.md"), meta_dir / "README.md")

    downloaded_files = []
    for x in train_files[:train_shards] + val_files[:val_shards]:
        rel = x["path"]
        name = Path(rel).name
        size_mb = (x.get("size") or 0) / 1e6
        print(f"[IDD] Downloading {name} ({size_mb:.1f} MB)...", flush=True)
        res = download_url_resumable(hf_resolve_url(repo_id, rel), out_dir / name, timeout=240)
        res["expected_size_bytes"] = x.get("size")
        downloaded_files.append(res)

    ok_count = sum(1 for f in downloaded_files if f["status"] in ("DOWNLOADED", "ALREADY_EXISTS"))
    return {
        "dataset": "IDD",
        "source": f"https://huggingface.co/datasets/{repo_id}",
        "upstream_source": "https://idd.insaan.iiit.ac.in/",
        "license": "Verify upstream IIIT Hyderabad IDD non-commercial research terms before commercial use",
        "status": "DOWNLOADED_SUBSET" if ok_count == len(downloaded_files) and ok_count > 0 else "PARTIAL_OR_FAILED",
        "total_train_shards_available": len(train_files),
        "total_val_shards_available": len(val_files),
        "readme": readme_res,
        "files": downloaded_files,
    }


def download_indian_road_open_mirror(max_shards: int = 1) -> Dict[str, Any]:
    repo_id = "addu1209/indian-road-dataset"
    out_dir = RAW_DIR / "INDIAN_ROAD" / "tars"
    meta_dir = RAW_DIR / "INDIAN_ROAD" / "metadata"
    out_dir.mkdir(parents=True, exist_ok=True)
    meta_dir.mkdir(parents=True, exist_ok=True)

    print(f"[INDIAN_ROAD] Listing shards from {repo_id} (CC BY 4.0)...", flush=True)
    items = hf_list_tree(repo_id, "data")
    tar_files = sorted([x for x in items if x.get("path", "").endswith(".tar")], key=lambda x: x["path"])

    readme_res = download_url_resumable(hf_resolve_url(repo_id, "README.md"), meta_dir / "README.md")
    downloaded_files = []
    for x in tar_files[:max_shards]:
        rel = x["path"]
        name = Path(rel).name
        size_mb = (x.get("size") or 0) / 1e6
        print(f"[INDIAN_ROAD] Downloading {name} ({size_mb:.1f} MB)...", flush=True)
        res = download_url_resumable(hf_resolve_url(repo_id, rel), out_dir / name, timeout=240)
        res["expected_size_bytes"] = x.get("size")
        downloaded_files.append(res)

    ok_count = sum(1 for f in downloaded_files if f["status"] in ("DOWNLOADED", "ALREADY_EXISTS"))
    return {
        "dataset": "INDIAN_ROAD",
        "source": f"https://huggingface.co/datasets/{repo_id}",
        "upstream_source": "https://huggingface.co/datasets/thirdeyelabs/indian-road-dataset (gated:auto)",
        "license": "cc-by-4.0 (verify provenance of labels; machine-generated annotations require human QA)",
        "status": "DOWNLOADED_SUBSET" if ok_count == len(downloaded_files) and ok_count > 0 else "PARTIAL_OR_FAILED",
        "total_shards_available": len(tar_files),
        "readme": readme_res,
        "files": downloaded_files,
        "official_gated_note": "thirdeyelabs/indian-road-dataset is gated=auto on Hugging Face; used open CC BY 4.0 mirror addu1209/indian-road-dataset without bypassing any gate.",
    }


def download_motor_videos(max_videos: int = 4) -> Dict[str, Any]:
    repo_id = "Voxel51/motor_two_wheel_rider"
    vid_dir = RAW_DIR / "MOTOR" / "videos"
    meta_dir = RAW_DIR / "MOTOR" / "metadata"
    vid_dir.mkdir(parents=True, exist_ok=True)
    meta_dir.mkdir(parents=True, exist_ok=True)

    print(f"[MOTOR] Listing clips from {repo_id}...", flush=True)
    items = hf_list_tree(repo_id, "data")
    # Pick primary front-camera clips (filenames without "-2", "-3", "-4" suffix)
    front_clips = sorted(
        [x for x in items if x.get("path", "").endswith(".mp4") and "-" not in Path(x["path"]).stem],
        key=lambda x: x.get("size") or 0,
    )
    # Prefer reasonable clip sizes (1 MB - 25 MB) for crisp video demos
    candidates = [x for x in front_clips if 500_000 <= (x.get("size") or 0) <= 30_000_000] or front_clips

    readme_res = download_url_resumable(hf_resolve_url(repo_id, "README.md"), meta_dir / "README.md")
    downloaded_files = []
    for x in candidates[:max_videos]:
        rel = x["path"]
        name = Path(rel).name
        size_mb = (x.get("size") or 0) / 1e6
        print(f"[MOTOR] Downloading {name} ({size_mb:.1f} MB)...", flush=True)
        res = download_url_resumable(hf_resolve_url(repo_id, rel), vid_dir / name, timeout=180)
        downloaded_files.append(res)

    # Also grab metadata JSONs if small
    root_items = hf_list_tree(repo_id, "")
    for x in root_items:
        p = x.get("path", "")
        if p.endswith(".json") and (x.get("size") or 0) < 5_000_000:
            download_url_resumable(hf_resolve_url(repo_id, p), meta_dir / Path(p).name)

    ok_count = sum(1 for f in downloaded_files if f["status"] in ("DOWNLOADED", "ALREADY_EXISTS"))
    return {
        "dataset": "MOTOR",
        "source": f"https://huggingface.co/datasets/{repo_id}",
        "upstream_source": "https://cvit.iiit.ac.in/images/ConferencePapers/2026/ICRA26_MOTOR.pdf",
        "license": "Verify MOTOR ICRA 2026 research terms before commercial use",
        "status": "DOWNLOADED_SUBSET" if ok_count == len(downloaded_files) and ok_count > 0 else "PARTIAL_OR_FAILED",
        "total_mp4_clips_available": len(items),
        "readme": readme_res,
        "files": downloaded_files,
    }


def download_morth_pdf() -> Dict[str, Any]:
    url = "https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf"
    dest = RAW_DIR / "MORTH" / "Road_Accidents_in_India_2024.pdf"
    print("[MORTH] Downloading official MoRTH 2024 PDF...", flush=True)
    res = download_url_resumable(url, dest, timeout=180)
    return {
        "dataset": "MORTH_2024_STATS",
        "source": url,
        "license": "Government of India public report (reference statistics only — NOT CV training data)",
        "status": res["status"],
        "file": res,
    }


def check_siddi_drive() -> Dict[str, Any]:
    folder_url = "https://drive.google.com/drive/folders/1roseEnOTW7dPQ_dtyIUZb5bVYuCyiRKW?usp=sharing"
    meta_dir = RAW_DIR / "SIDDI" / "metadata"
    meta_dir.mkdir(parents=True, exist_ok=True)
    # Use gdown --dump-only to inspect public folder without bypassing permissions or blindly pulling huge files
    try:
        import gdown  # type: ignore

        print("[SIDDI] Probing Google Drive folder listing...", flush=True)
        files = gdown.download_folder(url=folder_url, skip_download=True, quiet=True)
        listing = [{"id": getattr(f, "id", None), "path": str(getattr(f, "path", f))} for f in (files or [])][:50]
        return {
            "dataset": "SIDDI",
            "source": folder_url,
            "license": "Verify IIIT Sri City EIDS Lab research permission",
            "status": "ACCESSIBLE_LISTED" if listing else "EMPTY_OR_REQUIRES_PERMISSION",
            "listed_file_count": len(listing),
            "sample_files": listing[:15],
        }
    except Exception as e:
        return {
            "dataset": "SIDDI",
            "source": folder_url,
            "status": "MANUAL_ACCESS_OR_GDRIVE_ERROR",
            "error": str(e)[:400],
            "manual_steps": "Open the official Google Drive folder in a browser, confirm IIIT Sri City EIDS Lab research terms, and place permitted videos under datasets/raw/SIDDI/videos/.",
        }


def download_eot_repo() -> Dict[str, Any]:
    target = RAW_DIR / "EOT" / "_repo"
    target.mkdir(parents=True, exist_ok=True)
    if not (target / ".git").is_dir():
        proc = subprocess.run(
            ["git", "clone", "--depth", "1", "https://github.com/NaveenKumar-1311/EoT-EyeonTraffic.git", str(target)],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.returncode != 0:
            return {"dataset": "EOT", "status": "FAILED", "error": proc.stderr[:400]}
    return {
        "dataset": "EOT",
        "source": "https://github.com/NaveenKumar-1311/EoT-EyeonTraffic",
        "status": "CODE_REPO_CLONED",
        "path": str(target.relative_to(ROOT)),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="SURAKSHA-VRU Automated Dataset Downloader")
    parser.add_argument("--all", action="store_true", help="Download all accessible datasets (representative subsets)")
    parser.add_argument("--dataset", choices=["itd", "idd", "indian_road", "motor", "morth", "siddi", "eot"])
    parser.add_argument("--idd-train-shards", type=int, default=1)
    parser.add_argument("--idd-val-shards", type=int, default=1)
    parser.add_argument("--indian-road-shards", type=int, default=1)
    parser.add_argument("--motor-videos", type=int, default=3)
    args = parser.parse_args()

    free_gb = check_disk_space_gb(RAW_DIR, min_gb=2.0)
    print(f"Disk space check OK: {free_gb:.2f} GB free at {RAW_DIR}", flush=True)

    results: Dict[str, Any] = {}
    targets = (
        ["itd", "idd", "indian_road", "motor", "morth", "siddi", "eot"]
        if args.all
        else ([args.dataset] if args.dataset else [])
    )
    if not targets:
        parser.print_help()
        return 2

    for t in targets:
        try:
            if t == "itd":
                results["ITD"] = download_itd()
            elif t == "idd":
                results["IDD"] = download_idd_cppe5(args.idd_train_shards, args.idd_val_shards)
            elif t == "indian_road":
                results["INDIAN_ROAD"] = download_indian_road_open_mirror(args.indian_road_shards)
            elif t == "motor":
                results["MOTOR"] = download_motor_videos(args.motor_videos)
            elif t == "morth":
                results["MORTH_2024_STATS"] = download_morth_pdf()
            elif t == "siddi":
                results["SIDDI"] = check_siddi_drive()
            elif t == "eot":
                results["EOT"] = download_eot_repo()
        except Exception as e:
            results[t.upper()] = {"dataset": t.upper(), "status": "FAILED", "error": str(e)}

    MANIFESTS_DIR.mkdir(parents=True, exist_ok=True)
    manifest_path = MANIFESTS_DIR / "download_manifest.json"
    prev: Dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            prev = json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception:
            prev = {}
    merged = prev.get("datasets", {})
    merged.update(results)
    payload = {
        "schema_version": "1.0.0",
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "disk_free_gb": round(free_gb, 2),
        "datasets": merged,
    }
    manifest_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"\nWrote download manifest -> {manifest_path}", flush=True)
    for k, v in results.items():
        print(f"  {k}: {v.get('status')}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
