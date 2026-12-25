# Contributing to SURAKSHA-VRU

Thank you for helping improve SURAKSHA-VRU.

## Local Setup

1. **Copy environment templates** (never commit real `.env` files):
   - `suraksha-app/.env.example` → `suraksha-app/.env.local`
   - `cv-engine/.env.example` → `cv-engine/.env`
2. **Frontend (Next.js 16 + TypeScript):**
   ```bash
   cd suraksha-app
   npm ci
   npm run lint
   npm run build
   ```
3. **Python CV & Digital Twin Engine:**
   ```bash
   cd cv-engine
   python -m unittest discover -s tests -v
   ```

## Contribution Rules

- Branch from `main` using descriptive names (`feat/...`, `fix/...`, `docs/...`, `security/...`).
- Open a pull request instead of pushing directly to `main`.
- **Never commit secrets**, API tokens, database passwords, real private CCTV footage, or unlicensed model weights.
- Label simulated, demo, and dataset-replay data honestly — never disguise them as live CCTV.
- Do not fabricate accuracy percentages, test outcomes, or accident-reduction claims.
- Run lint, build, and Python tests before requesting review.
- Keep Row-Level Security (RLS) enabled on every Supabase table in exposed schemas.
