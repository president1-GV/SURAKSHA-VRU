"""Tests for SSRF-safe stream validation and real OpenCV video inspection in worker.py."""

from __future__ import annotations

import socket
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from worker import inspect_video_source, redact_stream_url, run_worker, validate_stream_source


class TestWorkerPipeline(unittest.TestCase):
    def test_ssrf_blocks_metadata_and_loopback_and_unapproved_private_ip(self) -> None:
        self.assertFalse(validate_stream_source("http://169.254.169.254/latest/meta-data")["valid"])
        self.assertFalse(validate_stream_source("http://127.0.0.1:8080/stream")["valid"])
        self.assertFalse(validate_stream_source("http://localhost/video")["valid"])
        self.assertFalse(validate_stream_source("rtsp://192.168.1.10/cam1", allow_local=False)["valid"])
        self.assertTrue(validate_stream_source("rtsp://192.168.1.10/cam1", allow_local=True)["valid"])
        self.assertFalse(validate_stream_source("0", allow_local=False)["valid"])
        self.assertTrue(validate_stream_source("0", allow_local=True)["valid"])

    def test_dns_ssrf_blocks_domain_resolving_to_metadata_loopback_or_private_ip(self) -> None:
        def fake_getaddrinfo_meta(*_args, **_kwargs):
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("169.254.169.254", 80))]

        def fake_getaddrinfo_loopback_v6(*_args, **_kwargs):
            return [(socket.AF_INET6, socket.SOCK_STREAM, 6, "", ("::1", 554, 0, 0))]

        def fake_getaddrinfo_private(*_args, **_kwargs):
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.15", 554))]

        def fake_getaddrinfo_public(*_args, **_kwargs):
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 554))]

        with mock.patch("worker.socket.getaddrinfo", side_effect=fake_getaddrinfo_meta):
            res = validate_stream_source("http://evil-rebind.example.com/feed")
            self.assertFalse(res["valid"])
            self.assertIn("restricted", res["reason"].lower())

        with mock.patch("worker.socket.getaddrinfo", side_effect=fake_getaddrinfo_loopback_v6):
            res = validate_stream_source("rtsp://v6-loop.example.com/cam")
            self.assertFalse(res["valid"])

        with mock.patch("worker.socket.getaddrinfo", side_effect=fake_getaddrinfo_private):
            self.assertFalse(validate_stream_source("rtsp://lan-cam.example.com/cam", allow_local=False)["valid"])
            self.assertTrue(validate_stream_source("rtsp://lan-cam.example.com/cam", allow_local=True)["valid"])

        with mock.patch("worker.socket.getaddrinfo", side_effect=OSError("DNS fail")):
            self.assertFalse(validate_stream_source("rtsp://unresolvable.invalid/cam")["valid"])

        with mock.patch("worker.socket.getaddrinfo", side_effect=fake_getaddrinfo_public):
            ok = validate_stream_source("rtsp://admin:SuperSecret@cam.example.com/live")
            self.assertTrue(ok["valid"])
            self.assertNotIn("SuperSecret", ok["redacted_source"])
            self.assertEqual(ok["redacted_source"], "rtsp://***@cam.example.com/live")

    def test_redact_stream_url_strips_credentials(self) -> None:
        self.assertEqual(
            redact_stream_url("rtsp://operator:Pa55word!@203.0.113.10:554/ch1"),
            "rtsp://***@203.0.113.10:554/ch1",
        )
        self.assertEqual(redact_stream_url("https://public.example.com/video.mp4"), "https://public.example.com/video.mp4")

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
