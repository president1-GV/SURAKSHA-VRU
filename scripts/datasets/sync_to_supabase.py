"""Sync verified SURAKSHA-VRU local manifests, training metrics & evaluation results into Supabase.

Run AFTER applying supabase/migrations/20261225080000_ml_pipeline_and_datasets.sql.
Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (never prints keys, never uploads raw video frames).
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]


def load_env() -> Dict[str, str]:
    env: Dict[str, str] = {}
    env_file = ROOT / ".env"
    if not env_file.is_file():
        raise FileNotFoundError(".env not found at repo root")
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def rest_upsert(base_url: str, key: str, table: str, rows: List[Dict[str, Any]], on_conflict: str) -> Any:
    if not rows:
        return []
    url = f"{base_url}/rest/v1/{table}?on_conflict={on_conflict}"
    req = urllib.request.Request(
        url,
        data=json.dumps(rows).encode("utf-8"),
        method="POST",
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=representation",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def main() -> int:
    env = load_env()
    base = env["SUPABASE_URL"].rstrip("/")
    key = env["SUPABASE_SECRET_KEY"]

    # 1. Verify target table exists first
    try:
        req = urllib.request.Request(
            f"{base}/rest/v1/datasets?select=id&limit=1",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        urllib.request.urlopen(req, timeout=10).read()
    except urllib.error.HTTPError as e:
        print(f"Target tables not yet created (HTTP {e.code}).")
        print("Apply supabase/migrations/20261225080000_ml_pipeline_and_datasets.sql in Supabase SQL Editor first:")
        print("  https://supabase.com/dashboard/project/vajbplvyvnimwnbwcpyr/sql/new")
        return 2

    dl = json.loads((ROOT / "datasets" / "manifests" / "download_manifest.json").read_text(encoding="utf-8"))
    ver_path = ROOT / "datasets" / "manifests" / "dataset_version_v2.json"
    if not ver_path.is_file():
        ver_path = ROOT / "datasets" / "manifests" / "dataset_version_v1.json"
    ver = json.loads(ver_path.read_text(encoding="utf-8"))
    split = json.loads((ROOT / "datasets" / "manifests" / "dataset_split_manifest.json").read_text(encoding="utf-8"))
    exp = json.loads((ROOT / "training" / "experiments" / "latest_experiment.json").read_text(encoding="utf-8"))
    cmp_data = json.loads((ROOT / "training" / "evaluation" / "model_comparison.json").read_text(encoding="utf-8"))

    # Upsert datasets
    ds_rows = []
    for slug, info in dl.get("datasets", {}).items():
        st = info.get("status", "CATALOGED_ONLY")
        allowed_st = {"CATALOGED_ONLY", "DOWNLOADING", "DOWNLOADED_SUBSET", "PARTIAL_SAMPLE_REPO_DOWNLOADED", "MANUAL_ACCESS_REQUIRED", "FAILED"}
        if st not in allowed_st:
            st = "MANUAL_ACCESS_REQUIRED" if "MANUAL" in st else "CATALOGED_ONLY"
        ds_rows.append({
            "slug": slug.lower(),
            "name": slug,
            "source_url": info.get("source", ""),
            "license_info": info.get("license"),
            "download_status": st,
            "extraction_status": "EXTRACTED" if slug in ("IDD", "INDIAN_ROAD") else ("READY_DIRECT_MP4" if slug == "MOTOR" else "NOT_EXTRACTED"),
            "metadata": info,
        })
    up_ds = rest_upsert(base, key, "datasets", ds_rows, "slug")
    idd_id = next((r["id"] for r in up_ds if r.get("slug") == "idd"), None)
    print(f"Synced {len(up_ds)} datasets.")

    # Upsert dataset version INDIAN-VRU-v1
    up_ver = rest_upsert(base, key, "dataset_versions", [{
        "dataset_id": idd_id,
        "version_tag": ver["version_id"],
        "random_seed": ver.get("random_seed", 42),
        "train_count": split["split_counts"]["train"],
        "val_count": split["split_counts"]["val"],
        "test_count": split["split_counts"]["test"],
        "total_boxes": split["total_boxes"],
        "leakage_check_passed": split["leakage_check_passed"],
        "class_mapping": split["classes"],
        "split_manifest": split,
    }], "version_tag")
    dv_id = up_ver[0]["id"] if up_ver else None
    print(f"Synced dataset_version: {ver['version_id']}")

    # Upsert model version
    up_mv = rest_upsert(base, key, "model_versions", [{
        "model_name": exp["run_name"],
        "version_tag": f"{exp['run_name']}_v1",
        "architecture": "yolov8n",
        "base_weights": exp["config"]["base_model"],
        "weights_sha256": exp["artifacts"].get("trained_model_sha256"),
        "model_size_mb": exp["artifacts"].get("trained_model_size_mb"),
        "license_info": "AGPL-3.0 (Ultralytics); IDD research terms",
        "approval_status": "PENDING_HUMAN_REVIEW",
        "dataset_version_id": dv_id,
    }], "version_tag")
    mv_id = up_mv[0]["id"] if up_mv else None
    print(f"Synced model_version: {exp['run_name']}_v1")

    # Upsert training job + epoch metrics
    up_tj = rest_upsert(base, key, "training_jobs", [{
        "run_name": exp["run_name"],
        "dataset_version_id": dv_id,
        "model_version_id": mv_id,
        "job_status": "COMPLETED",
        "current_epoch": exp["config"]["epochs"],
        "total_epochs": exp["config"]["epochs"],
        "imgsz": exp["config"]["imgsz"],
        "batch_size": exp["config"]["batch"],
        "hardware_info": exp["hardware"],
        "training_config": exp["config"],
        "duration_s": exp["duration_s"],
        "completed_at": exp["trained_at"],
    }], "run_name")
    tj_id = up_tj[0]["id"] if up_tj else None

    if tj_id:
        metric_rows = [{
            "training_job_id": tj_id,
            "epoch": int(float(r.get("epoch", i + 1))),
            "train_box_loss": r.get("train/box_loss"),
            "train_cls_loss": r.get("train/cls_loss"),
            "train_dfl_loss": r.get("train/dfl_loss"),
            "val_box_loss": r.get("val/box_loss"),
            "val_cls_loss": r.get("val/cls_loss"),
            "val_dfl_loss": r.get("val/dfl_loss"),
            "precision_b": r.get("metrics/precision(B)"),
            "recall_b": r.get("metrics/recall(B)"),
            "map50": r.get("metrics/mAP50(B)"),
            "map50_95": r.get("metrics/mAP50-95(B)"),
        } for i, r in enumerate(exp.get("epoch_history", []))]
        rest_upsert(base, key, "training_metrics", metric_rows, "training_job_id,epoch")
        print(f"Synced {len(metric_rows)} training epoch rows.")

    if mv_id:
        ft = cmp_data["finetuned"]
        rest_upsert(base, key, "model_evaluations", [{
            "model_version_id": mv_id,
            "dataset_version_id": dv_id,
            "split_name": "test",
            "test_image_count": ft["test_images_evaluated"],
            "precision_micro": ft["overall"]["precision_micro"],
            "recall_micro": ft["overall"]["recall_micro"],
            "f1_micro": ft["overall"]["f1_micro"],
            "map50_native": ft["overall"]["mAP50_native"],
            "map50_95_native": ft["overall"]["mAP50_95_native"],
            "avg_latency_ms": ft["overall"]["avg_latency_ms"],
            "fps": ft["overall"]["fps"],
            "per_class_metrics": ft["per_class"],
        }], "id")
        print("Synced held-out model evaluation.")

    print("Supabase sync COMPLETE.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
