"""Unit tests for India-first motorcycle prediction, pedestrian intention, and countermeasure simulation."""

from __future__ import annotations

import unittest

from cv_engine.motorcycle_prediction import analyze_motorcycle_behaviour
from cv_engine.pedestrian_intention import estimate_pedestrian_intention
from cv_engine.trajectory import ObjectTrack, TrackObservation
from simulation.countermeasure_eval import evaluate_countermeasures


def _make_track(track_id: str, canonical: str, category: str, radius: float, pts, conf=0.92, cal="CALIBRATED", units="meters"):
    tr = ObjectTrack(
        track_id=track_id,
        canonical_class=canonical,
        category=category,
        collision_radius_m=radius,
    )
    for t, x, y in pts:
        tr.add_observation(
            TrackObservation(timestamp_s=t, x=x, y=y, confidence=conf, units=units, calibration_status=cal)
        )
    return tr


class TestIndiaFirstEngines(unittest.TestCase):
    def test_motorcycle_uncalibrated_suppressed(self):
        tr = _make_track(
            "m_uncal", "motorcycle", "vru_two_wheeler", 0.95,
            [(0.0, 100.0, 200.0), (0.5, 130.0, 200.0), (1.0, 160.0, 200.0)],
            cal="UNCALIBRATED_IMAGE_SPACE", units="pixels",
        )
        st = tr.estimate_state(1.0)
        assert st is not None
        res = analyze_motorcycle_behaviour(tr, st)
        self.assertEqual(res[0].pattern, "UNCERTAIN")
        self.assertEqual(res[0].severity, "UNKNOWN")
        self.assertIsNone(res[0].speed_mps)

    def test_motorcycle_wrong_side_driving(self):
        tr = _make_track(
            "m_wrong", "motorcycle", "vru_two_wheeler", 0.95,
            [(0.0, 20.0, 1.0), (0.5, 17.0, 1.0), (1.0, 14.0, 1.0)],
        )
        st = tr.estimate_state(1.0)
        assert st is not None
        res = analyze_motorcycle_behaviour(tr, st, expected_flow_dir=(1.0, 0.0))
        patterns = {r.pattern for r in res}
        self.assertIn("WRONG_SIDE_DRIVING", patterns)

    def test_motorcycle_sudden_braking(self):
        tr = _make_track(
            "m_brake", "motorcycle", "vru_two_wheeler", 0.95,
            [(0.0, 0.0, 0.0), (0.5, 5.0, 0.0), (1.0, 7.0, 0.0)],
        )
        st = tr.estimate_state(1.0)
        assert st is not None
        res = analyze_motorcycle_behaviour(tr, st)
        self.assertIn("SUDDEN_BRAKING", {r.pattern for r in res})

    def test_motorcycle_lane_filtering(self):
        moto = _make_track(
            "m_filt", "motorcycle", "vru_two_wheeler", 0.95,
            [(0.0, 5.0, 0.0), (0.5, 9.0, 0.0), (1.0, 13.0, 0.0)],
        )
        car = _make_track(
            "c_slow", "car", "vehicle", 1.9,
            [(0.0, 12.0, 2.5), (0.5, 13.0, 2.5), (1.0, 14.0, 2.5)],
        )
        ms = moto.estimate_state(1.0)
        cs = car.estimate_state(1.0)
        assert ms is not None and cs is not None
        res = analyze_motorcycle_behaviour(moto, ms, neighbor_states=[cs])
        self.assertIn("LANE_FILTERING", {r.pattern for r in res})

    def test_motorcycle_pedestrian_crossing_conflict(self):
        moto = _make_track(
            "m_conf", "motorcycle", "vru_two_wheeler", 0.95,
            [(0.0, -12.0, 0.0), (0.5, -8.0, 0.0), (1.0, -4.0, 0.0)],
        )
        ped = _make_track(
            "p_conf", "pedestrian", "vru_pedestrian", 0.45,
            [(0.0, 0.0, -2.0), (0.5, 0.0, -1.2), (1.0, 0.0, -0.4)],
        )
        ms = moto.estimate_state(1.0)
        ps = ped.estimate_state(1.0)
        assert ms is not None and ps is not None
        res = analyze_motorcycle_behaviour(moto, ms, neighbor_states=[ps])
        matches = [r for r in res if r.pattern == "VRU_CROSSING_CONFLICT"]
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0].severity, "HIGH")
        self.assertIsNotNone(matches[0].ttc_seconds)

    def test_pedestrian_preparing_informal_crossing(self):
        ped = _make_track(
            "p_prep", "pedestrian", "vru_pedestrian", 0.45,
            [(0.0, 10.0, -5.8), (0.5, 10.0, -5.4), (1.0, 10.0, -5.0)],
        )
        ps = ped.estimate_state(1.0)
        out = estimate_pedestrian_intention(ped, ps, road_half_width_m=4.2, zebra_x_range=(25.0, 31.0))
        self.assertEqual(out.state, "PREPARING_TO_CROSS")
        self.assertTrue(out.informal_crossing)
        self.assertEqual(out.score_type, "NOT_A_CALIBRATED_PROBABILITY")
        self.assertIsNotNone(out.estimated_entry_lead_time_s)

    def test_pedestrian_walking_alongside_and_occluded(self):
        ped = _make_track(
            "p_side", "pedestrian", "vru_pedestrian", 0.45,
            [(0.0, 10.0, -7.2), (0.5, 10.6, -7.2), (1.0, 11.2, -7.2)],
        )
        ps = ped.estimate_state(1.0)
        side = estimate_pedestrian_intention(ped, ps, road_half_width_m=4.2)
        self.assertEqual(side.state, "WALKING_ALONGSIDE")
        occ = estimate_pedestrian_intention(ped, ps, road_half_width_m=4.2, occluded=True)
        self.assertEqual(occ.state, "UNCERTAIN")
        self.assertIsNone(occ.heuristic_score)

    def test_countermeasure_eval_reproducible(self):
        r1 = evaluate_countermeasures("S04", seeds=(42, 43))
        r2 = evaluate_countermeasures("S04", seeds=(42, 43))
        self.assertEqual(r1["results"], r2["results"])
        self.assertEqual(r1["processing_mode"], "SIMULATION")
        by_id = {x["countermeasure_id"]: x for x in r1["results"]}
        self.assertIn("BASELINE", by_id)
        self.assertIn("SPEED_BREAKER_30", by_id)
        self.assertLessEqual(
            by_id["SPEED_BREAKER_30"]["total_high_risk_steps"],
            by_id["BASELINE"]["total_high_risk_steps"],
        )


if __name__ == "__main__":
    unittest.main()
