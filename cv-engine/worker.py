"""Real-time video ingestion & inference worker for SURAKSHA-VRU.

Pipeline:
  Authorized Camera / Video File
    -> SSRF-guarded source validation
    -> OpenCV frame capture + monotonic timestamping + dropped-frame tracking
    -> Video Quality Intelligence (blur, brightness, contrast, glare, dark)
    -> YOLO + ByteTrack detection/tracking (when ultralytics + licensed weights exist)
    -> Road-plane homography calibration (explicit UNCALIBRATED_IMAGE_SPACE if absent)
    -> ObjectTrack trajectories -> ConflictZone PET -> 2D TTC -> Explainable RiskEngine
    -> Secure Supabase `ingest-risk-event` Edge Function bridge (idempotency-keyed)

Never fabricates detections, risk scores, or live CCTV feeds when dependencies,
weights, or camera permissions are absent.
"""

from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
import socket
import sys
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional

from cv_engine import (
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    RoadPlaneCalibrator,
    TrackObservation,
    check_runtime_capabilities,
)
from cv_engine.privacy import anonymize_frame
from cv_engine.supabase_bridge import SupabaseIngestClient
from cv_engine.video_quality import assess_frame_quality


def redact_stream_url(source: str) -> str:
    """Redact embedded username/password credentials from stream URLs before logging/errors."""
    s = (source or "").strip()
    if not s:
        return ""
    parsed = urllib.parse.urlparse(s)
    if parsed.scheme in ("rtsp", "rtsps", "http", "https") and (parsed.username or parsed.password):
        host = parsed.hostname or ""
        if ":" in host and not host.startswith("["):
            host = f"[{host}]"
        port = f":{parsed.port}" if parsed.port else ""
        return urllib.parse.urlunparse(
            (parsed.scheme, f"***@{host}{port}", parsed.path, parsed.params, parsed.query, parsed.fragment)
        )
    return s


def _is_restricted_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address, allow_local: bool) -> Optional[str]:
    if ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified:
        return f"Blocked restricted IP address: {ip}"
    if ip.is_private and not allow_local:
        return f"Private LAN IP {ip} requires --allow-local after verifying written CCTV permission."
    return None


def validate_stream_source(source: str, allow_local: bool = False) -> Dict[str, Any]:
    """Validate camera/video source with DNS resolution SSRF defense and credential redaction."""
    s = source.strip()
    if not s:
        return {"valid": False, "reason": "Empty video source."}
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in s):
        return {"valid": False, "reason": "Video source contains invalid control characters."}

    # Numeric webcam index (e.g., "0")
    if s.isdigit():
        if not allow_local:
            return {
                "valid": False,
                "reason": "Local webcam index requires --allow-local explicit permission flag.",
            }
        return {"valid": True, "source_type": "LIVE_CAMERA", "target": int(s), "redacted_source": s}

    parsed = urllib.parse.urlparse(s)
    if parsed.scheme in ("rtsp", "rtsps", "http", "https"):
        host = parsed.hostname
        if not host:
            return {"valid": False, "reason": "Stream URL missing hostname."}

        lowered = host.lower().rstrip(".")
        if (
            lowered in ("localhost", "metadata.google.internal", "metadata")
            or lowered.endswith(".localhost")
            or lowered.endswith(".local")
            or lowered.endswith(".internal")
        ):
            return {"valid": False, "reason": f"Blocked sensitive hostname: {host}"}

        # Optional explicit allowlist for production CCTV hosts
        allowlist_raw = os.getenv("SURAKSHA_ALLOWED_CAMERA_HOSTS", "").strip()
        if allowlist_raw:
            allowed_hosts = {h.strip().lower().rstrip(".") for h in allowlist_raw.split(",") if h.strip()}
            if lowered not in allowed_hosts:
                return {"valid": False, "reason": f"Host {host} is not in SURAKSHA_ALLOWED_CAMERA_HOSTS."}

        resolved_ips: List[str] = []
        try:
            ip = ipaddress.ip_address(lowered)
            reason = _is_restricted_ip(ip, allow_local=allow_local)
            if reason:
                return {"valid": False, "reason": reason}
            resolved_ips.append(str(ip))
        except ValueError:
            # Resolve domain name to ALL IPv4/IPv6 addresses to block DNS-based SSRF
            default_port = 554 if parsed.scheme == "rtsp" else 322 if parsed.scheme == "rtsps" else 443 if parsed.scheme == "https" else 80
            port = parsed.port or default_port
            try:
                infos = socket.getaddrinfo(lowered, port, type=socket.SOCK_STREAM)
            except OSError:
                return {"valid": False, "reason": f"DNS resolution failed for host: {host}"}
            if not infos:
                return {"valid": False, "reason": f"No IP addresses resolved for host: {host}"}
            seen = set()
            for info in infos:
                raw_ip = info[4][0]
                if raw_ip in seen:
                    continue
                seen.add(raw_ip)
                ip_obj = ipaddress.ip_address(raw_ip.split("%", 1)[0])
                reason = _is_restricted_ip(ip_obj, allow_local=allow_local)
                if reason:
                    return {"valid": False, "reason": f"Host {host} resolved to restricted address ({reason})"}
                resolved_ips.append(str(ip_obj))

        source_type = "AUTHORIZED_CCTV" if parsed.scheme in ("rtsp", "rtsps") else "LIVE_CAMERA"
        return {
            "valid": True,
            "source_type": source_type,
            "target": s,
            "redacted_source": redact_stream_url(s),
            "resolved_ips": resolved_ips,
        }

    # Local recorded file
    p = Path(s)
    if not p.is_file():
        return {"valid": False, "reason": f"Video file not found: {redact_stream_url(s)}"}
    return {"valid": True, "source_type": "RECORDED_VIDEO", "target": str(p.resolve()), "redacted_source": str(p.name)}


def inspect_video_source(source: str, allow_local: bool = False, max_frames: int = 10) -> Dict[str, Any]:
    """Open an authorized video source with OpenCV, measure FPS/resolution/quality, never faking YOLO."""
    check = validate_stream_source(source, allow_local=allow_local)
    if not check["valid"]:
        return {"ok": False, "status": "INVALID_SOURCE", "error": check["reason"]}

    try:
        import cv2  # type: ignore
    except ImportError:
        return {"ok": False, "status": "DEPENDENCY_MISSING", "error": "opencv-python-headless is not installed."}

    cap = cv2.VideoCapture(check["target"])
    if not cap.isOpened():
        return {"ok": False, "status": "CAMERA_OR_FILE_UNAVAILABLE", "error": f"Failed to open {check.get('redacted_source', redact_stream_url(source))}"}

    frames_read = 0
    quality_samples = []
    t0 = time.monotonic()
    fps_reported = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

    try:
        while frames_read < max_frames:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            frames_read += 1
            if frames_read == 1 or frames_read % 5 == 0:
                q = assess_frame_quality(frame)
                quality_samples.append({
                    "frame_index": frames_read,
                    "quality_score": q.quality_score,
                    "quality_level": q.quality_level,
                    "quality_issues": q.quality_issues,
                })
    finally:
        cap.release()

    elapsed_ms = (time.monotonic() - t0) * 1000.0
    if frames_read == 0:
        return {
            "ok": False,
            "status": "NO_FRAMES_READ",
            "source_type": check["source_type"],
            "error": "Opened source but read 0 frames (corrupted file, codec mismatch, or disconnected stream).",
        }

    return {
        "ok": True,
        "status": "SOURCE_VERIFIED",
        "source_type": check["source_type"],
        "resolution": {"width": width, "height": height},
        "reported_fps": round(fps_reported, 2),
        "frames_read": frames_read,
        "read_elapsed_ms": round(elapsed_ms, 2),
        "quality_samples": quality_samples,
    }


def run_worker(
    source: str,
    weights: Optional[str] = None,
    camera_id: Optional[str] = None,
    source_id: Optional[str] = None,
    allow_local: bool = False,
    max_frames: int = 300,
    push_supabase: bool = False,
    sample_every_n: int = 1,
    calibration_json: Optional[str] = None,
    anonymize_output: Optional[str] = None,
    blur_method: str = "gaussian",
) -> Dict[str, Any]:
    """Run real frame-by-frame YOLO + ByteTrack -> RiskEngine -> Supabase ingestion."""
    check = validate_stream_source(source, allow_local=allow_local)
    if not check["valid"]:
        return {"ok": False, "status": "INVALID_SOURCE", "error": check["reason"]}

    caps = check_runtime_capabilities(weights_path=weights)
    if not caps["video_inference_ready"]:
        # Still run truthful OpenCV video inspection so operators see real frame quality!
        inspection = inspect_video_source(source, allow_local=allow_local, max_frames=min(10, max_frames))
        return {
            "ok": False,
            "status": "WEIGHTS_OR_ULTRALYTICS_MISSING",
            "runtime_capabilities": caps,
            "video_inspection": inspection,
            "error": "Live YOLO + ByteTrack inference requires `ultralytics` and licensed model weights. Zero fake detections emitted.",
        }

    import cv2  # type: ignore
    from ultralytics import YOLO  # type: ignore

    model = YOLO(weights)
    cfg = PipelineConfig(
        processing_mode="REAL" if check["source_type"] in ("LIVE_CAMERA", "AUTHORIZED_CCTV") else "REAL",
        camera_id=camera_id,
        source_id=source_id,
    )
    # Optionally load site-specific ground-plane homography calibration JSON
    calibrator = RoadPlaneCalibrator()
    if calibration_json and Path(calibration_json).is_file():
        cal_cfg = json.loads(Path(calibration_json).read_text(encoding="utf-8"))
        img_pts = cal_cfg.get("image_points_px") or []
        wld_pts = cal_cfg.get("world_points_m") or []
        if len(img_pts) >= 4 and len(img_pts) == len(wld_pts):
            calibrator = RoadPlaneCalibrator.from_correspondences(img_pts, wld_pts)
    engine = RiskEngine(cfg)
    bridge = SupabaseIngestClient()
    tracks: Dict[str, ObjectTrack] = {}

    cap = cv2.VideoCapture(check["target"])
    if not cap.isOpened():
        return {"ok": False, "status": "CAMERA_OR_FILE_UNAVAILABLE", "error": f"Failed to open {check.get('redacted_source', redact_stream_url(source))}"}

    processed = 0
    dropped = 0
    events_emitted = 0
    frame_idx = 0
    writer = None
    faces_blurred_total = 0
    plates_blurred_total = 0
    t_start = time.monotonic()

    try:
        while processed < max_frames:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            frame_idx += 1
            if sample_every_n > 1 and (frame_idx - 1) % sample_every_n != 0:
                dropped += 1
                continue

            now_s = time.monotonic() - t_start
            q = assess_frame_quality(frame)
            results = model.track(frame, persist=True, tracker="bytetrack.yaml", verbose=False)
            processed += 1

            active_ids = []
            privacy_detections = []
            if results and results[0].boxes is not None and results[0].boxes.id is not None:
                boxes = results[0].boxes
                for xyxy, cls_idx, conf, tid in zip(
                    boxes.xyxy.tolist(),
                    boxes.cls.tolist(),
                    boxes.conf.tolist(),
                    boxes.id.tolist(),
                ):
                    raw_label = str(model.names.get(int(cls_idx), ""))
                    cls_cfg = cfg.resolve_canonical_class(raw_label)
                    if cls_cfg is None:
                        continue
                    privacy_detections.append((cls_cfg.canonical_name, xyxy))
                    track_id = f"{camera_id or 'cam'}_{int(tid)}"
                    cx = (xyxy[0] + xyxy[2]) / 2.0
                    bottom_y = xyxy[3]
                    proj = calibrator.project((cx, bottom_y))

                    if track_id not in tracks:
                        tracks[track_id] = ObjectTrack(
                            track_id=track_id,
                            canonical_class=cls_cfg.canonical_name,
                            category=cls_cfg.category,
                            collision_radius_m=cls_cfg.collision_radius_m,
                        )
                    tracks[track_id].add_observation(
                        TrackObservation(
                            timestamp_s=now_s,
                            x=proj.x,
                            y=proj.y,
                            confidence=float(conf),
                            units=proj.units,
                            calibration_status=proj.calibration_status,
                        )
                    )
                    active_ids.append(track_id)

            if anonymize_output:
                if writer is None:
                    h, w = frame.shape[:2]
                    out_fps = float(cap.get(cv2.CAP_PROP_FPS) or 15.0)
                    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
                    writer = cv2.VideoWriter(str(anonymize_output), fourcc, max(1.0, out_fps), (w, h))
                anon_frame, anon_res = anonymize_frame(
                    frame,
                    method=blur_method,  # type: ignore[arg-type]
                    detections=privacy_detections,
                )
                faces_blurred_total += anon_res.faces_blurred
                plates_blurred_total += anon_res.plates_blurred
                if anon_frame is not None:
                    writer.write(anon_frame)

            # Skip automated risk alerts when video quality is UNUSABLE
            if q.quality_level == "UNUSABLE":
                continue

            states = [
                st
                for st in (tracks[tid].estimate_state(now_s) for tid in active_ids if tid in tracks)
                if st is not None
            ]
            for i in range(len(states)):
                for j in range(i + 1, len(states)):
                    res = engine.assess_pair(states[i], states[j], now_s=now_s)
                    if res is None or res.risk_level not in ("HIGH", "MEDIUM"):
                        continue
                    if res.suppressed_by_cooldown:
                        continue
                    idem = hashlib.sha256(
                        f"{source_id}:{frame_idx}:{sorted(res.involved_track_ids)}:{res.risk_level}".encode()
                    ).hexdigest()[:32]
                    payload = res.to_ingest_payload(
                        source_id=source_id,
                        camera_id=camera_id,
                        idempotency_key=idem,
                    )
                    events_emitted += 1
                    if push_supabase and bridge.is_configured:
                        bridge.send_risk_event(payload)
    finally:
        if writer is not None:
            writer.release()
        cap.release()

    elapsed_s = max(1e-6, time.monotonic() - t_start)
    return {
        "ok": True,
        "status": "COMPLETED",
        "source_type": check["source_type"],
        "frames_processed": processed,
        "frames_dropped": dropped,
        "measured_fps": round(processed / elapsed_s, 2),
        "events_emitted": events_emitted,
        "calibration_status": calibrator.status,
        "anonymized_output": str(anonymize_output) if anonymize_output else None,
        "faces_blurred_total": faces_blurred_total,
        "plates_blurred_total": plates_blurred_total,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="SURAKSHA-VRU real-time video & inference worker")
    parser.add_argument("--source", required=True, help="Webcam index, authorized RTSP URL, or video path")
    parser.add_argument("--weights", default=None, help="Path to licensed YOLO .pt/.onnx weights")
    parser.add_argument("--camera-id", default=None)
    parser.add_argument("--source-id", default=None)
    parser.add_argument("--allow-local", action="store_true", help="Explicitly allow webcam index or private LAN CCTV")
    parser.add_argument("--max-frames", type=int, default=60)
    parser.add_argument("--sample-every-n", type=int, default=1)
    parser.add_argument("--calibration-json", default=None, help="Optional site-specific 4-point homography calibration JSON")
    parser.add_argument("--anonymize-output", default=None, help="Optional MP4 path to write locally face/plate-blurred frames")
    parser.add_argument("--blur-method", choices=("gaussian", "pixelate"), default="gaussian")
    parser.add_argument("--push-supabase", action="store_true")
    args = parser.parse_args()

    out = run_worker(
        source=args.source,
        weights=args.weights,
        camera_id=args.camera_id,
        source_id=args.source_id,
        allow_local=args.allow_local,
        max_frames=args.max_frames,
        push_supabase=args.push_supabase,
        sample_every_n=args.sample_every_n,
        calibration_json=args.calibration_json,
        anonymize_output=args.anonymize_output,
        blur_method=args.blur_method,
    )
    print(json.dumps(out, indent=2))
    sys.exit(0 if out.get("ok") else 2)
