---
slug: somba-p4-finance
unit: U1
status: READY_FOR_REVIEW
worktree_branch: worktree-agent-ab0de21317b9188ed
commit_sha: 2fc80a2
updated: 2026-06-08
---

# Build note — P4 Finance U1

## What the plan specified

U1: Foundation — REPO tokens (COMMISSION, PAYOUT), two new repo interfaces
(commission + payout), two new mock repos, three new seller-earning finders
(interface + mock), `PAYOUT.NOTHING_TO_REQUEST` error code + FR/EN labels,
`round2` money helper, and DataSourceModule wiring.

## What was done (file by file)

**apps/api/src/config/constants.ts** — Added `COMMISSION: Symbol('COMMISSION_REPO')` and `PAYOUT: Symbol('PAYOUT_REPO')` after the existing P3 repos, under a `// P4 finance repos` comment.

**apps/api/src/datasource/interfaces/commission.repository.interface.ts** (NEW) — `Commission` entity + `ICommissionRepository` with `findBySeller(sellerId)` and `findPlatformDefault()`, exactly as specified in §7 U1.

**apps/api/src/datasource/interfaces/payout.repository.interface.ts** (NEW) — `Payout` entity + `IPayoutRepository` with `findBySeller(sellerId)` and `findByStatus(status)`, exactly as specified.

**apps/api/src/datasource/interfaces/seller-earning.repository.interface.ts** — Extended `ISellerEarningRepository` with the three new finders: `findByStatus`, `findClearableForPayout`, `findByPayoutId`.

**apps/api/src/datasource/mock/mock-commission.repository.ts** (NEW) — `MockCommissionRepository extends MockBaseRepository<Commission>`, `super(store, 'commissions', ID_PREFIX.commission)`. `findBySeller` filters on `sellerId`. `findPlatformDefault` filters `sellerId === null`, sorts by `effectiveFrom` desc, returns `rows[0] ?? null`.

**apps/api/src/datasource/mock/mock-payout.repository.ts** (NEW) — `MockPayoutRepository extends MockBaseRepository<Payout>`, `super(store, 'payouts', ID_PREFIX.payout)`. `findBySeller` and `findByStatus` filter on respective fields. No `create` override needed (PayoutService will set `requestedAt` explicitly per plan §7 U1 decision).

**apps/api/src/datasource/mock/mock-seller-earning.repository.ts** — Added `findByStatus`, `findClearableForPayout` (seller + status='cleared' + payoutId===null), and `findByPayoutId` following the exact same filter pattern as existing methods.

**apps/api/src/datasource/data-source.module.ts** — Imported `MockCommissionRepository` and `MockPayoutRepository`. Added two provider blocks for `REPO.COMMISSION` and `REPO.PAYOUT` (mock vs SqlStub pattern). Added both to the `exports` array under a `// P4 finance repos` comment.

**packages/contracts/src/error-codes.ts** — Added `'PAYOUT.NOTHING_TO_REQUEST'` immediately after `'PAYOUT.BELOW_MINIMUM'`.

**locales/en/errors.json** — Added `"NOTHING_TO_REQUEST": "No cleared earnings to request"` inside the `PAYOUT` object.

**locales/fr/errors.json** — Added `"NOTHING_TO_REQUEST": "Aucun gain disponible à demander"` inside the `PAYOUT` object.

**apps/api/src/utils/money.ts** — Added `export function round2(n: number): number { return Math.round((n + Number.EPSILON) * 100) / 100; }` before `formatDual`.

## Verification

- `npx tsc --project apps/api/tsconfig.json --noEmit` — EXIT 0
- `node scripts/i18n-check.mjs` — EXIT 0 (47 ErrorCodes covered in both FR+EN, 6 namespaces parity OK)
- `npm test --workspace apps/api` — EXIT 0, **166 tests passed** (baseline unchanged, no new tests in U1)
- `npm run build --workspace packages/contracts` — EXIT 0 (error-codes.ts compiled to dist)

## Commit

SHA: `2fc80a2`
Message: `feat(api): P4 Finance U1 — finance repo tokens/interfaces/mock repos + finders + round2 + error code`
Branch: `worktree-agent-ab0de21317b9188ed`

## Notes for architect

- MockStore auto-loads `commissions.json` and `payouts.json` by filename (already exist as `[]` per P3). No MockStore changes needed.
- The `dist/` of contracts is in `.gitignore` so not committed; the build step at gate time compiles it fresh for i18n-check.
- All 12 files are exactly as specified. Zero improvisation. Ready for U2 batch.
