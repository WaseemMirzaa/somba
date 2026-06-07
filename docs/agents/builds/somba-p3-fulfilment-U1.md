---
slug: somba-p3-fulfilment
bundle: A
units: [U1, U2]
developer: Sonnet (senior)
worktree_branch: worktree-agent-af83547e2165814ed
base_branch: somba/p3/bundle-a (branched off feat/somba-build at 4428b3e)
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build note — P3 Fulfilment Bundle A [U1, U2]

## Worktree and branch

Branch: `worktree-agent-af83547e2165814ed`
Commits on top of `feat/somba-build` (4428b3e):
- U1 SHA: `7147873` — feat(api): guarded OrderEngine.transition() state machine + headline partial flag (P3 U1, G1/G3)
- U2 SHA: `7efa488` — feat(api): fulfilment repositories + ZONE repo + route P2 status writes through transition() (P3 U2)

## U1 — Engine: guarded transition() + headline partial flag + error codes + REPO tokens

### Files changed
- `apps/api/src/engine/state-machine.ts` (rewrite)
  - Added `TRANSITIONS` export: 15 from-states × events table per arch §6.3 + P3 flows
  - `deriveHeadline()` changed return type from `OrderStatus` (bare string) to `{ status: OrderStatus; partial: boolean }`
  - `partial` computed as: `activeStatuses.size > 1 && (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED' || status === 'PARTIALLY_REFUNDED')`
- `apps/api/src/engine/order-engine.service.ts` (rewrite)
  - Injected `@Inject(REPO.ORDER_ITEM)` and `@Inject(REPO.ORDER)` via constructor
  - Implemented `async transition(itemId, event, ctx, extra?)`: fetches item, looks up TRANSITIONS table, throws `STATE.ILLEGAL_TRANSITION` (409) if not found, applies patch (with optional cancelReason), calls `recomputeHeadline()`
  - Implemented `async override(itemId, toStatus, ctx, reason)`: bypass path for admin, no guard lookup, calls `recomputeHeadline()`
  - Implemented `private async recomputeHeadline(orderId)`: reads items, calls `deriveHeadline`, updates order.status
  - `deriveHeadline()` instance method now returns `{ status, partial }` (wraps the module-level function)
- `packages/contracts/src/error-codes.ts`: appended 3 FULFILMENT codes (`FULFILMENT.NO_RIDER_AVAILABLE`, `FULFILMENT.INVALID_POD`, `FULFILMENT.TASK_NOT_YOURS`)
- `locales/en/errors.json`: added `"FULFILMENT"` object with exact plan §4.2 strings
- `locales/fr/errors.json`: added `"FULFILMENT"` object with exact plan §4.2 strings
- `apps/api/src/config/constants.ts`: appended 9 new `REPO.*` symbols: WAREHOUSE, DISPATCH_BATCH, DELIVERY_TASK, COD_REMITTANCE, RETURN, REFUND, RIDER_EARNING, SELLER_EARNING, NOTIFICATION

### Notes
The `deriveHeadline` signature change was a breaking change for 3 P2 call sites (payments.service.ts lines 58/94, orders.service.ts line 182). All 3 are migrated in U2 as specified. U1 alone would not compile cleanly; the bundle compiles after U2.

## U2 — Repositories + ZONE refactor + P2 writer refactor

### Files changed

#### New interfaces (10)
All in `apps/api/src/datasource/interfaces/`:
- `zone.repository.interface.ts` — Zone entity + `IZoneRepository.findByCity(city)`
- `warehouse.repository.interface.ts` — Warehouse entity + `IWarehouseRepository.findByCity(city)`
- `dispatch-batch.repository.interface.ts` — DispatchBatch entity + `findByStatus(status)`
- `delivery-task.repository.interface.ts` — DeliveryTask entity + `findByRiderId`, `findByBatchId`, `findByOrderItemId`
- `cod-remittance.repository.interface.ts` — CodRemittance entity + `findByRider`, `findByStatus`
- `return.repository.interface.ts` — Return entity + `findByOrderItemId`
- `refund.repository.interface.ts` — Refund entity + `findByOrderId`
- `rider-earning.repository.interface.ts` — RiderEarning entity + `findByRider`
- `seller-earning.repository.interface.ts` — SellerEarning entity + `findBySeller`, `findByOrderItemId`
- `notification.repository.interface.ts` — Notification entity + `findByUser`

#### New mock repos (10)
All in `apps/api/src/datasource/mock/`:
- `mock-zone.repository.ts` — extends MockBaseRepository, uses `ID_PREFIX.zone`, `table('zones')`
- `mock-warehouse.repository.ts` — `ID_PREFIX.warehouse`, `table('warehouses')`
- `mock-dispatch-batch.repository.ts` — `ID_PREFIX.batch`, `table('dispatch_batches')`
- `mock-delivery-task.repository.ts` — `ID_PREFIX.task`, `table('delivery_tasks')`
- `mock-cod-remittance.repository.ts` — `ID_PREFIX.codRemittance`, `table('cod_remittances')`
- `mock-return.repository.ts` — `ID_PREFIX.return`, `table('returns')`
- `mock-refund.repository.ts` — `ID_PREFIX.refund`, `table('refunds')`
- `mock-rider-earning.repository.ts` — `ID_PREFIX.riderEarning`, `table('rider_earnings')`
- `mock-seller-earning.repository.ts` — `ID_PREFIX.earning`, `table('seller_earnings')`
- `mock-notification.repository.ts` — `ID_PREFIX.notification`, `table('notifications')`

#### DI module
- `apps/api/src/datasource/data-source.module.ts`: added 10 mock-vs-SqlStub provider blocks + 10 exports (ZONE, WAREHOUSE, DISPATCH_BATCH, DELIVERY_TASK, COD_REMITTANCE, RETURN, REFUND, RIDER_EARNING, SELLER_EARNING, NOTIFICATION). Also added previously-orphaned ZONE provider (token existed in constants.ts but was never registered as a DI provider).

#### Contracts
- `packages/contracts/src/dto/order.dto.ts`: added `partialDelivery?: boolean` after `paymentStatus?`

#### P2 writer refactor — payments.service.ts
- Stripe/airtel branch: replaced `orderItemRepo.update(item.id, { itemStatus: 'PAID' })` with `this.orderEngine.transition(item.id, 'PAYMENT_CAPTURED', { actorId: buyerId })`. Kept variant stock-decrement (reservedQty + stockQty) verbatim. Deleted manual `statuses`/`headline`/`orderRepo.update({status:headline})` block. `orderRepo.update` now only sets `paymentId + reservationExpiresAt:null`. Re-reads `fresh` order status for toDto.
- COD branch: replaced `orderItemRepo.update(item.id, { itemStatus: 'AUTO_PROCESSING' })` with `this.orderEngine.transition(item.id, 'COD_PLACED', { actorId: buyerId })`. Kept COD two-field stock-commit (P2 fix, reservedQty + stockQty) verbatim. Same headline/orderRepo cleanup. Same fresh re-read for toDto.

#### P2 writer refactor — orders.service.ts
- `sweepExpiredReservations`: replaced `orderItemRepo.update(item.id, { itemStatus: 'CANCELLED' })` with `this.orderEngine.transition(item.id, 'TTL_EXPIRE', { actorId: null })`. Deleted manual `orderRepo.update(order.id, { status: 'CANCELLED' })` — `transition()` recomputes headline (all-cancelled → CANCELLED).
- `toDto`: changed `const headline = this.orderEngine.deriveHeadline(...)` to `const head = this.orderEngine.deriveHeadline(...)`. Replaced `headline` with `head.status` in comparison + orderRepo.update + return. Added `partialDelivery: head.partial` to returned OrderDto.
- ZONE-repo refactor in `checkout`: removed `const zones = Array.from(this.mockStore.table('zones').values())` + `MockStore` injection. Injected `@Inject(REPO.ZONE) private readonly zoneRepo: IZoneRepository`. Replaced with `const zoneRows = await this.zoneRepo.findByCity(address.city); const zoneId = address.zoneId ?? resolveZoneId(address.city, address.commune, zoneRows);`. Zone hard-fail (`CHECKOUT.ZONE_UNAVAILABLE`) kept verbatim. `getCheckoutLines` usage + EMPTY_CART guards unchanged.

### Deferred: FulfilmentService.autoProcess() wiring in payments.service.ts
The plan (§8 U2) prescribes calling `this.fulfilment.autoProcess(order.id)` in payments.service.ts after each payment branch, and adding `imports: [FulfilmentModule]` to payments.module.ts. However, `FulfilmentModule`/`FulfilmentService` are created in U3 (Bundle B). Wiring them in U2 (Bundle A) would cause a compile error and break the 47 existing tests.

Decision: deferred to U3. A `// TODO(U3): call this.fulfilment.autoProcess(order.id)` comment is in place on both payment branches. U3 must remove the comments and complete the wiring when FulfilmentModule exists. Orders.module.ts needs no change (DataSourceModule is `@Global()`, supplies `REPO.ZONE`; engine-ownership rule satisfied — OrderEngineService stays in providers).

## Verification

### typecheck: EXIT 0
```
npm run typecheck → tsc -b packages/contracts apps/api → EXIT 0
```
(tsc build cache needed `--force` rebuild once to pick up contracts output; clean thereafter)

### tests: 47/47 passing, EXIT 0
```
npm test --workspace apps/api → 47 passed, 0 failed
Test suites: 9 passed
```

### i18n-check: EXIT 0
```
node scripts/i18n-check.mjs → PASSED (43 ErrorCodes covered FR+EN, including 3 new FULFILMENT.*)
```

## Self-review against plan verification checklist

- [x] `TRANSITIONS` table matches plan §8 U1 exactly (all 15 from-states × events)
- [x] `deriveHeadline` returns `{ status, partial }` — no bare-string callers remain
- [x] 3 live P2 `deriveHeadline` call sites migrated: 2 removed (payments.service.ts), 1 rewritten (orders.service.ts toDto)
- [x] No direct `orderItemRepo.update({ itemStatus })` outside `OrderEngineService` — payments + orders sweep both go through `transition()`
- [x] COD two-field stock-commit kept verbatim (P2 fix §0.1-1)
- [x] `FULFILMENT.*` codes (3) added to error-codes.ts + both locale files
- [x] 9 new REPO tokens in constants.ts
- [x] 10 repo interfaces + 10 mock repos + DI providers + exports in data-source.module.ts
- [x] REPO.ZONE now registered as a provider (was orphaned token)
- [x] `partialDelivery?: boolean` added to OrderDto
- [x] ZONE-repo refactor: `mockStore.table('zones')` removed from orders.service.ts; `IZoneRepository.findByCity` used
- [x] MockStore injection removed from orders.service.ts
- [x] `getCheckoutLines` / EMPTY_CART / ZONE_UNAVAILABLE behavior unchanged
- [x] `OrderEngineService` stays in `providers` of each module (engine-ownership rule §0.1-7)
- [ ] FulfilmentService.autoProcess() wiring — DEFERRED to U3 (FulfilmentModule doesn't exist in Bundle A)
