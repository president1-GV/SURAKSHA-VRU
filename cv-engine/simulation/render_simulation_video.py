"""Run a real Eclipse SUMO + TraCI episode, evaluate conflicts via cv_engine,
and render an isometric-style MP4 video + poster + JSON telemetry for the web UI.

Outputs (written into suraksha-app/public/pipeline/):
- digital_twin_telemetry.json   (real SUMO/TraCI trace + RiskEngine evaluations)
- digital_twin_demo.mp4         (rendered directly from SUMO/TraCI telemetry)
- digital_twin_poster.jpg       (peak-conflict keyframe)
"""

from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

ROOT = Path(__file__).resolve().parents[2]
CV_ENGINE_DIR = ROOT / "cv-engine"
if str(CV_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(CV_ENGINE_DIR))

from simulation.build_sumo_network import build_network  # noqa: E402
from simulation.sumo_adapter import run_sumo_traci_episode  # noqa: E402

OUT_DIR = ROOT / "suraksha-app" / "public" / "pipeline"

COLORS_BGR: Dict[str, Tuple[int, int, int]] = {
    "pedestrian": (22, 115, 249),
    "motorcycle": (68, 68, 239),
    "auto_rickshaw": (8, 179, 234),
    "car": (246, 130, 59),
    "bus": (139, 116, 100),
    "bicycle": (94, 197, 34),
}


def world_to_iso(x: float, y: float, w: int = 1280, h: int = 720) -> Tuple[int, int]:
    """Subtle oblique 2.5D perspective matching the intersection microsimulation view."""
    # Center around intersection (40, 0)
    dx = x - 40.0
    dy = y
    sx = w * 0.5 + dx * 13.5 - dy * 7.5
    sy = h * 0.44 - dy * 14.0 + dx * 1.4
    return int(round(sx)), int(round(sy))


def render_frame(frame: Dict[str, Any], trails: Dict[str, List[Tuple[int, int]]], total_frames: int) -> Any:
    import cv2
    import numpy as np

    w, h = 1280, 720
    canvas = np.full((h, w, 3), (225, 230, 234), dtype=np.uint8)

    # Background green verges / sidewalks
    grass_pts = np.array([world_to_iso(-5, -24), world_to_iso(85, -24), world_to_iso(85, 24), world_to_iso(-5, 24)], np.int32)
    cv2.fillPoly(canvas, [grass_pts], (209, 219, 211))

    # Main East-West asphalt carriageway
    road_pts = np.array([world_to_iso(-6, -6.8), world_to_iso(86, -6.8), world_to_iso(86, 6.8), world_to_iso(-6, 6.8)], np.int32)
    cv2.fillPoly(canvas, [road_pts], (118, 124, 132))
    # Road borders
    cv2.polylines(canvas, [road_pts], True, (240, 244, 248), 2, cv2.LINE_AA)

    # Pedestrian N-S walkway
    walk_pts = np.array([world_to_iso(36.2, -20), world_to_iso(43.8, -20), world_to_iso(43.8, 20), world_to_iso(36.2, 20)], np.int32)
    cv2.fillPoly(canvas, [walk_pts], (196, 202, 208))

    # Lane markings (dashed white)
    for y_lane in (-3.4, 3.4):
        for seg_x in range(-2, 82, 8):
            p1 = world_to_iso(seg_x, y_lane)
            p2 = world_to_iso(seg_x + 4.2, y_lane)
            cv2.line(canvas, p1, p2, (242, 245, 248), 2, cv2.LINE_AA)
    # Center median double yellow line
    cv2.line(canvas, world_to_iso(-5, 0.15), world_to_iso(36, 0.15), (90, 204, 250), 2, cv2.LINE_AA)
    cv2.line(canvas, world_to_iso(44, 0.15), world_to_iso(85, 0.15), (90, 204, 250), 2, cv2.LINE_AA)

    # Zebra crosswalk stripes at intersection C (x=40)
    for y_stripe in np.arange(-5.8, 6.2, 1.35):
        s_pts = np.array([
            world_to_iso(36.8, float(y_stripe)),
            world_to_iso(43.2, float(y_stripe)),
            world_to_iso(43.2, float(y_stripe + 0.65)),
            world_to_iso(36.8, float(y_stripe + 0.65)),
        ], np.int32)
        cv2.fillPoly(canvas, [s_pts], (244, 246, 248))

    # Conflict zone highlight (amber/red when high risk)
    is_high = frame["risk_state"] == "HIGH_RISK"
    cz_pts = np.array([world_to_iso(36.5, -6.0), world_to_iso(43.5, -6.0), world_to_iso(43.5, 6.0), world_to_iso(36.5, 6.0)], np.int32)
    overlay = canvas.copy()
    cv2.fillPoly(overlay, [cz_pts], (68, 68, 239) if is_high else (180, 145, 20))
    cv2.addWeighted(overlay, 0.22 if is_high else 0.10, canvas, 0.78 if is_high else 0.90, 0, canvas)
    cv2.polylines(canvas, [cz_pts], True, (68, 68, 239) if is_high else (200, 180, 30), 2, cv2.LINE_AA)

    # Traffic signal stop bars (green / red visual cue matching screenshot)
    cv2.line(canvas, world_to_iso(35.8, -6.5), world_to_iso(35.8, 0.0), (40, 210, 60), 6, cv2.LINE_AA)
    cv2.line(canvas, world_to_iso(44.2, 0.0), world_to_iso(44.2, 6.5), (50, 50, 230), 6, cv2.LINE_AA)

    # Draw trajectory trails
    for tid, pts in trails.items():
        if len(pts) >= 2:
            col = (40, 60, 240) if "moto" in tid else ((20, 120, 255) if "ped" in tid else (220, 170, 90))
            arr = np.array(pts[-18:], np.int32)
            cv2.polylines(canvas, [arr], False, col, 2, cv2.LINE_AA)

    # Draw actors
    for a in frame["actors"]:
        px, py = world_to_iso(a["x"], a["y"])
        cls = a["class_name"]
        col = COLORS_BGR.get(cls, (140, 140, 140))
        trails.setdefault(a["track_id"], []).append((px, py))

        if cls == "pedestrian":
            cv2.circle(canvas, (px, py - 8), 8, col, -1, cv2.LINE_AA)
            cv2.circle(canvas, (px, py - 8), 9, (255, 255, 255), 1, cv2.LINE_AA)
            cv2.circle(canvas, (px, py - 19), 5, (235, 220, 210), -1, cv2.LINE_AA)
        else:
            half_l = {"bus": 52, "car": 26, "auto_rickshaw": 17, "motorcycle": 15, "bicycle": 12}.get(cls, 18)
            half_w = {"bus": 15, "car": 13, "auto_rickshaw": 10, "motorcycle": 6, "bicycle": 5}.get(cls, 10)
            rad = math.radians(-a.get("angle_deg", 90.0) + 90.0)
            ca, sa = math.cos(rad), math.sin(rad)
            corners = []
            for lx, ly in ((-half_l, -half_w), (half_l, -half_w), (half_l, half_w), (-half_l, half_w)):
                rx = px + int(lx * ca - ly * sa)
                ry = py + int(lx * sa + ly * ca)
                corners.append([rx, ry])
            pts = np.array(corners, np.int32)
            # shadow
            cv2.fillPoly(canvas, [pts + np.array([3, 5])], (72, 76, 82))
            # body
            cv2.fillPoly(canvas, [pts], col)
            cv2.polylines(canvas, [pts], True, (255, 255, 255), 2, cv2.LINE_AA)

            # Conflict warning arrow for motorcycle when high risk
            if is_high and cls == "motorcycle":
                tip = (px + int(48 * ca), py + int(48 * sa))
                cv2.arrowedLine(canvas, (px, py), tip, (30, 30, 255), 4, cv2.LINE_AA, tipLength=0.35)

        cv2.putText(canvas, a["track_id"], (px - 22, py - 24 if cls == "pedestrian" else py - 18), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (15, 23, 42), 2, cv2.LINE_AA)
        cv2.putText(canvas, a["track_id"], (px - 22, py - 24 if cls == "pedestrian" else py - 18), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv2.LINE_AA)

    # Top-left badge: SIMULATION watermark + clock (BGR colors!)
    cv2.rectangle(canvas, (20, 18), (520, 74), (42, 23, 15), -1)
    cv2.putText(canvas, "SURAKSHA-VRU DIGITAL TWIN | SIMULATION", (34, 42), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (248, 189, 56), 2, cv2.LINE_AA)
    cv2.putText(
        canvas,
        f"SUMO 1.29 + TraCI  |  t={frame['sim_time_s']:.1f}s  |  Frame {frame['step']}/{total_frames}",
        (34, 64),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.46,
        (240, 232, 226),
        1,
        cv2.LINE_AA,
    )

    # Bottom HUD Card matching the user's red-circled screenshot (BGR!)
    cv2.rectangle(canvas, (0, 560), (w, h), (42, 23, 15), -1)
    cv2.line(canvas, (0, 560), (w, 560), (68, 68, 239) if is_high else (85, 65, 51), 3)

    # Pills (BGR)
    cv2.rectangle(canvas, (30, 578), (222, 608), (52, 101, 22), -1)
    cv2.putText(canvas, "Simulation running", (44, 598), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (208, 247, 187), 1, cv2.LINE_AA)

    if is_high:
        cv2.rectangle(canvas, (238, 578), (424, 608), (18, 52, 154), -1)
        cv2.putText(canvas, "Conflict detected", (254, 598), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (170, 215, 254), 1, cv2.LINE_AA)
    elif frame["risk_state"] == "CAUTION":
        cv2.rectangle(canvas, (238, 578), (394, 608), (14, 77, 133), -1)
        cv2.putText(canvas, "Caution watch", (254, 598), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (138, 240, 254), 1, cv2.LINE_AA)
    else:
        cv2.rectangle(canvas, (238, 578), (374, 608), (138, 58, 30), -1)
        cv2.putText(canvas, "Monitoring", (254, 598), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (254, 219, 191), 1, cv2.LINE_AA)

    # Clean incident label
    raw_inc = str(frame["incident_type"])
    pretty_inc = (
        raw_inc.replace("pedestrian–two_wheeler conflict", "Pedestrian–motorcycle conflict")
        .replace("two_wheeler–pedestrian conflict", "Pedestrian–motorcycle conflict")
        .replace("car–two_wheeler conflict", "Car–motorcycle conflict")
        .replace("bus–two_wheeler conflict", "Bus–motorcycle conflict")
        .replace("auto_rickshaw–two_wheeler conflict", "Auto-rickshaw–motorcycle conflict")
    )

    # 4-cell telemetry grid
    ttc_txt = f"  |  TTC: {frame['ttc_seconds']:.2f}s" if frame["ttc_seconds"] is not None else ""
    cv2.putText(canvas, "Incident type", (32, 642), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (184, 163, 148), 1, cv2.LINE_AA)
    cv2.putText(canvas, f"{pretty_inc}{ttc_txt}", (32, 672), cv2.FONT_HERSHEY_SIMPLEX, 0.64, (255, 255, 255), 2, cv2.LINE_AA)

    cv2.putText(canvas, "Risk state", (680, 642), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (184, 163, 148), 1, cv2.LINE_AA)
    risk_txt = "High risk" if is_high else ("Caution" if frame["risk_state"] == "CAUTION" else "Normal")
    risk_col = (90, 90, 255) if is_high else ((60, 210, 250) if frame["risk_state"] == "CAUTION" else (120, 230, 140))
    cv2.putText(canvas, risk_txt, (680, 672), cv2.FONT_HERSHEY_SIMPLEX, 0.68, risk_col, 2, cv2.LINE_AA)

    cv2.putText(canvas, "Data source", (32, 704), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (184, 163, 148), 1, cv2.LINE_AA)
    cv2.putText(canvas, "SUMO simulation (TraCI)", (148, 704), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

    cv2.putText(canvas, "Alert status", (680, 704), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (184, 163, 148), 1, cv2.LINE_AA)
    alert_txt = "Generated" if is_high else "None"
    cv2.putText(canvas, alert_txt, (800, 704), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

    return canvas


def main() -> None:
    import cv2

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    cfg_path = build_network()
    result = run_sumo_traci_episode(sumocfg_path=cfg_path, seed=42, duration_s=14.0, dt_s=0.2, crossing_x_m=40.0)

    json_path = OUT_DIR / "digital_twin_telemetry.json"
    json_path.write_text(json.dumps(result, indent=2), encoding="utf-8")

    raw_mp4 = OUT_DIR / "_digital_twin_raw.mp4"
    final_mp4 = OUT_DIR / "digital_twin_demo.mp4"
    poster_jpg = OUT_DIR / "digital_twin_poster.jpg"

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(raw_mp4), fourcc, 5.0, (1280, 720))
    trails: Dict[str, List[Tuple[int, int]]] = {}
    peak_img = None
    total = len(result["frames"])

    peak_ped_img = None
    peak_any_img = None
    for fr in result["frames"]:
        img = render_frame(fr, trails, total)
        writer.write(img)
        if fr["risk_state"] == "HIGH_RISK" and "pedestrian" in str(fr.get("incident_type", "")).lower():
            if peak_ped_img is None:
                peak_ped_img = img.copy()
        elif fr["risk_state"] == "HIGH_RISK" and peak_any_img is None:
            peak_any_img = img.copy()
    writer.release()

    peak_img = peak_ped_img if peak_ped_img is not None else peak_any_img
    if peak_img is not None:
        cv2.imwrite(str(poster_jpg), peak_img, [cv2.IMWRITE_JPEG_QUALITY, 90])

    # Transcode to browser-playable H.264 if ffmpeg is available; otherwise keep mp4v
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(raw_mp4), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(final_mp4)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        raw_mp4.unlink(missing_ok=True)
        codec = "h264"
    except Exception:
        if final_mp4.exists():
            final_mp4.unlink()
        raw_mp4.replace(final_mp4)
        codec = "mp4v"

    print(json.dumps({
        "ok": True,
        "engine_backend": result["engine_backend"],
        "sumo_version": result["sumo_version"],
        "frames_captured": result["frames_captured"],
        "unique_tracks": result["unique_tracks"],
        "conflict_events_detected": result["conflict_events_detected"],
        "wall_time_s": result["wall_time_s"],
        "telemetry_json": str(json_path),
        "video_mp4": str(final_mp4),
        "video_codec": codec,
        "poster_jpg": str(poster_jpg),
    }, indent=2))


if __name__ == "__main__":
    main()
