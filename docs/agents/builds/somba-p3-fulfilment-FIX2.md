---
slug: somba-p3-fulfilment
unit: FIX2
phase: 3
fix_round: 2
branch: worktree-agent-ad1be078ecf9c1256
base_commit: 1bca9ef
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build note — P3 Fulfilment Fix Round 2 (FU1–FU4)

## Units completed

### FU1 — Re-batch path for rescheduled SORTED items + create-batch fallback (F1, F4)
**File:** `apps/api/src/domains/warehouse/warehouse.service.ts`
**Commit:** `1e7aec8`

Rewrote `sort()` method body exactly per the plan AFTER block:
- Added `isReSort = item.itemStatus === 'SORTED'` check; skips the `transition(SORT)` call when item is already SORTED (rescheduled path), preserving the single-guarded-write rule.
- Changed `let deliveryTask` to `const deliveryTask` (removed stale `let`).
- Added create-batch fallback in the `!targetBatchId` branch: when no building batch exists, reads `order.deliveryZoneId`, creates a building batch with `warehouseId: 'wh_kin'`, and calls `this.riderAssignment.autoAssignBatch(created)` — so tasks are never orphaned (F4).
- Re-attach branch now resets BOTH `batchId: targetBatchId` AND `status: 'assigned'` (previously only updated batchId when task existed).
- P10 carry noted in code comment: live mode must resolve warehouseId from authenticated user.

### FU2 — Persist & surface COD `codAmountCollected` (F2)
**Files:** `apps/api/src/datasource/interfaces/payment.repository.interface.ts`, `apps/api/src/domains/rider/rider.service.ts`
**Commit:** `8522b8f`
- Added `codAmountCollected: number | null` field to `Payment` interface (after `codRemittanceId`).
- `capturePod()` COD branch now persists `codAmountCollected: dto.codAmountCollected ?? payment.amount` (defaults to full amount when rider omits it).
- `codSummary()` now surfaces `payment.codAmountCollected` instead of hardcoded `null`.
- `mock-data/payments.json` was `[]` — no change (per plan: "If the file is `[]` (no seeded payments), no change").
- Schema carry-forward: P10 must add `payments.cod_amount_collected DECIMAL(12,2) NULL`.

### FU3 — `deriveHeadline` REFUNDED / PARTIALLY_REFUNDED branch (F3)
**File:** `apps/api/src/engine/state-machine.ts`
**Commit:** `a215d63`

Replaced the entire `deriveHeadline` function body exactly per the plan AFTER block:
- Added `hasRefunded` early branch at top (after empty-list check): if any item is REFUNDED, check if all non-cancelled items are REFUNDED → return `REFUNDED`; else return `PARTIALLY_REFUNDED` with `partial:true`.
- Removed `REFUNDED` from downstream filter exclusions (dead code once `hasRefunded` block exits early).
- `every(... === 'CANCELLED' || === 'REFUNDED')` → `every(... === 'CANCELLED')`.
- Removed `PARTIALLY_REFUNDED` from final `partial` predicate (dead code; now returned early from hasRefunded block).

### FU4 — Test extensions (F1/F2/F3)
**Files:** `apps/api/test/unit/order-engine.spec.ts`, `apps/api/test/contract/fulfilment.contract.spec.ts`
**Commit:** `264c1a2`

**Unit spec changes (+5 net):**
- Edited in-place the stale case `'returns CANCELLED when all items are CANCELLED or REFUNDED'` → renamed to `'returns REFUNDED when items are CANCELLED + REFUNDED'` with assertion changed to `REFUNDED`.
- Added 5 new `it()` cases in the `deriveHeadline partial flag` describe block:
  1. `REFUNDED` single item → `REFUNDED`, partial false
  2. `[REFUNDED, CANCELLED]` → `REFUNDED`, partial false
  3. `[DELIVERED, REFUNDED]` → `PARTIALLY_REFUNDED`, partial true
  4. `[REFUNDED, OUT_FOR_DELIVERY, SORTED]` → `PARTIALLY_REFUNDED`, partial true
  5. `[CANCELLED, CANCELLED]` → `CANCELLED`, partial false

**Contract spec changes (+4 net):**
- B2: Replaced the `/rider/cod/summary` test (edit-in-place) to also assert `deliveries[].amountCollected === 49.99` for the COD order item.
- B3: Appended new `it()` in Step 6 asserting `GET /orders/:id` returns `status: 'REFUNDED'` (not `CANCELLED`) after full refund.
- B1: Appended 3 new `it()` cases in Step 8:
  1. After reschedule, warehouse re-sorts SORTED item (no batchId) → new batch auto-created, task batchId truthy.
  2. Re-dispatch → `OUT_FOR_DELIVERY` (2nd attempt).
  3. Drive full fail#2→reschedule→re-sort→re-dispatch→fail#3→reschedule → `ON_HOLD` (MAX_ATTEMPTS).

## Verification results

| Check | Result |
|---|---|
| `npm run typecheck` | EXIT 0 |
| `npm test --workspace apps/api` | **166 tests, 11 suites, 0 failures** (baseline 157 + 5 unit + 4 contract = 166) |
| `node scripts/i18n-check.mjs` | PASSED — 46 codes FR+EN, unchanged |
| `grep orderItemRepo.update` outside engine | NONE — clean |

## Commits (four, one per FU)

| FU | SHA | Message |
|---|---|---|
| FU1 | `1e7aec8` | fix(api): re-batch path for rescheduled SORTED items + create-batch fallback in warehouse.sort (P3 fix round 2, F1/F4) |
| FU2 | `8522b8f` | fix(api): persist rider-collected COD amount on payment + surface in cod/summary (P3 fix round 2, F2) |
| FU3 | `a215d63` | fix(api): deriveHeadline emits REFUNDED / PARTIALLY_REFUNDED instead of collapsing to CANCELLED/DELIVERED (P3 fix round 2, F3) |
| FU4 | `264c1a2` | test(api): cover reschedule→re-dispatch→MAX_ATTEMPTS, COD amountCollected, REFUNDED/PARTIALLY_REFUNDED headline (P3 fix round 2, F1/F2/F3) |

## Worktree branch

`worktree-agent-ad1be078ecf9c1256` (reset to `1bca9ef`, four commits above it)

## P10 carry-forward items (new, from this round)

- `warehouse.service.sort()` uses `warehouseId: 'wh_kin'` hardcoded for the create-batch fallback. Live mode must resolve from the authenticated warehouse user's associated warehouseId.
- `payments.cod_amount_collected DECIMAL(12,2) NULL` must be added to the SQL migration.
