# Portfolio board

Single source of truth for what's in flight. The PM owns this file and
updates it on every status transition. Keep rows terse.

## Active epics (SCRATCH or large multi-phase work)

| Project | Epic | Mode | Status | Current phase | Notes |
| ------- | ---- | ---- | ------ | ------------- | ----- |
| somba | Somba&Teka marketplace | SCRATCH | IN_PROGRESS (paused: usage limit, resets 6:50am PKT) | P1✔ P2✔ P1.5✔ P3(READY_FOR_QA) P4(plan drafted) | P1+P2+web QA_PASS & merged. P3 all 8 units merged + architect full-verify PASS (157 tests green) → **P3 QA is the next gate (not yet run)**. P4 finance plan fully drafted (gated on P3 QA_PASS, not built). P5–P12 pending. Mobile = code-now-verify-later (no Flutter SDK). ONE final PR at end. Last commit ab67e67. |

## Active tasks

| Slug | Project | Mode | Status | Branch | Tier | Notes |
| ---- | ------- | ---- | ------ | ------ | ---- | ----- |
| somba-phase1-foundations | somba | SCRATCH | DONE (in feat) | feat/somba-build | — | All units + fix rounds merged. 46 tests, typecheck, i18n green. |
| somba-p2-commerce-core | somba | SCRATCH | QA_REPORTED→fix | feat/somba-build | senior | QA: 1 CRIT (promo route shadow) / 5 MAJOR / 3 MINOR / 2 NIT. Architect designing Fix plan round 1. |
| somba-web-foundation | somba | SCRATCH | QA in progress | feat/somba-build | senior | seller-portal auth/account shell + ui-web. QA pass running. |
| somba-p3-fulfilment | somba | SCRATCH | PLANNING (drafted) | feat/somba-build | senior | 8 units/4 bundled batches, 29 endpoints. Folds G1 (guarded transition) + G3 (partial headline). Finalize after P2 QA_PASS. |

## Done (last 14 days)

| Slug | Project | PR | Merged on | Notes |
| ---- | ------- | -- | --------- | ----- |
| somba-phase1-foundations (fix 3b) | somba | (no-PR phase merge) | 2026-06-08 | Merged to feat/somba-build |
