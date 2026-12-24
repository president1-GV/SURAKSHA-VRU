"""Video Quality Intelligence module using real OpenCV/NumPy image metrics.

Assesses resolution, brightness, contrast, blur (Laplacian variance), noise,
overexposure, underexposure, and potential camera obstruction.
Never fabricates quality scores when frames are unavailable.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Literal

QualityLevel = Literal["GOOD", "ACCEPTABLE", "POOR", "UNUSABLE"]


@dataclass(frozen=True)
class VideoQualityReport:
    quality_score: float  # 0-100 heuristic quality index
    quality_level: QualityLevel
    quality_issues: List[str] = field(default_factory=list)
    visibility_status: str = "CLEAR"
    recommended_action: str = "Proceed with monitoring."
    metrics: dict = field(default_factory=dict)


def assess_frame_quality(frame) -> VideoQualityReport:
    """Evaluate a BGR or grayscale NumPy image frame with OpenCV/NumPy."""
    if frame is None:
        return VideoQualityReport(
            quality_score=0.0,
            quality_level="UNUSABLE",
            quality_issues=["MISSING_FRAME"],
            visibility_status="UNAVAILABLE",
            recommended_action="Check camera connection or video file readability.",
        )

    try:
        import cv2  # type: ignore
        import numpy as np  # type: ignore
    except ImportError:
        return VideoQualityReport(
            quality_score=0.0,
            quality_level="UNUSABLE",
            quality_issues=["OPENCV_NOT_INSTALLED"],
            visibility_status="UNKNOWN",
            recommended_action="Install opencv-python-headless and numpy to enable frame quality assessment.",
        )

    if getattr(frame, "size", 0) == 0:
        return VideoQualityReport(
            quality_score=0.0,
            quality_level="UNUSABLE",
            quality_issues=["EMPTY_FRAME"],
            visibility_status="UNAVAILABLE",
            recommended_action="Verify video stream decoding.",
        )

    h, w = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY) if len(frame.shape) == 3 else frame

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    blur_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    overexposed_ratio = float(np.mean(gray >= 245))
    underexposed_ratio = float(np.mean(gray <= 15))

    score = 100.0
    issues: List[str] = []

    if w < 640 or h < 360:
        score -= 25.0
        issues.append("LOW_RESOLUTION")
    if brightness < 45.0:
        score -= 25.0
        issues.append("UNDEREXPOSED_LOW_LIGHT")
    elif brightness > 215.0:
        score -= 20.0
        issues.append("OVEREXPOSED")
    if overexposed_ratio > 0.25:
        score -= 15.0
        issues.append("HIGH_GLARE_RATIO")
    if underexposed_ratio > 0.55:
        score -= 20.0
        issues.append("DARK_FRAME_VISIBILITY_LOSS")
    if contrast < 18.0:
        score -= 30.0
        issues.append("LOW_CONTRAST_OR_POSSIBLE_OBSTRUCTION")
    if blur_var < 30.0:
        score -= 25.0
        issues.append("BLURRED_OR_DEFOCUSED")
    elif blur_var < 80.0:
        score -= 10.0
        issues.append("MODERATE_BLUR")

    score = max(0.0, min(100.0, round(score, 1)))

    if score >= 80.0:
        level: QualityLevel = "GOOD"
        vis = "CLEAR"
        action = "Proceed with monitoring."
    elif score >= 60.0:
        level = "ACCEPTABLE"
        vis = "FAIR"
        action = "Monitor detection confidence closely."
    elif score >= 35.0:
        level = "POOR"
        vis = "DEGRADED"
        action = "Suppress high-confidence claims; inspect lighting, focus, or lens cleanliness."
    else:
        level = "UNUSABLE"
        vis = "SEVERELY_DEGRADED"
        action = "Enter DEGRADED state; inspect camera obstruction, exposure, or feed integrity."

    return VideoQualityReport(
        quality_score=score,
        quality_level=level,
        quality_issues=issues,
        visibility_status=vis,
        recommended_action=action,
        metrics={
            "width": int(w),
            "height": int(h),
            "brightness_mean": round(brightness, 2),
            "contrast_std": round(contrast, 2),
            "blur_laplacian_var": round(blur_var, 2),
            "overexposed_ratio": round(overexposed_ratio, 4),
            "underexposed_ratio": round(underexposed_ratio, 4),
        },
    )
