"""FastAPI integration tests for SURAKSHA-VRU CV Engine (including REAL image inference)."""

from __future__ import annotations

import os
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import api  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


class TestCvApiIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(api.app)

    def test_health_and_status(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

        s = self.client.get("/status")
        self.assertEqual(s.status_code, 200)
        self.assertIn("opencv_installed", s.json())
        self.assertTrue(s.json()["geometry_risk_engine_ready"])

    def test_demo_scenarios_and_run(self):
        lst = self.client.get("/api/demo/scenarios")
        self.assertEqual(lst.status_code, 200)
        self.assertEqual(len(lst.json()["scenarios"]), 10)

        run = self.client.post("/api/demo/run", json={"scenario_id": "demo_4_critical"})
        self.assertEqual(run.status_code, 200)
        self.assertEqual(run.json()["highest_risk_level"], "CRITICAL")

    def test_infer_image_rejects_bad_content_type_and_empty_body(self):
        r_bad_ct = self.client.post("/api/infer-image", content=b"hello", headers={"Content-Type": "text/plain"})
        self.assertEqual(r_bad_ct.status_code, 415)

        r_empty = self.client.post("/api/infer-image", content=b"", headers={"Content-Type": "image/jpeg"})
        self.assertEqual(r_empty.status_code, 413)

    def test_infer_image_enforces_api_key_when_set(self):
        with patch.dict(os.environ, {"CV_API_KEY": "secret-test-key"}):
            r_unauth = self.client.post("/api/infer-image", content=b"x", headers={"Content-Type": "image/jpeg"})
            self.assertEqual(r_unauth.status_code, 401)

    def test_infer_image_runs_real_trained_model_when_present(self):
        sample_img = next(iter(sorted((ROOT / "datasets" / "testing" / "images").glob("*.jpg"))), None)
        weights = ROOT / "models" / "trained" / "suraksha_vru_yolov8n.pt"
        if sample_img is None or not weights.is_file():
            self.skipTest("Local test image or trained checkpoint not present")
        raw = sample_img.read_bytes()
        r = self.client.post("/api/infer-image?conf=0.25", content=raw, headers={"Content-Type": "image/jpeg"})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertIn(body["model_version"], ("suraksha_vru_yolov8n_50ep_gpu.pt", "suraksha_vru_yolov8n.pt"))
        self.assertGreater(body["width"], 0)
        self.assertGreater(body["height"], 0)
        self.assertIsInstance(body["detections"], list)
        self.assertGreaterEqual(body["latency_ms"], 0.0)


if __name__ == "__main__":
    unittest.main()
