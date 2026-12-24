"""Optional Supabase Edge Function bridge for server-to-server risk event ingestion."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, Optional


class SupabaseIngestClient:
    """Posts validated risk events to ``ingest-risk-event`` using SUPABASE_SECRET_KEY.

    Reads credentials strictly from environment variables; never hardcodes keys.
    """

    def __init__(
        self,
        supabase_url: Optional[str] = None,
        secret_key: Optional[str] = None,
        timeout_s: float = 10.0,
    ) -> None:
        self.supabase_url = (supabase_url or os.getenv("SUPABASE_URL", "")).rstrip("/")
        self.secret_key = secret_key or os.getenv("SUPABASE_SECRET_KEY", "")
        self.timeout_s = timeout_s

    @property
    def is_configured(self) -> bool:
        return bool(self.supabase_url and self.secret_key)

    def send_risk_event(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if not self.is_configured:
            return {
                "sent": False,
                "status": "NOT_CONFIGURED",
                "error": "SUPABASE_URL or SUPABASE_SECRET_KEY is not set in environment.",
            }

        url = f"{self.supabase_url}/functions/v1/ingest-risk-event"
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data,
            method="POST",
            headers={
                "Content-Type": "application/json",
                "apikey": self.secret_key,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_s) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                return {"sent": True, "http_status": resp.status, "response": body}
        except urllib.error.HTTPError as exc:
            return {
                "sent": False,
                "http_status": exc.code,
                "error": exc.read().decode("utf-8", errors="replace"),
            }
        except Exception as exc:  # pragma: no cover - network path
            return {"sent": False, "error": str(exc)}
