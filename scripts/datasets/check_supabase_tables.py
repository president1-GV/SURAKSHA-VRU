"""Safely check which tables exist on linked Supabase project using REST API (never prints keys)."""
import json
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
env = {}
for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
    line = line.strip()
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")

url = env.get("SUPABASE_URL", "").rstrip("/")
key = env.get("SUPABASE_SECRET_KEY", "")
if not url or not key:
    print("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env")
    raise SystemExit(1)

for tbl in ["cameras", "risk_events", "datasets", "dataset_versions", "training_jobs", "model_versions", "model_evaluations", "system_health"]:
    req = urllib.request.Request(
        f"{url}/rest/v1/{tbl}?select=id&limit=1",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            rows = json.loads(r.read().decode("utf-8"))
            print(f"{tbl:20s}: EXISTS (HTTP {r.status}, sample_rows={len(rows)})")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:120]
        print(f"{tbl:20s}: MISSING/ERROR (HTTP {e.code}) {body}")
