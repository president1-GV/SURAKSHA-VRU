"""Polygon conflict-zone geometry and occupancy tracking (stdlib only)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Sequence, Tuple

from .ttc_pet import ConflictZoneEvent

Point2D = Tuple[float, float]


def point_in_polygon(point: Point2D, polygon: Sequence[Point2D]) -> bool:
    """Ray-casting point-in-polygon check."""
    if len(polygon) < 3:
        return False
    x, y = point
    inside = False
    n = len(polygon)
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        intersects = ((yi > y) != (yj > y)) and (
            x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


@dataclass
class ConflictZone:
    """Named crossing conflict zone supporting PET occupancy window recording."""

    zone_id: str
    polygon: Tuple[Point2D, ...]
    max_completed_events: int = 500
    _active_entries: Dict[str, float] = field(default_factory=dict)
    completed_events: List[ConflictZoneEvent] = field(default_factory=list)

    def prune_stale_entries(self, now_s: float, max_occupancy_s: float = 120.0) -> int:
        """Remove active tracks that vanished inside the zone to prevent memory leaks."""
        stale = [tid for tid, t0 in self._active_entries.items() if (now_s - t0) > max_occupancy_s]
        for tid in stale:
            self._active_entries.pop(tid, None)
        return len(stale)

    def update(self, track_id: str, point: Point2D, timestamp_s: float) -> ConflictZoneEvent | None:
        """Update occupancy state for a track; returns completed event on exit."""
        inside = point_in_polygon(point, self.polygon)
        entered_at = self._active_entries.get(track_id)

        if inside and entered_at is None:
            self._active_entries[track_id] = timestamp_s
            return None

        if not inside and entered_at is not None:
            self._active_entries.pop(track_id, None)
            if timestamp_s < entered_at:
                return None
            event = ConflictZoneEvent(
                track_id=track_id,
                entered_at_s=entered_at,
                exited_at_s=timestamp_s,
            )
            self.completed_events.append(event)
            if len(self.completed_events) > self.max_completed_events:
                self.completed_events = self.completed_events[-self.max_completed_events :]
            return event

        return None
