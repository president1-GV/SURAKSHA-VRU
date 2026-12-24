"""Road-scene camera calibration utilities.

Prevents falsely claiming real-world metres or km/h from raw uncalibrated pixels.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Optional, Sequence, Tuple

CalibrationStatus = Literal["CALIBRATED", "PARTIAL", "UNCALIBRATED_IMAGE_SPACE"]
Point2D = Tuple[float, float]


@dataclass(frozen=True)
class ProjectedPoint:
    """Result of projecting a 2D image point onto the road plane (or image space)."""

    x: float
    y: float
    units: Literal["meters", "pixels"]
    calibration_status: CalibrationStatus
    confidence: float


class RoadPlaneCalibrator:
    """Homography-based pixel-to-ground-plane projector.

    Requires at least 4 non-collinear image<->ground point correspondences for
    CALIBRATED status. Without a valid homography, returns pixel coordinates
    explicitly tagged ``UNCALIBRATED_IMAGE_SPACE`` so downstream TTC/risk logic
    never fabricates metric speeds or collision times.
    """

    def __init__(
        self,
        homography_3x3: Optional[Sequence[Sequence[float]]] = None,
        status: CalibrationStatus = "UNCALIBRATED_IMAGE_SPACE",
        confidence: float = 0.0,
        reprojection_error_m: Optional[float] = None,
    ) -> None:
        self._H = [list(row) for row in homography_3x3] if homography_3x3 else None
        self.status: CalibrationStatus = status if self._H is not None else "UNCALIBRATED_IMAGE_SPACE"
        self.confidence: float = max(0.0, min(1.0, confidence)) if self._H is not None else 0.0
        self.reprojection_error_m = reprojection_error_m

    @classmethod
    def from_correspondences(
        cls,
        image_points: Sequence[Point2D],
        ground_points_m: Sequence[Point2D],
    ) -> "RoadPlaneCalibrator":
        """Compute a homography using OpenCV if installed; fails transparently otherwise."""
        if len(image_points) < 4 or len(image_points) != len(ground_points_m):
            raise ValueError("At least 4 matched image/ground point pairs are required.")
        try:
            import cv2  # type: ignore
            import numpy as np  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "OpenCV and NumPy are required to solve homography from correspondences."
            ) from exc

        src = np.array(image_points, dtype=np.float64)
        dst = np.array(ground_points_m, dtype=np.float64)
        H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 0.25)
        if H is None:
            return cls()

        projected = cv2.perspectiveTransform(src.reshape(-1, 1, 2), H).reshape(-1, 2)
        errors = np.linalg.norm(projected - dst, axis=1)
        mean_err = float(np.mean(errors))
        inliers = int(np.sum(mask)) if mask is not None else len(image_points)
        if inliers >= 4 and mean_err <= 0.5:
            status: CalibrationStatus = "CALIBRATED"
            conf = max(0.5, min(1.0, 1.0 - mean_err))
        else:
            status = "PARTIAL"
            conf = max(0.2, min(0.7, 1.0 - mean_err / 2.0))

        return cls(
            homography_3x3=H.tolist(),
            status=status,
            confidence=conf,
            reprojection_error_m=round(mean_err, 4),
        )

    def project(self, point_px: Point2D) -> ProjectedPoint:
        """Project an image point (e.g. bottom-center of bounding box) to ground plane."""
        px, py = float(point_px[0]), float(point_px[1])
        if self._H is None:
            return ProjectedPoint(
                x=px,
                y=py,
                units="pixels",
                calibration_status="UNCALIBRATED_IMAGE_SPACE",
                confidence=0.0,
            )

        H = self._H
        denom = H[2][0] * px + H[2][1] * py + H[2][2]
        if abs(denom) < 1e-9:
            return ProjectedPoint(
                x=px,
                y=py,
                units="pixels",
                calibration_status="UNCALIBRATED_IMAGE_SPACE",
                confidence=0.0,
            )

        gx = (H[0][0] * px + H[0][1] * py + H[0][2]) / denom
        gy = (H[1][0] * px + H[1][1] * py + H[1][2]) / denom
        return ProjectedPoint(
            x=gx,
            y=gy,
            units="meters",
            calibration_status=self.status,
            confidence=self.confidence,
        )
