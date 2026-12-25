## Summary
- Describe the change and link any relevant issue or requirement ID.

## Security & Privacy Checklist
- [ ] No secrets, `.env` files, tokens (`sbp_...`, `sb_secret_...`), passwords, or private video data committed.
- [ ] No server-only secrets exposed via `NEXT_PUBLIC_`.
- [ ] Existing Supabase RLS policies and auth checks preserved.
- [ ] Simulated / demo / dataset-replay data is clearly labeled (never presented as live CCTV).

## Verification
- [ ] `cd suraksha-app && npm run lint && npm run build`
- [ ] `cd cv-engine && python -m unittest discover -s tests -v`
