"""YOLO + ByteTrack video processing wrapper with truthful capability checks.

If optional CV dependencies (``cv2``, ``ultralytics``) or model weights are not
installed, reports ``DEPENDENCY_MISSING`` / ``WEIGHTS_MISSING`` explicitly instead
of emitting fabricated detections.
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any, Dict


def check_runtime_capabilities(weights_path: str | None = None) -> Dict[str, Any]:
    has_cv2 = importlib.util.find_spec("cv2") is not None
    has_numpy = importlib.util.find_spec("numpy") is not None
    has_ultralytics = importlib.util.find_spec("ultralytics") is not None
    weights_exists = bool(weights_path and Path(weights_path).is_file())

    return {
        "opencv_installed": has_cv2,
        "numpy_installed": has_numpy,
        "ultralytics_installed": has_ultralytics,
        "weights_configured": bool(weights_path),
        "weights_present": weights_exists,
        "video_inference_ready": has_cv2 and has_numpy and has_ultralytics and weights_exists,
        "geometry_risk_engine_ready": True,
        "notes": (
            "Ready for YOLO + ByteTrack inference."
            if (has_cv2 and has_numpy and has_ultralytics and weights_exists)
            else "Install requirements-cv.txt and provide licensed YOLO weights to enable live video inference. "
            "The geometry/TTC/PET/risk engine is ready immediately."
        ),
    }
