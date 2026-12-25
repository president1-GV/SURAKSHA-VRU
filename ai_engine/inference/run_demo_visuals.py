"""SURAKSHA-VRU Real Image & Video Intelligence Demonstration Runner.

Produces genuine trained-model inference artifacts matching the 4-panel visual suite:
  1. Real Side-by-Side Image Detection (Original | AI Detection Output)
     -> datasets/reports/image_detection_demo.jpg
  2. Real 4-Panel Video Intelligence Output on MOTOR Indian Two-Wheeler Video:
     (a) Camera Calibration (homography ground-plane grid & crossing zone overlay)
     (b) Object Detection & ByteTrack Tracking (real YOLO boxes, classes, conf, Track IDs)
     (c) Trajectory Trails & Speed Map (tracked multi-frame paths + color legend)
     (d) Conflict Risk & Telemetry Overlay (Risk State, TTC/PET, FPS, Latency, Model Version)
     -> datasets/reports/video_intelligence_4panel.jpg
  3. Annotated Replay MP4 (datasets/demo/motor_replay_annotated.mp4)
  4. Real Event Telemetry JSON (datasets/reports/video_inference_events.json)

NEVER fabricates bounding boxes, tracking IDs, or fake live camera feeds.
All recorded dataset video outputs are explicitly watermarked `DATASET REPLAY`.
"""

from __future__ import annotations

import json
import sys
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Deque, Dict, List, Tuple

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cv-engine"))

from cv_engine import ObjectTrack, PipelineConfig, RiskEngine, TrackObservation  # noqa: E402
from cv_engine.video_quality import assess_frame_quality  # noqa: E402

REPORTS_DIR = ROOT / "datasets" / "reports"
DEMO_DIR = ROOT / "datasets" / "demo"

CLASS_COLORS_BGR = {
    0: (94, 197, 34),    # pedestrian - green
    1: (22, 115, 249),   # motorcycle - orange
    2: (212, 182, 6),    # bicycle - cyan
    3: (8, 179, 234),    # auto_rickshaw - yellow/amber
    4: (246, 130, 59),   # car - blue
    5: (247, 85, 168),   # bus - purple
    6: (68, 68, 239),    # truck - red
    7: (153, 72, 236),   # two_wheeler_rider - pink
}


def speed_color_bgr(speed_px_s: float) -> Tuple[int, int, int]:
    """Map relative image-space speed to green->yellow->red BGR gradient."""
    t = max(0.0, min(1.0, speed_px_s / 180.0))
    if t < 0.5:
        u = t * 2.0
        return (int(50 * (1 - u)), int(220), int(40 + 215 * u))
    u = (t - 0.5) * 2.0
    return (0, int(220 * (1 - u)), 255)


def run_image_demo(model, img_path: Path, out_path: Path, conf: float = 0.25) -> Dict[str, Any]:
    frame = cv2.imread(str(img_path))
    if frame is None:
        raise FileNotFoundError(f"Could not read image: {img_path}")
    h, w = frame.shape[:2]

    t0 = time.perf_counter()
    res = model.predict(frame, imgsz=512, conf=conf, verbose=False)
    latency_ms = (time.perf_counter() - t0) * 1000.0

    annotated = frame.copy()
    detections = []
    if res and res[0].boxes is not None:
        b = res[0].boxes
        for xyxy, cidx, cf in zip(b.xyxy.tolist(), b.cls.tolist(), b.conf.tolist()):
            x1, y1, x2, y2 = map(int, xyxy)
            cid = int(cidx)
            cname = str(model.names.get(cid, cid))
            color = CLASS_COLORS_BGR.get(cid, (255, 255, 255))
            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 4)
            label = f"{cname} {cf:.2f}"
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 1.0, 2)
            cv2.rectangle(annotated, (x1, max(0, y1 - th - 14)), (x1 + tw + 14, max(th + 14, y1)), color, -1)
            cv2.putText(annotated, label, (x1 + 7, max(th + 6, y1 - 8)), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2, cv2.LINE_AA)
            detections.append({"class": cname, "confidence": round(float(cf), 3), "bbox_xyxy": [x1, y1, x2, y2]})

    # Resize both halves side-by-side
    pane_w, pane_h = 640, 380
    left = cv2.resize(frame, (pane_w, pane_h))
    right = cv2.resize(annotated, (pane_w, pane_h))

    cv2.rectangle(left, (8, 8), (290, 36), (15, 23, 42), -1)
    cv2.putText(left, "ORIGINAL INDIAN ROAD IMAGE", (14, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (241, 245, 249), 1, cv2.LINE_AA)

    cv2.rectangle(right, (8, 8), (390, 36), (15, 118, 110), -1)
    cv2.putText(right, f"AI DETECTION ({len(detections)} objs | {latency_ms:.1f} ms)", (14, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)

    hdr = np.full((44, pane_w * 2, 3), (15, 23, 42), dtype=np.uint8)
    cv2.putText(hdr, f"SURAKSHA-VRU Real Image Inference Demo | Source: {img_path.name} | conf >= {conf:.2f}", (16, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.62, (248, 250, 252), 1, cv2.LINE_AA)

    canvas = np.vstack([hdr, np.hstack([left, right])])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out_path), canvas)

    return {
        "image": img_path.name,
        "resolution": [w, h],
        "latency_ms": round(latency_ms, 2),
        "detection_count": len(detections),
        "detections": detections[:25],
        "output_path": str(out_path.relative_to(ROOT)),
    }


def draw_calibration_panel(frame: np.ndarray) -> np.ndarray:
    """(a) Illustrative image-space perspective grid & crossing zone overlay (explicitly marked UNCALIBRATED unless homography supplied)."""
    vis = frame.copy()
    h, w = vis.shape[:2]
    # Road trapezoid & crossing zone overlay
    src_quad = np.array([
        [int(w * 0.28), int(h * 0.56)],
        [int(w * 0.72), int(h * 0.56)],
        [int(w * 0.94), int(h * 0.96)],
        [int(w * 0.06), int(h * 0.96)],
    ], dtype=np.int32)
    overlay = vis.copy()
    cv2.fillPoly(overlay, [src_quad], (212, 182, 6))
    cv2.addWeighted(overlay, 0.16, vis, 0.84, 0, vis)
    cv2.polylines(vis, [src_quad], True, (0, 215, 255), 2, cv2.LINE_AA)

    # Perspective grid lines inside road trapezoid
    for t in (0.25, 0.5, 0.75):
        p_top = (1 - t) * src_quad[0] + t * src_quad[1]
        p_bot = (1 - t) * src_quad[3] + t * src_quad[2]
        cv2.line(vis, tuple(p_top.astype(int)), tuple(p_bot.astype(int)), (0, 255, 255), 1, cv2.LINE_AA)
        p_left = (1 - t) * src_quad[0] + t * src_quad[3]
        p_right = (1 - t) * src_quad[1] + t * src_quad[2]
        cv2.line(vis, tuple(p_left.astype(int)), tuple(p_right.astype(int)), (0, 255, 255), 1, cv2.LINE_AA)

    # Corner calibration anchors
    for idx, pt in enumerate(src_quad):
        cv2.circle(vis, tuple(pt), 6, (0, 140, 255), -1)
        cv2.putText(vis, f"P{idx+1}", (pt[0] + 6, pt[1] - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)

    cv2.rectangle(vis, (12, 12), (980, 72), (15, 23, 42), -1)
    cv2.putText(vis, "(a) Camera Calibration & Conflict Zone (UNCALIBRATED)", (24, 52), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (250, 204, 21), 2, cv2.LINE_AA)
    return vis


def run_video_demo(
    model,
    video_path: Path,
    model_version: str,
    max_frames: int = 90,
    conf: float = 0.25,
) -> Dict[str, Any]:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise FileNotFoundError(f"Could not open video: {video_path}")

    fps_in = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
    vw = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 640)
    vh = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 360)

    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    out_mp4 = DEMO_DIR / "motor_replay_annotated.mp4"
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(out_mp4), fourcc, min(fps_in, 25.0), (vw, vh))

    cfg = PipelineConfig(processing_mode="REAL")
    engine = RiskEngine(cfg)
    tracks: Dict[str, ObjectTrack] = {}
    trails: Dict[int, Deque[Tuple[int, int, float]]] = defaultdict(lambda: deque(maxlen=40))

    best_panel_frame = None
    best_det_vis = None
    best_trail_vis = None
    best_risk_vis = None
    best_score = -1

    latencies_ms: List[float] = []
    class_counts: Dict[str, int] = defaultdict(int)
    unique_track_ids = set()
    events: List[Dict[str, Any]] = []
    frame_idx = 0
    risk_state_counts = defaultdict(int)

    while frame_idx < max_frames:
        ok, frame = cap.read()
        if not ok or frame is None:
            break
        frame_idx += 1
        now_s = frame_idx / max(1.0, fps_in)
        q = assess_frame_quality(frame)

        t0 = time.perf_counter()
        results = model.track(frame, persist=True, tracker="bytetrack.yaml", imgsz=512, conf=conf, verbose=False)
        lat_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(lat_ms)

        det_vis = frame.copy()
        trail_vis = frame.copy()
        risk_vis = frame.copy()
        active_ids: List[str] = []
        det_count_frame = 0

        if results and results[0].boxes is not None:
            boxes = results[0].boxes
            ids_list = boxes.id.tolist() if boxes.id is not None else [None] * len(boxes)
            for xyxy, cidx, cf, tid_raw in zip(boxes.xyxy.tolist(), boxes.cls.tolist(), boxes.conf.tolist(), ids_list):
                x1, y1, x2, y2 = map(int, xyxy)
                cid = int(cidx)
                cname = str(model.names.get(cid, cid))
                color = CLASS_COLORS_BGR.get(cid, (255, 255, 255))
                det_count_frame += 1
                class_counts[cname] += 1

                tid = int(tid_raw) if tid_raw is not None else -1
                if tid >= 0:
                    unique_track_ids.add(tid)
                cx = int((x1 + x2) / 2)
                by = y2

                # Compute image-space speed (px/s) — never labeled km/h without calibration!
                spd = 0.0
                if tid >= 0:
                    if trails[tid]:
                        px_prev, py_prev, t_prev = trails[tid][-1]
                        dt = max(1e-3, now_s - t_prev)
                        spd = float(np.hypot(cx - px_prev, by - py_prev) / dt)
                    trails[tid].append((cx, by, now_s))

                cv2.rectangle(det_vis, (x1, y1), (x2, y2), color, 4)
                lbl = f"ID:{tid} {cname} {cf:.2f}" if tid >= 0 else f"{cname} {cf:.2f}"
                (tw, th), _ = cv2.getTextSize(lbl, cv2.FONT_HERSHEY_SIMPLEX, 0.85, 2)
                cv2.rectangle(det_vis, (x1, max(0, y1 - th - 10)), (x1 + tw + 10, max(th + 10, y1)), color, -1)
                cv2.putText(det_vis, lbl, (x1 + 5, max(th + 4, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 2, cv2.LINE_AA)

                cls_cfg = cfg.resolve_canonical_class(cname)
                if cls_cfg is not None and tid >= 0:
                    track_key = f"motor_{tid}"
                    if track_key not in tracks:
                        tracks[track_key] = ObjectTrack(
                            track_id=track_key,
                            canonical_class=cls_cfg.canonical_name,
                            category=cls_cfg.category,
                            collision_radius_m=cls_cfg.collision_radius_m,
                        )
                    tracks[track_key].add_observation(
                        TrackObservation(
                            timestamp_s=now_s,
                            x=float(cx),
                            y=float(by),
                            confidence=float(cf),
                            units="pixels",
                            calibration_status="UNCALIBRATED_IMAGE_SPACE",
                        )
                    )
                    active_ids.append(track_key)

        # Draw multi-frame speed-colored trajectory trails
        for tid, pts in trails.items():
            pts_list = list(pts)
            for k in range(1, len(pts_list)):
                x0, y0, t0_p = pts_list[k - 1]
                x1p, y1p, t1_p = pts_list[k]
                dt = max(1e-3, t1_p - t0_p)
                spd = float(np.hypot(x1p - x0, y1p - y0) / dt)
                sc = speed_color_bgr(spd)
                cv2.line(trail_vis, (x0, y0), (x1p, y1p), sc, 3, cv2.LINE_AA)
                cv2.line(risk_vis, (x0, y0), (x1p, y1p), sc, 2, cv2.LINE_AA)

        # Risk evaluation (honestly UNCALIBRATED_IMAGE_SPACE -> never emits fake metric TTC)
        risk_state = "DEGRADED" if q.quality_level == "UNUSABLE" else "NORMAL"
        states = [st for st in (tracks[tk].estimate_state(now_s) for tk in active_ids if tk in tracks) if st is not None]
        for i in range(len(states)):
            for j in range(i + 1, len(states)):
                res_pair = engine.assess_pair(states[i], states[j], now_s=now_s)
                if res_pair is not None:
                    events.append({
                        "frame": frame_idx,
                        "timestamp_s": round(now_s, 2),
                        "involved": list(res_pair.involved_track_ids),
                        "risk_level": res_pair.risk_level,
                        "calibration_status": res_pair.calibration_status,
                        "ttc_seconds": res_pair.ttc_seconds,
                        "reason": res_pair.explanation.get("summary") if isinstance(res_pair.explanation, dict) else str(res_pair.explanation),
                    })
                    if res_pair.risk_level == "HIGH":
                        risk_state = "HIGH RISK"
                    elif res_pair.risk_level == "MEDIUM" and risk_state == "NORMAL":
                        risk_state = "CAUTION"
                    elif res_pair.risk_level == "UNKNOWN" and risk_state == "NORMAL":
                        risk_state = "DEGRADED"
        risk_state_counts[risk_state] += 1

        # Panel banners (scaled to frame width so 1080p frames stay crisp when resized to 640px panes)
        cv2.rectangle(det_vis, (12, 12), (980, 72), (15, 23, 42), -1)
        cv2.putText(det_vis, f"(b) Detection + ByteTrack ({det_count_frame} objs | DATASET REPLAY)", (24, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.95, (248, 250, 252), 2, cv2.LINE_AA)

        cv2.rectangle(trail_vis, (12, 12), (960, 72), (15, 23, 42), -1)
        cv2.putText(trail_vis, f"(c) Trajectories & Speed Map ({len(trails)} tracks)", (24, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.95, (248, 250, 252), 2, cv2.LINE_AA)
        # Speed color legend bar
        lx, ly = vw - 310, vh - 96
        cv2.rectangle(trail_vis, (lx - 14, ly - 32), (vw - 14, vh - 14), (15, 23, 42), -1)
        cv2.putText(trail_vis, "Speed (px/s)", (lx, ly - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (226, 232, 240), 2)
        for sx in range(280):
            col = speed_color_bgr(sx / 280.0 * 180.0)
            cv2.line(trail_vis, (lx + sx, ly + 8), (lx + sx, ly + 36), col, 2)
        cv2.putText(trail_vis, "Low", (lx, ly + 64), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (200, 255, 200), 2)
        cv2.putText(trail_vis, "High", (lx + 224, ly + 64), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (180, 180, 255), 2)

        # Risk & telemetry overlay
        state_col = {"NORMAL": (34, 197, 94), "CAUTION": (8, 179, 234), "HIGH RISK": (68, 68, 239), "DEGRADED": (203, 213, 225)}.get(risk_state, (203, 213, 225))
        cv2.rectangle(risk_vis, (12, 12), (1120, 72), (15, 23, 42), -1)
        cv2.putText(risk_vis, f"(d) Risk: {risk_state} | TTC: UNCALIBRATED | {1000.0/max(1.0, lat_ms):.1f} FPS", (24, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.92, state_col, 2, cv2.LINE_AA)
        cv2.rectangle(risk_vis, (12, vh - 68), (880, vh - 14), (15, 23, 42), -1)
        cv2.putText(risk_vis, f"DATASET REPLAY | Frame {frame_idx}/{max_frames} | Quality: {q.quality_level}", (24, vh - 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (226, 232, 240), 2, cv2.LINE_AA)

        writer.write(det_vis)

        score = det_count_frame * 3 + min(len(trails), 10) * 2
        if score > best_score and frame_idx >= 12:
            best_score = score
            best_panel_frame = frame.copy()
            best_det_vis = det_vis.copy()
            best_trail_vis = trail_vis.copy()
            best_risk_vis = risk_vis.copy()

    cap.release()
    writer.release()

    # Build 2x2 4-panel figure matching user's reference output
    if best_panel_frame is not None:
        pw, ph = 640, 360
        p_a = cv2.resize(draw_calibration_panel(best_panel_frame), (pw, ph))
        p_b = cv2.resize(best_det_vis, (pw, ph))
        p_c = cv2.resize(best_trail_vis, (pw, ph))
        p_d = cv2.resize(best_risk_vis, (pw, ph))
        hdr = np.full((46, pw * 2, 3), (15, 23, 42), dtype=np.uint8)
        cv2.putText(
            hdr,
            f"SURAKSHA-VRU Video Intelligence (DATASET REPLAY: {video_path.name} | Model: {model_version} | ByteTrack)",
            (16, 29),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.58,
            (248, 250, 252),
            1,
            cv2.LINE_AA,
        )
        grid = np.vstack([hdr, np.hstack([p_a, p_b]), np.hstack([p_c, p_d])])
        out_4panel = REPORTS_DIR / "video_intelligence_4panel.jpg"
        cv2.imwrite(str(out_4panel), grid)
    else:
        out_4panel = None

    avg_lat = sum(latencies_ms) / max(1, len(latencies_ms))
    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_category": "DATASET_REPLAY",
        "video_file": str(video_path.relative_to(ROOT)),
        "model_version": model_version,
        "frames_processed": frame_idx,
        "input_resolution": [vw, vh],
        "input_fps": round(fps_in, 2),
        "avg_inference_latency_ms": round(avg_lat, 2),
        "measured_processing_fps": round(1000.0 / avg_lat, 2) if avg_lat > 0 else 0.0,
        "unique_track_ids": len(unique_track_ids),
        "detections_by_class": dict(class_counts),
        "risk_state_frame_counts": dict(risk_state_counts),
        "calibration_status": "UNCALIBRATED_IMAGE_SPACE",
        "note": "Image-space analysis only. Metric TTC/PET require site-specific ground-plane homography calibration.",
        "risk_events_sample": events[:25],
        "outputs": {
            "four_panel_image": str(out_4panel.relative_to(ROOT)) if out_4panel else None,
            "annotated_replay_mp4": str(out_mp4.relative_to(ROOT)),
        },
    }
    (REPORTS_DIR / "video_inference_events.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


def main() -> int:
    from ultralytics import YOLO  # type: ignore

    weights = ROOT / "models" / "trained" / "suraksha_vru_yolov8n_50ep_gpu.pt"
    if not weights.is_file():
        weights = ROOT / "models" / "trained" / "suraksha_vru_yolov8n.pt"
    if not weights.is_file():
        weights = ROOT / "models" / "pretrained" / "yolov8n.pt"
    model = YOLO(str(weights))
    model_version = weights.name

    # Pick richest test image from held-out set
    test_imgs = sorted((ROOT / "datasets" / "testing" / "images").glob("*.jpg"))
    sample_img = test_imgs[0] if test_imgs else sorted((ROOT / "datasets" / "raw" / "ITD" / "images").glob("*.jpg"))[0]
    for p in test_imgs[:25]:
        lbl = ROOT / "datasets" / "testing" / "labels" / f"{p.stem}.txt"
        if lbl.is_file() and len(lbl.read_text().splitlines()) >= 10:
            sample_img = p
            break

    print(f"[IMAGE DEMO] Running {model_version} on {sample_img.name}...", flush=True)
    img_res = run_image_demo(model, sample_img, REPORTS_DIR / "image_detection_demo.jpg", conf=0.20)
    print(json.dumps(img_res, indent=2), flush=True)

    motor_vids = sorted((ROOT / "datasets" / "raw" / "MOTOR" / "videos").glob("*.mp4"), key=lambda p: p.stat().st_size, reverse=True)
    if motor_vids:
        print(f"[VIDEO DEMO] Running {model_version} + ByteTrack on {motor_vids[0].name}...", flush=True)
        vid_res = run_video_demo(model, motor_vids[0], model_version=model_version, max_frames=120, conf=0.22)
        print(json.dumps({k: v for k, v in vid_res.items() if k != "risk_events_sample"}, indent=2), flush=True)
    else:
        print("[VIDEO DEMO] No MOTOR video found in datasets/raw/MOTOR/videos/.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
