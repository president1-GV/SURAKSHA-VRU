"""Automated privacy anonymization (face & number-plate blurring) for SURAKSHA-VRU.

Applies Gaussian blur or pixelation to detected face regions, candidate
number-plate regions, and optional caller-supplied bounding boxes (e.g., upper
portion of pedestrian detections or lower bumper band of vehicles) BEFORE any
retained clip or snapshot leaves the edge device.

Honesty boundary:
  Haar-cascade and heuristic ROI blurring are prototype privacy-by-design
  filters, NOT a guaranteed 100% redaction system or legal compliance verdict
  under the Digital Personal Data Protection Act, 2023. Manual review is
  still required before publishing retained footage.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, List, Literal, Optional, Sequence, Tuple

BlurMethod = Literal["gaussian", "pixelate"]
BoxXYXY = Tuple[int, int, int, int]


@dataclass(frozen=True)
class AnonymizationResult:
    applied: bool
    method: BlurMethod
    faces_blurred: int = 0
    plates_blurred: int = 0
    explicit_regions_blurred: int = 0
    cascade_status: dict = field(default_factory=dict)
    warnings: List[str] = field(default_factory=list)
    privacy_notice: str = (
        "Prototype automated blur applied locally; manual QA required prior to "
        "sharing or publishing retained road-scene footage."
    )


def _clamp_box(box: Sequence[float], width: int, height: int) -> Optional[BoxXYXY]:
    if len(box) != 4:
        return None
    x1, y1, x2, y2 = (int(round(float(v))) for v in box)
    x1 = max(0, min(width, x1))
    y1 = max(0, min(height, y1))
    x2 = max(0, min(width, x2))
    y2 = max(0, min(height, y2))
    if x2 <= x1 or y2 <= y1:
        return None
    return (x1, y1, x2, y2)


def _apply_blur_inplace(frame, box: BoxXYXY, method: BlurMethod, kernel_scale: float = 0.35) -> None:
    import cv2  # type: ignore

    x1, y1, x2, y2 = box
    roi = frame[y1:y2, x1:x2]
    if roi.size == 0:
        return
    rh, rw = roi.shape[:2]

    if method == "pixelate":
        # Downsample then upsample with nearest-neighbor for irreversible mosaicing
        small_w = max(2, min(16, rw // 6))
        small_h = max(2, min(16, rh // 6))
        small = cv2.resize(roi, (small_w, small_h), interpolation=cv2.INTER_LINEAR)
        frame[y1:y2, x1:x2] = cv2.resize(small, (rw, rh), interpolation=cv2.INTER_NEAREST)
        return

    # Gaussian blur with odd kernel scaled to region size (min 15, max 99)
    k = int(max(15, min(99, round(min(rw, rh) * kernel_scale))))
    if k % 2 == 0:
        k += 1
    frame[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (k, k), 0)


def derive_privacy_rois_from_detections(
    detections: Iterable[Tuple[str, Sequence[float]]],
) -> List[Tuple[str, BoxXYXY]]:
    """Derive conservative upper-head (pedestrian/rider) and lower-bumper (plate) ROIs.

    Accepts iterable of `(canonical_class, (x1, y1, x2, y2))` tuples so YOLO
    detections reinforce Haar cascades at steeper CCTV angles or low light.
    """
    rois: List[Tuple[str, BoxXYXY]] = []
    for cls_name, raw in detections:
        if len(raw) != 4:
            continue
        x1, y1, x2, y2 = (int(round(float(v))) for v in raw)
        w = x2 - x1
        h = y2 - y1
        if w <= 2 or h <= 2:
            continue
        cls_low = cls_name.lower().strip()
        if cls_low in ("pedestrian", "person", "two_wheeler_rider", "rider"):
            # Blur top 32% of person/rider box as a head/face region safeguard
            rois.append(("face_roi", (x1, y1, x2, y1 + max(4, int(h * 0.32)))))
        elif cls_low in ("motorcycle", "auto_rickshaw", "car", "bus", "truck", "vehicle"):
            # Blur lower-middle band where front/rear Indian registration plates sit
            py1 = y1 + int(h * 0.62)
            py2 = y1 + int(h * 0.96)
            px1 = x1 + int(w * 0.15)
            px2 = x2 - int(w * 0.15)
            if px2 > px1 and py2 > py1:
                rois.append(("plate_roi", (px1, py1, px2, py2)))
    return rois


def _load_cascade(filename: str):
    import cv2  # type: ignore

    data_dir = getattr(getattr(cv2, "data", None), "haarcascades", "")
    if not data_dir:
        return None
    path = Path(data_dir) / filename
    if not path.is_file():
        return None
    cascade = cv2.CascadeClassifier(str(path))
    if cascade.empty():
        return None
    return cascade


def anonymize_frame(
    frame,
    *,
    method: BlurMethod = "gaussian",
    blur_faces: bool = True,
    blur_plates: bool = True,
    extra_regions: Optional[Iterable[Sequence[float]]] = None,
    detections: Optional[Iterable[Tuple[str, Sequence[float]]]] = None,
    copy_frame: bool = True,
):
    """Return `(anonymized_frame, AnonymizationResult)`.

    Works cleanly without raising if OpenCV or optional Haar XML cascades are
    unavailable — explicitly reporting status in `warnings` and `cascade_status`.
    """
    if frame is None:
        return None, AnonymizationResult(
            applied=False,
            method=method,
            warnings=["MISSING_FRAME"],
        )

    try:
        import cv2  # type: ignore
    except ImportError:
        return frame, AnonymizationResult(
            applied=False,
            method=method,
            warnings=["OPENCV_NOT_INSTALLED"],
        )

    if getattr(frame, "size", 0) == 0:
        return frame, AnonymizationResult(
            applied=False,
            method=method,
            warnings=["EMPTY_FRAME"],
        )

    if method not in ("gaussian", "pixelate"):
        raise ValueError(f"Unsupported blur method: {method!r}")

    out = frame.copy() if copy_frame else frame
    h, w = out.shape[:2]
    gray = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY) if len(out.shape) == 3 else out

    faces_blurred = 0
    plates_blurred = 0
    explicit_blurred = 0
    warnings: List[str] = []
    cascade_status = {}

    if blur_faces:
        frontal = _load_cascade("haarcascade_frontalface_default.xml")
        profile = _load_cascade("haarcascade_profileface.xml")
        cascade_status["frontal_face"] = frontal is not None
        cascade_status["profile_face"] = profile is not None
        if frontal is None and profile is None:
            warnings.append("FACE_CASCADE_UNAVAILABLE")
        for cascade in (frontal, profile):
            if cascade is None:
                continue
            rects = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(18, 18))
            for (x, y, rw, rh) in rects:
                box = _clamp_box((x, y, x + rw, y + rh), w, h)
                if box is not None:
                    _apply_blur_inplace(out, box, method)
                    faces_blurred += 1

    if blur_plates:
        plate_cascade = _load_cascade("haarcascade_russian_plate_number.xml")
        cascade_status["plate_cascade"] = plate_cascade is not None
        if plate_cascade is None:
            warnings.append("PLATE_CASCADE_UNAVAILABLE")
        else:
            rects = plate_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=3, minSize=(24, 10))
            for (x, y, rw, rh) in rects:
                box = _clamp_box((x, y, x + rw, y + rh), w, h)
                if box is not None:
                    _apply_blur_inplace(out, box, method)
                    plates_blurred += 1

    if detections is not None:
        for kind, raw in derive_privacy_rois_from_detections(detections):
            box = _clamp_box(raw, w, h)
            if box is None:
                continue
            _apply_blur_inplace(out, box, method)
            if kind == "face_roi":
                faces_blurred += 1
            else:
                plates_blurred += 1

    if extra_regions is not None:
        for raw in extra_regions:
            box = _clamp_box(raw, w, h)
            if box is None:
                continue
            _apply_blur_inplace(out, box, method)
            explicit_blurred += 1

    # Always note when plate cascade is not calibrated for Indian HSRP fonts
    if blur_plates:
        warnings.append("INDIAN_PLATE_CASCADE_NOT_BENCHMARKED")

    return out, AnonymizationResult(
        applied=True,
        method=method,
        faces_blurred=faces_blurred,
        plates_blurred=plates_blurred,
        explicit_regions_blurred=explicit_blurred,
        cascade_status=cascade_status,
        warnings=warnings,
    )
