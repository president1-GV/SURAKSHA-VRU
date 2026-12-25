"""Unit tests for automated local face & number-plate privacy blurring."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cv_engine.privacy import anonymize_frame, derive_privacy_rois_from_detections


class TestPrivacyBlur(unittest.TestCase):
    def test_missing_frame_returns_honest_warning(self):
        out, res = anonymize_frame(None)
        self.assertIsNone(out)
        self.assertFalse(res.applied)
        self.assertIn("MISSING_FRAME", res.warnings)

    def test_gaussian_blur_modifies_explicit_region_without_mutating_input(self):
        import numpy as np

        frame = np.zeros((200, 300, 3), dtype=np.uint8)
        # Sharp black-and-white checkerboard inside ROI so blur measurably lowers variance
        for y in range(40, 120):
            for x in range(80, 180):
                frame[y, x] = 255 if ((x // 4 + y // 4) % 2 == 0) else 0
        original = frame.copy()

        out, res = anonymize_frame(
            frame,
            method="gaussian",
            blur_faces=False,
            blur_plates=False,
            extra_regions=[(80, 40, 180, 120)],
            copy_frame=True,
        )
        self.assertTrue(res.applied)
        self.assertEqual(res.explicit_regions_blurred, 1)
        self.assertTrue(np.array_equal(frame, original), "Input frame must remain unchanged when copy_frame=True")
        self.assertLess(float(np.std(out[40:120, 80:180])), float(np.std(original[40:120, 80:180])) * 0.65)
        self.assertEqual(int(out[10, 10, 0]), 0, "Pixels outside ROI must stay untouched")

    def test_pixelate_blur_reduces_high_frequency_detail(self):
        import numpy as np

        frame = np.zeros((160, 240, 3), dtype=np.uint8)
        rng = np.random.default_rng(7)
        frame[30:90, 60:160] = rng.integers(0, 256, size=(60, 100, 3), dtype=np.uint8)

        out, res = anonymize_frame(
            frame,
            method="pixelate",
            blur_faces=False,
            blur_plates=False,
            extra_regions=[(60, 30, 160, 90)],
        )
        self.assertTrue(res.applied)
        self.assertEqual(res.method, "pixelate")
        self.assertEqual(res.explicit_regions_blurred, 1)
        self.assertFalse(np.array_equal(out[30:90, 60:160], frame[30:90, 60:160]))

    def test_derive_rois_for_indian_classes(self):
        rois = derive_privacy_rois_from_detections([
            ("pedestrian", (10, 20, 60, 170)),
            ("auto_rickshaw", (100, 100, 260, 250)),
            ("motorcycle", (300, 120, 380, 220)),
        ])
        kinds = [k for k, _ in rois]
        self.assertEqual(kinds, ["face_roi", "plate_roi", "plate_roi"])
        # Pedestrian ROI covers top ~32% head area
        self.assertLessEqual(rois[0][1][3], 80)
        # Vehicle ROI covers lower bumper band
        self.assertGreaterEqual(rois[1][1][1], 190)

    def test_detections_blur_and_honest_plate_warning(self):
        import numpy as np

        frame = np.full((240, 320, 3), 120, dtype=np.uint8)
        frame[20:160, 40:90] = 240
        out, res = anonymize_frame(
            frame,
            blur_faces=True,
            blur_plates=True,
            detections=[("pedestrian", (40, 20, 90, 160)), ("car", (150, 100, 280, 210))],
        )
        self.assertTrue(res.applied)
        self.assertGreaterEqual(res.faces_blurred, 1)
        self.assertGreaterEqual(res.plates_blurred, 1)
        self.assertIn("INDIAN_PLATE_CASCADE_NOT_BENCHMARKED", res.warnings)
        self.assertIsNotNone(out)

    def test_invalid_method_and_empty_box_handled(self):
        import numpy as np

        frame = np.zeros((100, 100, 3), dtype=np.uint8)
        with self.assertRaises(ValueError):
            anonymize_frame(frame, method="unsupported")  # type: ignore[arg-type]

        _, res = anonymize_frame(
            frame,
            blur_faces=False,
            blur_plates=False,
            extra_regions=[(50, 50, 10, 10), (0, 0, 0, 0)],
        )
        self.assertEqual(res.explicit_regions_blurred, 0)


if __name__ == "__main__":
    unittest.main()
