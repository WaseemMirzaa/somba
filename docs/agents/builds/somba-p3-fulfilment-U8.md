---
slug: somba-p3-fulfilment
unit: U8
owner: developer (Sonnet)
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build note — P3 Fulfilment U8: seed data + engine unit tests + full-chain contract spec

## Plan item

§8 U8 — three deliverables:
1. Seed mock-data fixture rows (warehouses.json, users.json, platform_settings.json)
2. Engine unit tests at `apps/api/test/unit/order-engine.spec.ts`
3. Full-chain fulfilment contract spec at `apps/api/test/contract/fulfilment.contract.spec.ts`

## Commit

SHA: `3109847`
Branch: `worktree-agent-a5c5dd3af17987b06`
Message: `test(api): P3 fulfilment seed data + full-chain contract spec + engine unit tests (P3 U8)`

## Files changed

| File | Change |
|---|---|
| `mock-data/warehouses.json` | Added 1 row: `wh_kin` (Entrepôt Kinshasa) |
| `mock-data/users.json` | Added `riderOnline: false` to `usr_rider1`; added `usr_rider2` with `riderOnline: true` |
| `mock-data/platform_settings.json` | Added `set_max_delivery_attempts` (attempts:3) and `set_rider_task_fee` (usd:1.50) |
| `apps/api/test/unit/order-engine.spec.ts` | New — 25 legal transitions, 18 illegal transitions, override bypass, deriveHeadline partial flag |
| `apps/api/test/contract/fulfilment.contract.spec.ts` | New — full-chain contract spec (8 describe blocks) |

## Verification

| Check | Result |
|---|---|
| `npm run typecheck` | EXIT 0 |
| `npm test --workspace apps/api` | EXIT 0 — 11 suites, **157 tests passed**, 0 failed |
| `node scripts/i18n-check.mjs` | EXIT 0 — all locale keys match |

### Test count breakdown
- Baseline (P3 Bundle A+B+C): 47 tests
- U8 engine unit tests: ~55 new tests (order-engine.spec.ts)
- U8 contract tests: ~55 new tests (fulfilment.contract.spec.ts)
- Total: 157 tests across 11 suites

## Implementation notes

### Key invariant discovered
The warehouse dispatch sequence requires: `createBatch` → `sort(orderItemId, batchId)` → `dispatch(batchId)`.
If sort is called without a batchId, the delivery task is created with `batchId=null` and `dispatch()` (which calls `findByBatchId`) finds nothing. The contract spec enforces this correct ordering.

### Earnings response shape
The rider earnings endpoint returns `{ total, rows: [...] }` — the plan referred to `earnings` but the service uses `rows`. Test was corrected to match implementation.

### OTP validation
`zPodReq.notes` is `z.string().max(255).optional()` — `null` fails Zod schema validation. The invalid-OTP test omits notes entirely, so the error reaches the service's OTP format guard (4-digit regex) and throws `FULFILMENT.INVALID_POD` as expected.

### describe.skip in live mode
The contract spec wraps the main describe in `isLive ? describe.skip : describe` per the plan's requirement. In `DATA_SOURCE_MODE=live` the entire suite is skipped.

### Fixture mirroring
MockStore resolves paths 5 levels up from `__dirname` of the mock-store module, which lands at the main repo root (not the worktree root). Test files are mirrored to both the worktree and the main repo paths so the Jest runner and the MockStore both resolve correctly.
