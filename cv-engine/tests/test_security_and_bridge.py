"""Negative-case, calibration validation, and Supabase bridge tests (stdlib only)."""

from __future__ import annotations

import os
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

    def test_ingest_bridge_rejects_insecure_non_local_http_url(self) -> None:
        client = SupabaseIngestClient(supabase_url="http://example.com", secret_key="dummy_test_key")
        result = client.send_risk_event({"event_type": "test"})
        self.assertFalse(result["sent"])
        self.assertEqual(result["status"], "INVALID_URL")

    def test_track_rejects_non_finite_and_future_observations(self) -> None:
        tr = ObjectTrack("ped_nan", "pedestrian", "vru_pedestrian", 0.45)
        tr.add_observation(TrackObservation(0.0, 0.0, 0.0, 0.9))
        tr.add_observation(TrackObservation(0.5, float("nan"), 0.0, 0.9))
        tr.add_observation(TrackObservation(1.0, 1.0, float("inf"), 0.9))
        self.assertEqual(len(tr.observations), 1)

        tr.add_observation(TrackObservation(0.5, 0.5, 0.0, 0.9))
        tr.add_observation(TrackObservation(1.0, 1.0, 0.0, 0.9))
        # now_s in the past relative to latest observation must return None
        self.assertIsNone(tr.estimate_state(now_s=0.2))

    def test_ttc_rejects_non_finite_kinematics(self) -> None:
        from cv_engine.trajectory import KinematicState
        from cv_engine.ttc_pet import compute_ttc_2d

        s_bad = KinematicState(
            track_id="a",
            canonical_class="two_wheeler",
            category="vru_two_wheeler",
            collision_radius_m=0.95,
            position=(float("nan"), 0.0),
            velocity=(5.0, 0.0),
            speed=5.0,
            heading_rad=0.0,
            confidence=0.9,
            calibration_status="CALIBRATED",
            units="meters",
            observation_count=3,
            last_timestamp_s=1.0,
            speed_variance=0.0,
        )
        s_ok = KinematicState(
            track_id="b",
            canonical_class="pedestrian",
            category="vru_pedestrian",
            collision_radius_m=0.45,
            position=(10.0, 0.0),
            velocity=(0.0, 1.0),
            speed=1.0,
            heading_rad=1.57,
            confidence=0.9,
            calibration_status="CALIBRATED",
            units="meters",
            observation_count=3,
            last_timestamp_s=1.0,
            speed_variance=0.0,
        )
        res = compute_ttc_2d(s_bad, s_ok)
        self.assertIsNone(res.ttc_s)
        self.assertIn("non-finite", res.reason.lower())

    def test_conflict_zone_caps_completed_events_and_prunes_stale(self) -> None:
        from cv_engine.conflict_zone import ConflictZone

        zone = ConflictZone("z1", ((0, 0), (10, 0), (10, 10), (0, 10)), max_completed_events=3)
        for i in range(6):
            tid = f"t{i}"
            zone.update(tid, (5, 5), float(i))
            zone.update(tid, (20, 5), float(i) + 0.5)
        self.assertEqual(len(zone.completed_events), 3)

        zone.update("stuck", (5, 5), 1.0)
        removed = zone.prune_stale_entries(now_s=200.0, max_occupancy_s=60.0)
        self.assertEqual(removed, 1)

    def test_pet_rejects_non_finite_timestamps(self) -> None:
        from cv_engine.ttc_pet import ConflictZoneEvent, compute_pet

        ev_nan = ConflictZoneEvent(track_id="a", entered_at_s=float("nan"), exited_at_s=float("nan"))
        ev_inf = ConflictZoneEvent(track_id="a", entered_at_s=1.0, exited_at_s=float("inf"))
        ev_ok = ConflictZoneEvent(track_id="b", entered_at_s=2.0, exited_at_s=3.0)

        res_nan = compute_pet(ev_nan, ev_ok)
        self.assertIsNone(res_nan.pet_s)
        self.assertIn("non-finite", res_nan.reason.lower())

        res_inf = compute_pet(ev_inf, ev_ok)
        self.assertIsNone(res_inf.pet_s)
        self.assertIn("non-finite", res_inf.reason.lower())

    def test_simulation_status_sanitizes_paths_and_demo_requires_key(self) -> None:
        try:
            from fastapi.testclient import TestClient
            import api as cv_api
        except ImportError:
            self.skipTest("fastapi/httpx not installed in stdlib-only test environment")

        old_key = os.environ.get("CV_API_KEY")
        os.environ["CV_API_KEY"] = "test-secret-sumo-key"
        try:
            client = TestClient(cv_api.app)
            st = client.get("/api/simulation/status")
            self.assertEqual(st.status_code, 200)
            body = st.json()
            self.assertIn(body["worker_mode"], ("ONLINE_SUMO_TRACI", "ONLINE_PYTHON_FALLBACK"))
            self.assertNotIn("sumo_binary", body["sumo"])
            if body["sumo"]["net_file"]:
                self.assertNotIn("/", body["sumo"]["net_file"])
                self.assertNotIn("\\", body["sumo"]["net_file"])

            # Unauthenticated /api/demo/run must be blocked when CV_API_KEY is set
            demo_unauth = client.post("/api/demo/run", json={"scenario_id": "demo_4_critical"})
            self.assertEqual(demo_unauth.status_code, 401)

            # Out-of-range seed & non-finite duration rejected on run-sumo
            bad_seed = client.post(
                "/api/simulation/run-sumo?seed=-1&duration_s=10",
                headers={"X-API-Key": "test-secret-sumo-key"},
            )
            self.assertEqual(bad_seed.status_code, 400)

            bad_dur = client.post(
                "/api/simulation/run-sumo?seed=42&duration_s=999",
                headers={"X-API-Key": "test-secret-sumo-key"},
            )
            self.assertEqual(bad_dur.status_code, 400)
        finally:
            if old_key is None:
                os.environ.pop("CV_API_KEY", None)
            else:
                os.environ["CV_API_KEY"] = old_key


if __name__ == "__main__":
    unittest.main()
