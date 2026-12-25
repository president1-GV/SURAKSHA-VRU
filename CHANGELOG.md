# Changelog — SURAKSHA-VRU

## 2026-12-25
### Security & Repository Cleanup (`security/repository-cleanup`)
- Removed tracked `.gemini/settings.json` and ignored `.gemini/`, `.agents/`, `skills-lock.json`, `.vercel/`, `coverage/`, logs, and local DB artifacts in `.gitignore`.
- Added `suraksha-app/.env.example`, expanded `cv-engine/.env.example` with `CV_API_KEY`, `CV_CORS_ORIGINS`, and `DATABASE_URL` placeholders.
- Added least-privilege GitHub Actions CI (`.github/workflows/ci.yml`), `.github/dependabot.yml`, PR template, and bug report issue template.
- Added `SECURITY.md`, `CONTRIBUTING.md`, root `CHANGELOG.md`, `docs/SECRET_MANAGEMENT.md`, `docs/GITHUB_SECURITY_AUDIT.md`, `docs/REPOSITORY_CLEANUP_REPORT.md`, `docs/SECRET_ROTATION_CHECKLIST.md`, and `docs/FINAL_REPOSITORY_STATUS.md`.
- Updated root `README.md` engineering overview accurately while preserving the 14-page research report text.

### Master Audit & Hardening (PR #14 — merged `29cbdc2`)
- Fixed `cv-engine/Dockerfile` missing `COPY simulation/evaluation/datasets`, `worker.py`, and `train_yolo.py` (`AUDIT-D01`).
- Fixed `/technology` mobile table overflow & literal backticks (`AUDIT-D03`), `/dashboard/simulation` React hydration `#418` (`AUDIT-D04`), and Q4 badge overlap on `/dashboard/acceptance` (`AUDIT-D05`).
- Added 9 evidence-backed audit deliverables (`COMPLETE_WEBSITE_AUDIT.md`, `IMPLEMENTATION_STATUS_MATRIX.md`, `SECURITY_REAUDIT.md`, `SIMULATION_VALIDATION_REPORT.md`, `AI_MODEL_EVALUATION.md`, `DATASET_CONNECTIVITY_REPORT.md`, `EVALUATOR_READINESS.md`, `FINAL_EXECUTION_SUMMARY.md`, `BUG_FIX_LOG.md`).

### Three.js 3D Digital Twin & Evaluator Command Centre (PR #12 — merged `3537da7`)
- Added interactive Three.js WebGL 3D Digital Twin (`DigitalTwin3D.tsx`, 6 camera presets, Indian vehicle meshes, dynamic weather, glowing signal cones, InterSim colors) and `S01`–`S25` scenarios.
- Added `/dashboard/evaluator` (10-card hub, 95-question bank, CSV export, 14-step guided demo) and real `SIMULATION_BENCHMARK` Baseline A/B/C/SURAKSHA-VRU comparison (`baseline_comparison.json`).

### Eclipse SUMO 1.29 + TraCI Integration (PR #9 — merged `6253b92`)
- Compiled Indian crossing network (`crossing.net.xml`), executed real headless SUMO + TraCI (`70` frames, `13` tracks, `12` conflict events), pushed Supabase migration `20261225120000_digital_twin_simulation.sql`, and built `/dashboard/simulation`.

### Earlier Milestones (PRs #1–#8, #10)
- Full-stack Next.js 16 + Supabase PostgreSQL 17 (RLS, Storage, Realtime, 3 `@supabase/server@1` Edge Functions), Dataset Intelligence Centre (`1,049` clean IDD images, `4` MOTOR MP4s, quarantined noisy auto-labels), fine-tuned YOLOv8n (`F1: 0.2339 → 0.3187`), Acceptance Dashboard (7 Qs), Testing Lab, and GT Annotation Workbench.
