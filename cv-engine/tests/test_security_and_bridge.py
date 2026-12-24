"""Negative-case, calibration validation, and Supabase bridge tests (stdlib only)."""

from __future__ import annotations

import unittest

from cv_engine import (
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    RoadPlaneCalibrator,
    TrackObservation,
    check_runtime_capabilities,
)
from cv_engine.supabase_bridge import SupabaseIngestClient


class TestSecurityAndEdgeCases(unittest.TestCase):
    def test_ingest_bridge_does_not_fake_delivery_when_unconfigured(self) -> None:
        client = SupabaseIngestClient(supabase_url="", secret_key="")
        self.assertFalse(client.is_configured)
        result = client.send_risk_event({"event_type": "test"})
        self.assertFalse(result["sent"])
        self.assertEqual(result["status"], "NOT_CONFIGURED")

    def test_calibration_rejects_fewer_than_four_points(self) -> None:
        with self.assertRaises(ValueError):
            RoadPlaneCalibrator.from_correspondences(
                [(0, 0), (1, 0), (1, 1)],
                [(0, 0), (1, 0), (1, 1)],
            )

    def test_calibration_rejects_mismatched_point_counts(self) -> None:
        with self.assertRaises(ValueError):
            RoadPlaneCalibrator.from_correspondences(
                [(0, 0), (1, 0), (1, 1), (0, 1)],
                [(0, 0), (1, 0), (1, 1)],
            )

    def test_track_ignores_out_of_order_timestamps_and_short_history(self) -> None:
        tr = ObjectTrack("ped_x", "pedestrian", "vru_pedestrian", 0.45)
        tr.add_observation(TrackObservation(1.0, 0.0, 0.0, 0.9))
        tr.add_observation(TrackObservation(0.5, 1.0, 0.0, 0.9))  # out of order -> ignored
        tr.add_observation(TrackObservation(1.0, 2.0, 0.0, 0.9))  # duplicate ts -> ignored
        self.assertEqual(len(tr.observations), 1)
        self.assertIsNone(tr.estimate_state(now_s=1.0, min_observations=3))

    def test_non_vru_vehicle_pair_excluded_by_default_policy(self) -> None:
        cfg = PipelineConfig()
        engine = RiskEngine(cfg)
        car_a = ObjectTrack("c1", "car", "vehicle", 1.9)
        car_b = ObjectTrack("c2", "car", "vehicle", 1.9)
        for t, x in [(0.0, 0.0), (0.5, 5.0), (1.0, 10.0)]:
            car_a.add_observation(TrackObservation(t, x, 0.0, 0.9))
            car_b.add_observation(TrackObservation(t, 20.0 - x, 0.0, 0.9))
        self.assertIsNone(engine.assess_pair(car_a.estimate_state(1.0), car_b.estimate_state(1.0), 1.0))  # type: ignore[arg-type]

    def test_runtime_capabilities_reports_truthful_missing_weights(self) -> None:
        caps = check_runtime_capabilities(weights_path="nonexistent_model.pt")
        self.assertFalse(caps["weights_present"])
        self.assertFalse(caps["video_inference_ready"])
        self.assertTrue(caps["geometry_risk_engine_ready"])


if __name__ == "__main__":
    unittest.main()
