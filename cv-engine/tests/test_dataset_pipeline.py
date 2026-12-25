"""Tests for SURAKSHA-VRU dataset pipeline helpers (safe extraction, bbox conversion, leakage-free checks)."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "datasets"))

import build_dataset  # noqa: E402
import extract_archives  # noqa: E402


class TestDatasetPipeline(unittest.TestCase):
    def test_zipslip_path_traversal_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            with self.assertRaises(ValueError):
                extract_archives.is_safe_member_path(base, "../../etc/passwd")
            with self.assertRaises(ValueError):
                extract_archives.is_safe_member_path(base, "/absolute/evil.txt")
            with self.assertRaises(ValueError):
                extract_archives.is_safe_member_path(base, "sub/../../../outside.txt")
            safe = extract_archives.is_safe_member_path(base, "images/frame_001.jpg")
            self.assertTrue(safe.is_relative_to(base.resolve()))

    def test_bbox_clamp_to_yolo(self):
        res = build_dataset.clamp_xyxy_to_yolo(100, 50, 300, 250, 1000, 500)
        self.assertIsNotNone(res)
        cx, cy, nw, nh = res
        self.assertAlmostEqual(cx, 0.2, places=4)
        self.assertAlmostEqual(cy, 0.3, places=4)
        self.assertAlmostEqual(nw, 0.2, places=4)
        self.assertAlmostEqual(nh, 0.4, places=4)

        # Degenerate or tiny box rejected
        self.assertIsNone(build_dataset.clamp_xyxy_to_yolo(10, 10, 11, 11, 100, 100))
        self.assertIsNone(build_dataset.clamp_xyxy_to_yolo(50, 50, 20, 20, 100, 100))

    def test_class_mapping_loaded(self):
        classes, mappings = build_dataset.load_class_mapping()
        self.assertIn(0, classes)
        self.assertEqual(classes[0], "pedestrian")
        self.assertEqual(mappings["idd_detection_cppe5"]["autorickshaw"], 3)
        self.assertIsNone(mappings["idd_detection_cppe5"]["traffic sign"])
        self.assertEqual(mappings["indian_road_bdd100k"]["person"], 0)


if __name__ == "__main__":
    unittest.main()
