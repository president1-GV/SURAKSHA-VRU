"""Optional Supabase Edge Function bridge for server-to-server risk event ingestion."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, Optional

_MAX_RESPONSE_BYTES = 65536


def _is_allowed_base_url(url: str) -> bool:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme == "https" and bool(parsed.netloc):
        return True
    if parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"}:
        return True
    return False


class SupabaseIngestClient:
    """Posts validated risk events to ``ingest-risk-event`` using SUPABASE_SECRET_KEY.

    Reads credentials strictly from environment variables; never hardcodes keys.
    Enforces HTTPS (except loopback dev URLs) and caps response body reads.
    """

    def __init__(
        self,
        supabase_url: Optional[str] = None,
        secret_key: Optional[str] = None,
        timeout_s: float = 10.0,
    ) -> None:
        self.supabase_url = (supabase_url if supabase_url is not None else os.getenv("SUPABASE_URL", "")).rstrip("/")
        self.secret_key = secret_key if secret_key is not None else os.getenv("SUPABASE_SECRET_KEY", "")
        self.timeout_s = max(1.0, min(60.0, float(timeout_s)))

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

        if not _is_allowed_base_url(self.supabase_url):
            return {
                "sent": False,
                "status": "INVALID_URL",
                "error": "SUPABASE_URL must use HTTPS (or http://localhost / http://127.0.0.1 for local dev).",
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
                raw = resp.read(_MAX_RESPONSE_BYTES).decode("utf-8", errors="replace")
                try:
                    body = json.loads(raw)
                except json.JSONDecodeError:
                    body = {"raw": raw[:512]}
                return {"sent": True, "http_status": resp.status, "response": body}
        except urllib.error.HTTPError as exc:
            err_raw = exc.read(_MAX_RESPONSE_BYTES).decode("utf-8", errors="replace")
            return {
                "sent": False,
                "http_status": exc.code,
                "error": err_raw[:1024],
            }
        except Exception as exc:  # pragma: no cover - network path
            return {"sent": False, "error": str(exc)[:512]}
