"""Push real live camera worker heartbeat JSON to Supabase public.system_health."""
import argparse
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--worker-json", type=Path, default=None, help="JSON output file from cv-engine/worker.py")
    parser.add_argument("--service-name", default="cv-worker-webcam-0-gpu")
    parser.add_argument("--weights", default="suraksha_vru_yolov8n_50ep_gpu.pt")
    args = parser.parse_args()

    env = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")

    details = {
        "source_type": "LIVE_CAMERA",
        "weights": args.weights,
        "calibration_status": "UNCALIBRATED_IMAGE_SPACE",
    }
    if args.worker_json and args.worker_json.is_file():
        raw = args.worker_json.read_bytes()
        text = raw.decode("utf-16") if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else raw.decode("utf-8-sig")
        wj = json.loads(text)
        details.update({k: v for k, v in wj.items() if k != "video_inspection"})

    base = env["SUPABASE_URL"].rstrip("/")
    key = env["SUPABASE_SECRET_KEY"]
    payload = [{"service_name": args.service_name, "status": "ONLINE", "details": details}]
    req = urllib.request.Request(
        f"{base}/rest/v1/system_health",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
    )
    rows = json.loads(urllib.request.urlopen(req, timeout=15).read().decode("utf-8"))
    print(f"Heartbeat recorded: id={rows[0]['id']} service={rows[0]['service_name']} status={rows[0]['status']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
