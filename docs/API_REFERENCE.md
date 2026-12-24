# API Reference — SURAKSHA-VRU

## Next.js App (`suraksha-app/`)
- `GET /api/health` — Public runtime check (`supabase_configured`, `cv_service_configured`, timestamp). No secrets returned.
- `GET /auth/callback` — Supabase Auth PKCE code exchange with open-redirect protection.

## Supabase Edge Functions (`supabase/functions/`, `@supabase/server@1`)
| Function | Auth Mode | `verify_jwt` | Purpose |
|---|---|---|---|
| `GET /functions/v1/health` | `none` | `false` | Public read-only edge health check |
| `POST /functions/v1/ingest-risk-event` | `secret` | `false` | Server-to-server risk event ingestion from `cv-engine` with `idempotency_key` deduplication & truthful `PENDING` alert creation for `HIGH` risk |
| `POST /functions/v1/review-incident` | `user` (issuer pinned) | `true` | Officer review (`SUPER_ADMIN \| ADMIN \| SAFETY_OFFICER \| ANALYST`), updates `risk_events.review_status`, writes `audit_logs` |

*Note:* Deployment of these 3 Edge Functions to `vajbplvyvnimwnbwcpyr` requires explicit confirmation with `--yes`.

## Python CV & Risk Engine API (`cv-engine/api.py`, FastAPI)
- `GET /health` — Service liveness
- `GET /status` — Truthful `check_runtime_capabilities()` (OpenCV, NumPy, Ultralytics, licensed weights)
- `GET /config/classes` — Lists configured road-user classes & detector label mappings
- `POST /analyze-tracks` — Evaluates tracked observations with 2D TTC, PET, uncertainty & cooldown
