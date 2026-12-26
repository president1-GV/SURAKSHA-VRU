"""Deterministic tests for SURAKSHA-VRU Digital Twin (S01-S15) and Eclipse SUMO + TraCI adapter."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from simulation import (  # noqa: E402
    SIMULATION_SCENARIOS,
    SimulationConfig,
    SimulationEngine,
    check_sumo_availability,
    run_sumo_traci_episode,
)


class DigitalTwinEngineTests(unittest.TestCase):
    def test_twenty_five_scenarios_present(self) -> None:
        ids = [s.scenario_id for s in SIMULATION_SCENARIOS]
        self.assertEqual(ids, [f"S{i:02d}" for i in range(1, 26)])

    def test_s21_to_s25_extended_scenarios(self) -> None:
        e22 = SimulationEngine(SimulationConfig(scenario_id="S22"))
        e22.start()
        f22 = e22.step(8)
        self.assertEqual(f22["risk_state"], "DEGRADED")
        self.assertEqual(f22["alert_status"], "Suppressed")

        e24 = SimulationEngine(SimulationConfig(scenario_id="S24"))
        e24.start()
        saw_high_24 = any(e24.step(1)["risk_state"] == "HIGH_RISK" for _ in range(20))
        self.assertTrue(saw_high_24, "S24 must detect simultaneous high-risk conflicts")

    def test_s16_sudden_direction_change(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S16"))
        eng.start()
        fr = eng.step(20)
        ped = next(a for a in fr["actors"] if a["track_id"] == "ped_1")
        self.assertGreater(ped["vy"], 1.0)

    def test_s17_worker_restart_recovery_window(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S17"))
        eng.start()
        fr_mid = eng.step(10)  # t=2.0s inside restart window
        self.assertEqual(fr_mid["risk_state"], "DEGRADED")
        self.assertIn("WORKER_RESTART_RECOVERY_WINDOW", fr_mid["reason_codes"])

    def test_s19_and_s20_safe_no_false_alarm(self) -> None:
        for sid in ("S19", "S20"):
            eng = SimulationEngine(SimulationConfig(scenario_id=sid))
            eng.start()
            for _ in range(30):
                fr = eng.step(1)
                self.assertFalse(fr["conflict_detected"], f"{sid} must not fire false high-risk alert")

    def test_s01_safe_crossing_normal(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S01"))
        eng.start()
        frame = eng.step(20)
        self.assertEqual(frame["risk_state"], "NORMAL")
        self.assertFalse(frame["conflict_detected"])
        self.assertEqual(frame["processing_mode"], "SIMULATION")

    def test_s04_pedestrian_motorcycle_conflict_high_risk(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S04"))
        eng.start()
        saw_high = False
        for _ in range(20):
            fr = eng.step(1)
            if fr["risk_state"] == "HIGH_RISK" and fr["alert_status"] == "Generated":
                saw_high = True
                self.assertIn("Pedestrian", fr["incident_type"])
                break
        self.assertTrue(saw_high, "S04 must detect a high-risk pedestrian-motorcycle conflict via real RiskEngine")

    def test_s07_night_degraded_suppresses_alert(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S07", visibility="NIGHT_LOW_LIGHT"))
        eng.start()
        fr = eng.step(10)
        self.assertEqual(fr["risk_state"], "DEGRADED")
        self.assertEqual(fr["alert_status"], "Suppressed")
        self.assertIn("UNDEREXPOSED_LOW_LIGHT", fr["reason_codes"])

    def test_s11_camera_failure_degraded(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S11"))
        eng.start()
        fr = eng.step(8)
        self.assertEqual(fr["risk_state"], "DEGRADED")
        self.assertEqual(fr["alert_status"], "Suppressed")
        self.assertIn("CAMERA_FEED_LOST", fr["reason_codes"])

    def test_s13_tracking_id_switch_detected(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S13"))
        eng.start()
        fr = eng.step(14)
        self.assertIn("TRACK_ID_SWITCH_DETECTED", fr["reason_codes"])
        self.assertTrue(any(a["track_id"] == "moto_99" for a in fr["actors"]))

    def test_s14_false_positive_suppression(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S14"))
        eng.start()
        for _ in range(25):
            fr = eng.step(1)
            self.assertFalse(fr["conflict_detected"], "Parallel sidewalk motion must not fire collision alert")

    def test_s15_warning_delivery_failure(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S15"))
        eng.start()
        saw_failed = False
        for _ in range(20):
            fr = eng.step(1)
            if fr["risk_state"] == "HIGH_RISK":
                self.assertEqual(fr["alert_status"], "Failed")
                saw_failed = True
                break
        self.assertTrue(saw_failed, "S15 must detect conflict and report Failed alert delivery")

    def test_controls_lifecycle(self) -> None:
        eng = SimulationEngine(SimulationConfig(scenario_id="S04"))
        self.assertEqual(eng.start()["status"], "running")
        self.assertEqual(eng.pause()["status"], "paused")
        self.assertEqual(eng.resume()["status"], "running")
        self.assertEqual(eng.stop()["status"], "stopped")
        reset_fr = eng.reset()
        self.assertEqual(reset_fr["sim_time_s"], 0.0)
        self.assertEqual(reset_fr["step_count"], 0)

    def test_deterministic_replay_repeatability(self) -> None:
        eng_a = SimulationEngine(SimulationConfig(scenario_id="S04", random_seed=42))
        eng_b = SimulationEngine(SimulationConfig(scenario_id="S04", random_seed=42))
        eng_a.start()
        eng_b.start()
        for _ in range(18):
            fa = eng_a.step(1)
            fb = eng_b.step(1)
            self.assertEqual(fa["sim_time_s"], fb["sim_time_s"])
            self.assertEqual(fa["risk_state"], fb["risk_state"])
            self.assertEqual(fa["ttc_seconds"], fb["ttc_seconds"])
            self.assertEqual(fa["pet_seconds"], fb["pet_seconds"])
            self.assertEqual(len(fa["actors"]), len(fb["actors"]))

    def test_degraded_never_reports_conflict_detected(self) -> None:
        for sid in ("S07", "S11"):
            eng = SimulationEngine(SimulationConfig(scenario_id=sid))
            eng.start()
            fr = eng.step(10)
            self.assertEqual(fr["risk_state"], "DEGRADED")
            self.assertFalse(fr["conflict_detected"])
            self.assertEqual(fr["alert_status"], "Suppressed")

    def test_sumo_traci_integration_when_available(self) -> None:
        caps = check_sumo_availability()
        if not caps["sumo_available"] or not caps["network_ready"]:
            self.skipTest(f"SUMO/TraCI or network unavailable: {caps['note']}")
        res = run_sumo_traci_episode(seed=42, duration_s=10.0, dt_s=0.2)
        self.assertEqual(res["engine_backend"], "SUMO_TRACI")
        self.assertGreaterEqual(res["frames_captured"], 45)
        self.assertGreaterEqual(res["unique_tracks"], 8)
        self.assertGreater(res["conflict_events_detected"], 0)


if __name__ == "__main__":
    unittest.main()
