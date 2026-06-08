# Portfolio board

Single source of truth for what's in flight. The PM owns this file and
updates it on every status transition. Keep rows terse.

## Active epics (SCRATCH or large multi-phase work)

| Project | Epic | Mode | Status | Current phase | Notes |
| ------- | ---- | ---- | ------ | ------------- | ----- |
| somba | Somba&Teka marketplace | SCRATCH | IN_PROGRESS | P1✔ P2✔ P1.5✔ P3✔(accepted, re-QA deferred) → building P4 | **Directive: build ALL phases, then ONE final QA.** Per-phase deep QA deferred; automated gates (tsc/jest/i18n) kept at each merge. P3 fix round 2 merged (166 tests). Now: P4 finance → P4b CX endpoints → frontends P5/P6/P7/P8/P9 → P10 → P11 → P12 → final comprehensive QA + Mode 7 + single PR. Mobile = code-now-verify-later (no Flutter SDK). |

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
