"""Unit tests for leakage-free scene-grouped dataset preparation & duplicate checks."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from datasets.prepare_dataset import build_manifest


class TestDatasetPrep(unittest.TestCase):
    def test_duplicate_empty_and_zero_leakage_scene_split(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            imgs = Path(tmp) / "images"
            lbls = Path(tmp) / "labels"
            imgs.mkdir()
            lbls.mkdir()

            # 3 distinct scenes + 1 duplicate + 1 empty file
            (imgs / "sceneA__001.jpg").write_bytes(b"frame_a1")
            (imgs / "sceneA__002.jpg").write_bytes(b"frame_a2")
            (imgs / "sceneB__001.jpg").write_bytes(b"frame_b1")
            (imgs / "sceneC__001.jpg").write_bytes(b"frame_c1")
            (imgs / "sceneD__001.jpg").write_bytes(b"frame_d1")
            (imgs / "sceneA__dup.jpg").write_bytes(b"frame_a1")  # exact duplicate
            (imgs / "sceneA__empty.jpg").write_bytes(b"")  # empty file

            (lbls / "sceneA__001.txt").write_text("0 0.5 0.5 0.1 0.1", encoding="utf-8")

            m = build_manifest(imgs, lbls, val_ratio=0.25, test_ratio=0.25)
            self.assertEqual(m["total_unique_images"], 5)
            self.assertEqual(len(m["duplicate_pairs"]), 1)
            self.assertEqual(m["empty_files"], ["sceneA__empty.jpg"])
            self.assertTrue(m["leakage_check_passed"])
            # All frames of sceneA must stay in the exact same split
            scene_a_splits = [
                k for k, vals in m["splits"].items() if any(v.startswith("sceneA__") for v in vals)
            ]
            self.assertEqual(len(scene_a_splits), 1)
            self.assertIn("sceneB__001.jpg", m["missing_labels"])


if __name__ == "__main__":
    unittest.main()
