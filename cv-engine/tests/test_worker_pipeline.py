"""Tests for SSRF-safe stream validation and real OpenCV video inspection in worker.py."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from worker import inspect_video_source, run_worker, validate_stream_source


class TestWorkerPipeline(unittest.TestCase):
    def test_ssrf_blocks_metadata_and_loopback_and_unapproved_private_ip(self) -> None:
        self.assertFalse(validate_stream_source("http://169.254.169.254/latest/meta-data")["valid"])
        self.assertFalse(validate_stream_source("http://127.0.0.1:8080/stream")["valid"])
        self.assertFalse(validate_stream_source("http://localhost/video")["valid"])
        self.assertFalse(validate_stream_source("rtsp://192.168.1.10/cam1", allow_local=False)["valid"])
        self.assertTrue(validate_stream_source("rtsp://192.168.1.10/cam1", allow_local=True)["valid"])
        self.assertFalse(validate_stream_source("0", allow_local=False)["valid"])
        self.assertTrue(validate_stream_source("0", allow_local=True)["valid"])

    def test_real_opencv_video_file_inspection_and_honest_missing_weights(self) -> None:
        import cv2  # type: ignore
        import numpy as np  # type: ignore

        with tempfile.TemporaryDirectory() as tmp:
            vid_path = Path(tmp) / "test_crossing.mp4"
            writer = cv2.VideoWriter(
                str(vid_path),
                cv2.VideoWriter_fourcc(*"mp4v"),
                10.0,
                (640, 360),
            )
            for i in range(12):
                frame = np.full((360, 640, 3), 120, dtype=np.uint8)
                cv2.rectangle(frame, (40 + i * 20, 160), (100 + i * 20, 220), (0, 200, 255), -1)
                writer.write(frame)
            writer.release()

            info = inspect_video_source(str(vid_path), max_frames=10)
            self.assertTrue(info["ok"])
            self.assertEqual(info["source_type"], "RECORDED_VIDEO")
            self.assertEqual(info["frames_read"], 10)
            self.assertEqual(info["resolution"], {"width": 640, "height": 360})
            self.assertGreaterEqual(len(info["quality_samples"]), 1)

            res = run_worker(str(vid_path), weights="nonexistent.pt", max_frames=5)
            self.assertFalse(res["ok"])
            self.assertEqual(res["status"], "WEIGHTS_OR_ULTRALYTICS_MISSING")
            self.assertTrue(res["video_inspection"]["ok"])


if __name__ == "__main__":
    unittest.main()
