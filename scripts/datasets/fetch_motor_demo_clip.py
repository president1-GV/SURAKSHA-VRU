"""Fetch one rich (3-10 MB, multi-second) front-mounted Indian road MP4 clip from Voxel51/motor_two_wheel_rider."""
import json
import urllib.request
from pathlib import Path
import cv2

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "datasets" / "raw" / "MOTOR" / "videos"
OUT_DIR.mkdir(parents=True, exist_ok=True)

url = "https://huggingface.co/api/datasets/Voxel51/motor_two_wheel_rider/tree/main/data"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 SURAKSHA-VRU"})
items = json.loads(urllib.request.urlopen(req, timeout=20).read().decode("utf-8"))

front = [
    x for x in items
    if x.get("path", "").endswith(".mp4")
    and "-" not in Path(x["path"]).stem
    and 3_500_000 <= (x.get("size") or 0) <= 10_000_000
]
front.sort(key=lambda x: x.get("size") or 0)
print(f"Found {len(front)} candidate front-camera clips (3.5-10 MB)")
if not front:
    raise SystemExit(1)

pick = front[len(front) // 2] if len(front) > 2 else front[0]
name = Path(pick["path"]).name
out = OUT_DIR / name
dl_url = f"https://huggingface.co/datasets/Voxel51/motor_two_wheel_rider/resolve/main/{pick['path']}"
print(f"Downloading {name} ({pick['size']/1e6:.2f} MB)...")
with urllib.request.urlopen(urllib.request.Request(dl_url, headers={"User-Agent": "Mozilla/5.0"}), timeout=120) as r, out.open("wb") as f:
    while True:
        chunk = r.read(1 << 16)
        if not chunk:
            break
        f.write(chunk)

cap = cv2.VideoCapture(str(out))
fps = cap.get(cv2.CAP_PROP_FPS)
frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
cap.release()
print(f"Verified {name}: {w}x{h}, {fps:.1f} fps, {frames} frames ({frames/max(1,fps):.1f}s)")
