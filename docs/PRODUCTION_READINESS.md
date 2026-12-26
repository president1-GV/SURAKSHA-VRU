# Production Readiness — SURAKSHA-VRU

**Date:** 2026-12-26  
**Overall Verdict:** **`READY_WITH_DOCUMENTED_LIMITATIONS`**  
*(Suitable for controlled demonstration and pilot preparation — NOT certified for unattended public-road deployment.)*

## Readiness Summary
| Domain | Status | Evidence |
|---|---|---|
| Frontend & 7-option navigation | **PASS** | All 24 routes preserved under 7 primary categories; `tsc --noEmit` `0` errors; ESLint `0` errors; `0` npm vulns |
| Auth & middleware | **PASS** | Fail-closed `src/lib/middleware.ts`; `safeInternalPath` open-redirect guard |
| API & Edge Functions | **PASS (hardened in this branch)** | Rate limiting (`30 req/min`), `Content-Length` pre-check, SSRF metadata block on `/api/cv/analyze`; array/payload bounds on `ingest-risk-event`; redeploy Edge Function after merge |
| Risk Engine (TTC/PET) | **PASS** | Fixed `NaN`/`Inf` PET false `0.0s` conflict bug; `68` Python tests `OK` (`skipped=1` in clean worktree) |
| ML Model (`640px` GPU) | **PARTIAL** | Held-out 517-image test: `mAP@50=0.4308`, `F1=0.5131`, `pedestrian recall=0.2698` (needs larger field dataset) |
| Database / Multi-tenant RLS | **STAGED** | Both profiles assigned to `SURAKSHA-VRU Pilot Org` (`e40ea703-d3d0-438f-8775-013c678b28b2`); apply `20261225180000_multi_tenant_org_rls.sql` in SQL Editor |
| Physical hardware & live CCTV | **BLOCKED (external)** | ESP32 scaffold exists; physical beacon & authorized roadside RTSP camera not connected |

## Blocking Owner Actions Before Pilot
1. Rotate any previously exposed classic Supabase credentials (`SEC-03`).
2. Apply staged `supabase/migrations/20261225180000_multi_tenant_org_rls.sql` and verify two-user org isolation (`SEC-08`).
3. Inspect remote `rls_auto_enable()` (`SEC-09`) and remote Supabase Auth settings (`SEC-10`).
4. Redeploy `ingest-risk-event` Edge Function after merging this PR.
5. Connect physical ESP32 hardware & authorized roadside camera with 4-point homography calibration.
