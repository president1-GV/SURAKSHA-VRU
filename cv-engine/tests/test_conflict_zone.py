"""Unit tests for conflict-zone polygon geometry and PET occupancy tracking."""

from __future__ import annotations

import unittest

from cv_engine.conflict_zone import ConflictZone, point_in_polygon
from cv_engine.ttc_pet import compute_pet


class TestConflictZone(unittest.TestCase):
    def setUp(self) -> None:
        self.zone = ConflictZone(
            zone_id="crossing_main_gate",
            polygon=((12.0, -2.0), (18.0, -2.0), (18.0, 2.0), (12.0, 2.0)),
        )

    def test_point_in_polygon(self) -> None:
        self.assertTrue(point_in_polygon((15.0, 0.0), self.zone.polygon))
        self.assertFalse(point_in_polygon((5.0, 0.0), self.zone.polygon))
        self.assertFalse(point_in_polygon((15.0, 5.0), self.zone.polygon))

    def test_zone_occupancy_produces_real_pet(self) -> None:
        # Pedestrian crosses zone between t=1.0 and t=2.6
        self.assertIsNone(self.zone.update("ped_1", (15.0, -3.0), 0.5))
        self.assertIsNone(self.zone.update("ped_1", (15.0, -1.0), 1.0))
        self.assertIsNone(self.zone.update("ped_1", (15.0, 0.5), 2.0))
        ped_ev = self.zone.update("ped_1", (15.0, 2.5), 2.6)
        self.assertIsNotNone(ped_ev)

        # Two-wheeler traverses zone between t=3.5 and t=4.1
        self.assertIsNone(self.zone.update("moto_1", (10.0, 0.0), 3.0))
        self.assertIsNone(self.zone.update("moto_1", (13.0, 0.0), 3.5))
        moto_ev = self.zone.update("moto_1", (19.0, 0.0), 4.1)
        self.assertIsNotNone(moto_ev)

        pet = compute_pet(ped_ev, moto_ev)
        self.assertAlmostEqual(pet.pet_s or 0.0, 0.9, places=3)
        self.assertEqual(pet.first_track_id, "ped_1")


if __name__ == "__main__":
    unittest.main()
