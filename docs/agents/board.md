# Portfolio board

Single source of truth for what's in flight. The PM owns this file and
updates it on every status transition. Keep rows terse.

## Active epics (SCRATCH or large multi-phase work)

| Project | Epic | Mode | Status | Current phase | Notes |
| ------- | ---- | ---- | ------ | ------------- | ----- |
| somba | Somba&Teka marketplace | SCRATCH | IN_PROGRESS | Phase 1 + web-foundation (P1.5) | P1 all units merged, in QA-fix (1 CRITICAL throttler). Web foundation started side-by-side at Waseem's direction (P1-contracts only) |

## Active tasks

| Slug | Project | Mode | Status | Branch | Tier | Notes |
| ---- | ------- | ---- | ------ | ------ | ---- | ----- |
| somba-phase1-foundations | somba | SCRATCH | QA_REPORTED | somba-phase1-foundations | senior | QA: 1 CRITICAL (throttler global mis-scope), 2 minor, 1 nit. Architect designing fix plan round 3. |
| somba-web-foundation | somba | SCRATCH | BUILDING | somba/web/u1 | senior | Web foundation (ui-web design system + seller-portal auth/account shell) vs merged P1 mock API. Batch 1 = [U1,U2]. |

## Done (last 14 days)

| Slug | Project | PR | Merged on | Notes |
| ---- | ------- | -- | --------- | ----- |
