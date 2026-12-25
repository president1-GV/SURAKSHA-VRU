"""Unit tests for ground-truth conflict-event evaluation and explanation audits."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from evaluation import (  # noqa: E402
    GroundTruthConflict,
    PredictedConflict,
    evaluate_conflicts,
    verify_explanation_consistency,
)


class TestConflictEvaluator(unittest.TestCase):
    def test_empty_ground_truth_returns_not_evaluable(self) -> None:
        m = evaluate_conflicts([], [], exposure_duration_s=60.0)
        self.assertEqual(m.status, "NOT_EVALUABLE")
        self.assertIn("Ground-truth annotations required", m.message)
        self.assertIsNone(m.precision)
        self.assertIsNone(m.recall)
        self.assertIsNone(m.f1)

    def test_one_to_one_matching_prevents_double_counting_and_measures_fp_fn(self) -> None:
        gt = [
            GroundTruthConflict("gt1", "S04", start_time_s=2.0, end_time_s=4.5, x_m=28.0, y_m=0.0),
            GroundTruthConflict("gt2", "S05", start_time_s=2.5, end_time_s=4.5, x_m=28.0, y_m=0.0),
        ]
        preds = [
            # Duplicate burst alerts for S04 (second should be deduplicated by cooldown)
            PredictedConflict("p1", "S04", detected_time_s=2.2, risk_state="HIGH_RISK", x_m=27.5, y_m=0.2),
            PredictedConflict("p2", "S04", detected_time_s=2.8, risk_state="HIGH_RISK", x_m=27.8, y_m=0.1),
            # False positive on safe scenario S14
            PredictedConflict("p3", "S14", detected_time_s=3.0, risk_state="HIGH_RISK", x_m=20.0, y_m=4.0),
            # Note: gt2 on S05 is intentionally missed -> FN=1
        ]
        m = evaluate_conflicts(gt, preds, exposure_duration_s=360.0, time_tolerance_s=1.0, spatial_tolerance_m=5.0)
        self.assertEqual(m.status, "EVALUATED")
        self.assertEqual(m.tp, 1)
        self.assertEqual(m.fp, 1)
        self.assertEqual(m.fn, 1)
        self.assertAlmostEqual(m.precision or 0.0, 0.5, places=3)
        self.assertAlmostEqual(m.recall or 0.0, 0.5, places=3)
        self.assertAlmostEqual(m.f1 or 0.0, 0.5, places=3)
        self.assertAlmostEqual(m.missed_incident_rate or 0.0, 0.5, places=3)
        self.assertAlmostEqual(m.false_alerts_per_hour or 0.0, 10.0, places=1)
        self.assertEqual(m.unmatched_ground_truth, ["gt2"])
        self.assertEqual(m.unmatched_predictions, ["p3"])

    def test_explanation_consistency_checker(self) -> None:
        good = {
            "risk_level": "HIGH",
            "ttc_seconds": 0.95,
            "calibration_status": "CALIBRATED",
            "recommended_action": "Issue preventive warning",
            "explanation": {
                "summary": "High-risk converging interaction.",
                "threshold_version": "1.0.0-draft",
                "evidence": ["Projected paths converge in 0.95s."],
                "limitations": ["Heuristic score, not calibrated probability."],
            },
        }
        res = verify_explanation_consistency(good)
        self.assertTrue(res["consistent"])

        bad_uncal = {
            "risk_level": "HIGH",
            "ttc_seconds": 1.2,
            "calibration_status": "UNCALIBRATED_IMAGE_SPACE",
            "recommended_action": "Warn",
            "explanation": {"summary": "Bad", "threshold_version": "1.0", "evidence": [], "limitations": []},
        }
        res_bad = verify_explanation_consistency(bad_uncal)
        self.assertFalse(res_bad["consistent"])


if __name__ == "__main__":
    unittest.main()
