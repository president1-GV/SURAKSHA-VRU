# Bug Fix Log — SURAKSHA-VRU

| Bug ID | Component | Root Cause | Fix | Regression Test | Status |
|---|---|---|---|---|---|
| BUG-001 | `cv-engine/cv_engine/risk_engine.py` | `assess_pair` checked only `(state_a.category, state_b.category)` without checking the reverse tuple, causing valid `(two_wheeler, pedestrian)` pairs to return `None`. | Checked both `pair_cat` and `pair_cat_rev` in `active_pair_categories`. | `test_converging_crossing_triggers_high_risk_and_valid_ttc`, `test_parallel_non_conflicting_paths_do_not_false_alarm`, `test_alert_cooldown_suppresses_duplicates` (all passing). | FIXED |
| BUG-002 | `supabase/migrations/` (`devices`, `profiles`) | `supabase db advisors --remote` reported `multiple_permissive_policies` on `public.devices` (`SELECT`) and `public.profiles` (`UPDATE`). | Added `20261224175000_harden_rls_policies.sql`: split `devices` policy into explicit `INSERT/UPDATE/DELETE` policies and consolidated `profiles` `UPDATE` into a single policy. | Re-ran `supabase db advisors --remote`: both warnings cleared. | FIXED |
