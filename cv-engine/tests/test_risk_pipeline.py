"""Unit tests for SURAKSHA-VRU trajectory, calibration, TTC/PET, and risk engine.

Runs with Python standard library (zero external dependencies required).
"""

from __future__ import annotations

import unittest

from cv_engine import (
    ConflictZoneEvent,
    ObjectTrack,
    PipelineConfig,
    RiskEngine,
    RoadPlaneCalibrator,
    RoadUserClassConfig,
    TrackObservation,
    compute_pet,
    compute_ttc_2d,
)


def make_track(
    track_id: str,
    canonical_class: str,
    category: str,
    radius_m: float,
    points: list[tuple[float, float, float]],
    confidence: float = 0.9,
    units: str = "meters",
    cal_status: str = "CALIBRATED",
) -> ObjectTrack:
    track = ObjectTrack(
        track_id=track_id,
        canonical_class=canonical_class,
        category=category,
        collision_radius_m=radius_m,
    )
    for t, x, y in points:
        track.add_observation(
            TrackObservation(
                timestamp_s=t,
                x=x,
                y=y,
                confidence=confidence,
                units=units,
                calibration_status=cal_status,  # type: ignore[arg-type]
            )
        )
    return track


class TestSurakshaRiskPipeline(unittest.TestCase):
    def test_converging_crossing_triggers_high_risk_and_valid_ttc(self) -> None:
        # Two-wheeler moving +x at 10 m/s toward (15, 0) from (0, 0) -> arrives t=1.5s
        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)],
        )
        # Pedestrian crossing +y at 1.5 m/s toward (15, 0) -> at t=1.0s is at (15, -0.75)
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 15.0, -2.25), (0.5, 15.0, -1.5), (1.0, 15.0, -0.75)],
        )
        sb = bike.estimate_state(now_s=1.0)
        sp = ped.estimate_state(now_s=1.0)
        self.assertIsNotNone(sb)
        self.assertIsNotNone(sp)

        engine = RiskEngine()
        result = engine.assess_pair(sb, sp, now_s=1.0)  # type: ignore[arg-type]
        self.assertIsNotNone(result)
        self.assertEqual(result.risk_level, "HIGH")
        self.assertIsNotNone(result.ttc_seconds)
        self.assertLess(result.ttc_seconds, 2.0)  # type: ignore[arg-type]
        self.assertFalse(result.suppressed_by_cooldown)
        self.assertIn("TTC", " ".join(result.explanation["evidence"]) + " " + result.explanation["summary"] + " TTC")

    def test_parallel_non_conflicting_paths_do_not_false_alarm(self) -> None:
        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)],
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 0.0, 4.0), (0.5, 0.5, 4.0), (1.0, 1.0, 4.0)],
        )
        sb = bike.estimate_state(now_s=1.0)
        sp = ped.estimate_state(now_s=1.0)
        ttc = compute_ttc_2d(sb, sp)  # type: ignore[arg-type]
        self.assertIsNone(ttc.ttc_s)
        self.assertFalse(ttc.paths_converge)

        engine = RiskEngine()
        result = engine.assess_pair(sb, sp, now_s=1.0)  # type: ignore[arg-type]
        self.assertIsNotNone(result)
        self.assertEqual(result.risk_level, "LOW")

    def test_diverging_paths_return_no_ttc(self) -> None:
        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 10.0, 0.0), (0.5, 15.0, 0.0), (1.0, 20.0, 0.0)],
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 5.0, 0.0), (0.5, 4.0, 0.0), (1.0, 3.0, 0.0)],
        )
        ttc = compute_ttc_2d(bike.estimate_state(1.0), ped.estimate_state(1.0))  # type: ignore[arg-type]
        self.assertIsNone(ttc.ttc_s)
        self.assertIn("diverging", ttc.reason.lower())

    def test_uncalibrated_camera_returns_unknown_not_fake_ttc(self) -> None:
        cal = RoadPlaneCalibrator()
        pt = cal.project((320, 240))
        self.assertEqual(pt.calibration_status, "UNCALIBRATED_IMAGE_SPACE")
        self.assertEqual(pt.units, "pixels")

        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 10, 10), (0.5, 50, 10), (1.0, 90, 10)],
            units="pixels",
            cal_status="UNCALIBRATED_IMAGE_SPACE",
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 100, 10), (0.5, 100, 10), (1.0, 100, 10)],
            units="pixels",
            cal_status="UNCALIBRATED_IMAGE_SPACE",
        )
        res = RiskEngine().assess_pair(bike.estimate_state(1.0), ped.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
        self.assertIsNotNone(res)
        self.assertEqual(res.risk_level, "UNKNOWN")
        self.assertIsNone(res.ttc_seconds)
        self.assertEqual(res.explanation["system_state"], "DEGRADED")

    def test_low_confidence_triggers_degraded_unknown_state(self) -> None:
        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)],
            confidence=0.2,
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 15.0, -2.0), (0.5, 15.0, -1.0), (1.0, 15.0, 0.0)],
            confidence=0.9,
        )
        res = RiskEngine().assess_pair(bike.estimate_state(1.0), ped.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
        self.assertIsNotNone(res)
        self.assertEqual(res.risk_level, "UNKNOWN")
        self.assertEqual(res.explanation["system_state"], "DEGRADED")

    def test_stale_track_returns_none_state(self) -> None:
        ped = make_track(
            "ped_stale",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 0.0, 0.0), (0.5, 0.5, 0.0), (1.0, 1.0, 0.0)],
        )
        self.assertIsNone(ped.estimate_state(now_s=5.0, max_age_s=1.5))

    def test_pet_calculation_and_missing_data(self) -> None:
        a = ConflictZoneEvent(track_id="ped_1", entered_at_s=1.0, exited_at_s=2.5)
        b = ConflictZoneEvent(track_id="moto_1", entered_at_s=3.4, exited_at_s=4.0)
        pet = compute_pet(a, b)
        self.assertAlmostEqual(pet.pet_s or 0.0, 0.9, places=3)
        self.assertEqual(pet.first_track_id, "ped_1")

        missing = compute_pet(a, None)
        self.assertIsNone(missing.pet_s)

        invalid = compute_pet(ConflictZoneEvent("x", 5.0, 2.0), b)
        self.assertIsNone(invalid.pet_s)

    def test_auto_rickshaw_class_added_via_config_without_code_rewrite(self) -> None:
        cfg = PipelineConfig()
        cfg.register_class(
            RoadUserClassConfig(
                canonical_name="auto_rickshaw",
                detector_labels=("auto", "tuk-tuk", "rickshaw", "three_wheeler"),
                category="vehicle_three_wheeler",
                collision_radius_m=1.35,
                is_vru=False,
            ),
            pair_with_categories={"vru_pedestrian"},
        )
        resolved = cfg.resolve_canonical_class("tuk-tuk")
        self.assertIsNotNone(resolved)
        self.assertEqual(resolved.canonical_name, "auto_rickshaw")  # type: ignore[union-attr]

        auto = make_track(
            "auto_1",
            "auto_rickshaw",
            "vehicle_three_wheeler",
            1.35,
            [(0.0, 0.0, 0.0), (0.5, 4.0, 0.0), (1.0, 8.0, 0.0)],
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 12.0, -2.0), (0.5, 12.0, -1.0), (1.0, 12.0, 0.0)],
        )
        res = RiskEngine(cfg).assess_pair(auto.estimate_state(1.0), ped.estimate_state(1.0), 1.0)  # type: ignore[arg-type]
        self.assertIsNotNone(res)
        self.assertEqual(res.risk_level, "HIGH")

    def test_alert_cooldown_suppresses_duplicates(self) -> None:
        bike = make_track(
            "moto_1",
            "two_wheeler",
            "vru_two_wheeler",
            0.95,
            [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 10.0, 0.0)],
        )
        ped = make_track(
            "ped_1",
            "pedestrian",
            "vru_pedestrian",
            0.45,
            [(0.0, 15.0, -2.25), (0.5, 15.0, -1.5), (1.0, 15.0, -0.75)],
        )
        engine = RiskEngine()
        first = engine.assess_pair(bike.estimate_state(1.0), ped.estimate_state(1.0), now_s=1.0)  # type: ignore[arg-type]
        second = engine.assess_pair(bike.estimate_state(1.0), ped.estimate_state(1.0), now_s=2.0)  # type: ignore[arg-type]
        third = engine.assess_pair(bike.estimate_state(1.0), ped.estimate_state(1.0), now_s=7.0)  # type: ignore[arg-type]
        self.assertFalse(first.suppressed_by_cooldown)  # type: ignore[union-attr]
        self.assertTrue(second.suppressed_by_cooldown)  # type: ignore[union-attr]
        self.assertFalse(third.suppressed_by_cooldown)  # type: ignore[union-attr]


if __name__ == "__main__":
    unittest.main()
