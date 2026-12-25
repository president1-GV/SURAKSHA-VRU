"""SURAKSHA-VRU automated dataset source discovery & accessibility probe.

Checks every cataloged dataset endpoint honestly without bypassing auth,
licensing, or gating restrictions. Writes a timestamped JSON report to
datasets/reports/source_discovery.json.
"""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
REPORTS_DIR = ROOT / "datasets" / "reports"
UA = "Mozilla/5.0 (compatible; SURAKSHA-VRU-DatasetDiscovery/1.0)"


def fetch_json(url: str, timeout: int = 20) -> Dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def fetch_text(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def probe_head(url: str, timeout: int = 20) -> Dict[str, Any]:
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return {
                "reachable": True,
                "status_code": resp.status,
                "final_url": resp.url,
                "content_length": resp.headers.get("Content-Length"),
                "content_type": resp.headers.get("Content-Type"),
            }
    except urllib.error.HTTPError as e:
        return {"reachable": False, "status_code": e.code, "error": str(e)}
    except Exception as e:
        return {"reachable": False, "status_code": None, "error": str(e)}


def discover_hf_dataset(repo_id: str) -> Dict[str, Any]:
    try:
        info = fetch_json(f"https://huggingface.co/api/datasets/{repo_id}")
        siblings = info.get("siblings", [])
        exts: Dict[str, int] = {}
        for s in siblings:
            name = s.get("rfilename", "")
            ext = "." + name.rsplit(".", 1)[-1].lower() if "." in name else "none"
            exts[ext] = exts.get(ext, 0) + 1
        card_data = info.get("cardData") or {}
        return {
            "repo_id": repo_id,
            "reachable": True,
            "private": bool(info.get("private")),
            "gated": info.get("gated"),
            "license": card_data.get("license"),
            "downloads": info.get("downloads"),
            "file_count": len(siblings),
            "extension_counts": exts,
            "sample_files": [s.get("rfilename") for s in siblings[:20]],
            "access_status": "GATED_REQUIRES_HF_LOGIN" if info.get("gated") else "OPEN_ACCESS",
        }
    except Exception as e:
        return {"repo_id": repo_id, "reachable": False, "error": str(e)}


def search_open_hf_indian_datasets(limit: int = 15) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    queries = ["indian+traffic", "indian+road", "idd+detection", "auto+rickshaw"]
    seen = set()
    for q in queries:
        try:
            url = f"https://huggingface.co/api/datasets?search={q}&limit={limit}&sort=downloads&direction=-1"
            data = json.loads(fetch_text(url))
            for d in data:
                rid = d.get("id")
                if not rid or rid in seen:
                    continue
                seen.add(rid)
                results.append({
                    "id": rid,
                    "gated": d.get("gated", False),
                    "private": d.get("private", False),
                    "downloads": d.get("downloads", 0),
                    "tags": [t for t in d.get("tags", []) if any(k in t for k in ("license", "task_categories", "size_categories"))][:6],
                })
        except Exception as e:
            results.append({"query": q, "error": str(e)})
    return sorted([r for r in results if "id" in r], key=lambda x: x.get("downloads", 0), reverse=True)[:30]


def discover_all() -> Dict[str, Any]:
    report: Dict[str, Any] = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "sources": {},
        "open_hf_candidates": [],
    }

    # 1. ITD
    itd_info: Dict[str, Any] = {"url": "https://github.com/tsim-iitr/ITD-Indian-traffic-dataset"}
    try:
        meta = fetch_json("https://api.github.com/repos/tsim-iitr/ITD-Indian-traffic-dataset")
        itd_info["reachable"] = True
        itd_info["size_kb"] = meta.get("size")
        itd_info["default_branch"] = meta.get("default_branch")
        itd_info["license"] = (meta.get("license") or {}).get("name")
    except Exception as e:
        itd_info["reachable"] = False
        itd_info["error"] = str(e)
    report["sources"]["ITD"] = itd_info

    # 2. IDD
    idd_links: List[str] = []
    try:
        html = fetch_text("https://indiadrivingdata.org/")
        idd_links = sorted(set(re.findall(r'href=["\'](https?://[^"\']+)["\']', html, re.I)))
    except Exception:
        pass
    report["sources"]["IDD"] = {
        "indiadrivingdata": probe_head("https://indiadrivingdata.org/"),
        "idd_insaan": probe_head("https://idd.insaan.iiit.ac.in/"),
        "discovered_external_links": [
            l for l in idd_links
            if any(k in l.lower() for k in ("idd", "insaan", "github", "drive", "huggingface", "download", "zenodo", "iiit"))
        ][:40],
        "access_status": "VERIFY_REGISTRATION_PORTAL",
    }

    # 3. SIDDI
    report["sources"]["SIDDI"] = {
        "lab_page": probe_head("https://iiits.ac.in/research/research-groups/edge-intelligence-and-distributed-systems-eids-lab/"),
        "drive_folder": probe_head("https://drive.google.com/drive/folders/1roseEnOTW7dPQ_dtyIUZb5bVYuCyiRKW?usp=sharing"),
        "access_status": "VERIFY_GOOGLE_DRIVE_ACCESS",
    }

    # 4. Indian Road Driving Dataset (HF)
    report["sources"]["INDIAN_ROAD_HF"] = discover_hf_dataset("thirdeyelabs/indian-road-dataset")

    # 5. MOTOR Two-Wheeler Rider (HF)
    report["sources"]["MOTOR_HF"] = discover_hf_dataset("Voxel51/motor_two_wheel_rider")

    # 6. EoT EyeonTraffic (GitHub)
    try:
        eot_contents = json.loads(fetch_text("https://api.github.com/repos/NaveenKumar-1311/EoT-EyeonTraffic/contents"))
        report["sources"]["EOT"] = {
            "url": "https://github.com/NaveenKumar-1311/EoT-EyeonTraffic",
            "reachable": True,
            "files": [{"type": x.get("type"), "name": x.get("name"), "size": x.get("size")} for x in eot_contents],
        }
    except Exception as e:
        report["sources"]["EOT"] = {"reachable": False, "error": str(e)}

    # 7. MoRTH 2024 PDF
    report["sources"]["MORTH_2024_PDF"] = probe_head(
        "https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf"
    )

    # Search open Hugging Face Indian traffic datasets (to maximize real training data!)
    report["open_hf_candidates"] = search_open_hf_indian_datasets()

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = REPORTS_DIR / "source_discovery.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = discover_all()
    print(json.dumps({
        "generated_at": rep["generated_at"],
        "sources_summary": {
            k: {
                "reachable": v.get("reachable", v.get("indiadrivingdata", {}).get("reachable", v.get("drive_folder", {}).get("reachable"))),
                "access_status": v.get("access_status"),
                "gated": v.get("gated"),
                "file_count": v.get("file_count"),
                "license": v.get("license"),
            }
            for k, v in rep["sources"].items()
        },
        "top_open_hf_candidates": [c for c in rep["open_hf_candidates"] if not c.get("gated")][:15],
    }, indent=2))
