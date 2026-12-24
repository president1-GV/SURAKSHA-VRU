"""Unit tests for video quality intelligence, RoadSafetyOrchestrator, and 10 DEMO scenarios."""

from __future__ import annotations

import unittest

from cv_engine.demo_scenarios import SCENARIO_CATALOG, run_demo_scenario
from cv_engine.orchestrator import map_score_to_level
from cv_engine.video_quality import assess_frame_quality


class TestOrchestratorAndQuality(unittest.TestCase):
    def test_missing_frame_is_unusable(self) -> None:
        report = assess_frame_quality(None)
        self.assertEqual(report.quality_level, "UNUSABLE")
        self.assertIn("MISSING_FRAME", report.quality_issues)

    def test_real_opencv_dark_frame_flagged_degraded(self) -> None:
        import numpy as np  # type: ignore

        dark = np.zeros((480, 640, 3), dtype=np.uint8)
        report = assess_frame_quality(dark)
        self.assertIn(report.quality_level, ("POOR", "UNUSABLE"))
        self.assertIn("UNDEREXPOSED_LOW_LIGHT", report.quality_issues)

    def test_risk_level_mapping(self) -> None:
        self.assertEqual(map_score_to_level(10.0), "LOW")
        self.assertEqual(map_score_to_level(35.0), "CAUTION")
        self.assertEqual(map_score_to_level(60.0), "HIGH")
        self.assertEqual(map_score_to_level(85.0), "CRITICAL")
        self.assertEqual(map_score_to_level(90.0, system_state="DEGRADED"), "INSUFFICIENT_DATA")
        self.assertEqual(map_score_to_level(None), "INSUFFICIENT_DATA")

    def test_all_10_demo_scenarios_run_and_return_expected_band(self) -> None:
        self.assertEqual(len(SCENARIO_CATALOG), 10)
        for item in SCENARIO_CATALOG:
            out = run_demo_scenario(item["id"])
            self.assertEqual(out["processing_mode"], "DEMO")
            self.assertIn("validateInput", out["stages_completed"])
            self.assertIn("generateExplanations", out["stages_completed"])
            if item["id"] in ("demo_1_normal", "demo_9_suppress"):
                self.assertEqual(out["highest_risk_level"], "LOW")
            elif item["id"] == "demo_4_critical":
                self.assertEqual(out["highest_risk_level"], "CRITICAL")
            elif item["id"] in ("demo_6_night", "demo_7_occlusion", "demo_10_uncalibrated"):
                self.assertEqual(out["highest_risk_level"], "INSUFFICIENT_DATA")
            # Confirm 0.5, 1.0, 2.0, 3.0s trajectory horizons exist
            for tr in out["evaluated_tracks"]:
                horizons = [p["horizon_s"] for p in tr["predicted_trajectory"]]
                self.assertEqual(horizons, [0.5, 1.0, 2.0, 3.0])


if __name__ == "__main__":
    unittest.main()
