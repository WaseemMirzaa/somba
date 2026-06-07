---
slug: somba-p3-fulfilment
bundle: B
units: [U3, U4]
developer: sonnet-4-6
worktree_branch: worktree-agent-a867c5675e1055997
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build Note — P3 Bundle B [U3, U4]

## Worktree branch
`worktree-agent-a867c5675e1055997`  
Reset to `25e1ae8` (feat/somba-build HEAD, post-Bundle-A merge) before work began.

---

## U3 — Fulfilment domain + NotificationService + seller ready/flag + autoProcess wiring

**SHA:** `8eb13be`

### Files created / modified

| File | Action |
|---|---|
| `apps/api/src/domains/notifications/notification.service.ts` | Created — `notify()` + `notifyMany()`, in-app recorder + mock push fire-and-forget |
| `apps/api/src/domains/notifications/notification.module.ts` | Created — exports `NotificationService` |
| `apps/api/src/domains/fulfilment/fulfilment.service.ts` | Created — `autoProcess(orderId)`: fans out PAID→AUTO_PROCESSING→AWAITING_SELLER_CONFIRMATION; notifies each seller |
| `apps/api/src/domains/fulfilment/rider-assignment.service.ts` | Created — `autoAssign()` (pickup, by seller city) + `autoAssignBatch()` (delivery, by zone→city); first online rider sorted by id asc |
| `apps/api/src/domains/fulfilment/fulfilment.module.ts` | Created — imports NotificationModule; provides FulfilmentService + RiderAssignmentService + OrderEngineService; exports both services + NotificationModule |
| `apps/api/src/domains/seller/seller.service.ts` | Created — `markReady()` + `flagUnavailable()` per plan §2.1 |
| `apps/api/src/domains/seller/seller.controller.ts` | Created — POST /seller/order-items/:id/ready + /flag-unavailable |
| `apps/api/src/domains/seller/seller.module.ts` | Created — imports FulfilmentModule |
| `apps/api/src/domains/payments/payments.service.ts` | Modified — removed TODO(U3) comments; wired `this.fulfilment.autoProcess(order.id)` in both stripe/airtel and cod branches; re-reads order after fan-out |
| `apps/api/src/domains/payments/payments.module.ts` | Modified — added `imports: [FulfilmentModule]` |
| `packages/contracts/src/dto/seller-fulfilment.dto.ts` | Created — `zFlagUnavailableReq`, `FlagUnavailableReq` |
| `packages/contracts/src/api-paths.ts` | Modified — added `seller` + `rider` path keys |
| `packages/contracts/src/index.ts` | Modified — exports `seller-fulfilment.dto` + `rider.dto` |
| `apps/api/src/app.module.ts` | Modified — added `NotificationModule`, `FulfilmentModule`, `SellerModule`, `RiderModule` imports |

### Plan adherence

- `autoProcess()` handles PAID→AUTO_PROCESSING (stripe/airtel path) and skips COMMIT_INVENTORY for items already at AUTO_PROCESSING (COD path), then always calls NOTIFY_SELLER.
- `flagUnavailable()` restores `stockQty` only (not `reservedQty` — zeroed at payment-time per P2 fix, §0.1-1).
- Refund method derived from payment provider: stripe→`stripe`, airtel→`airtel`, cod→`manual`.
- Auto-assign: rider must have `riderOnline===true`; city match is best-effort (no city field on User interface — treated as city-agnostic if missing, matching mock fixture pattern).
- PaymentsModule.autoProcess TODO wired — the deferred `TODO(U3)` is removed.
- Engine-ownership rule observed: `OrderEngineService` in each module's `providers` (not global).
- Static-before-param route ordering in SellerController (no ambiguity since all routes use named sub-paths).

---

## U4 — Rider domain (tasks, status, POD, COD collect, availability, earnings)

**SHA:** `65149eb`

### Files created

| File | Action |
|---|---|
| `apps/api/src/domains/rider/rider.service.ts` | Created — 9 methods per plan §2.4 + §2.6 |
| `apps/api/src/domains/rider/rider.controller.ts` | Created — 9 endpoints, static routes first (availability, cod/summary, earnings, tasks), then param routes |
| `apps/api/src/domains/rider/rider.module.ts` | Created — imports FulfilmentModule (NotificationService + RiderAssignmentService) |
| `apps/api/src/utils/iso-week.ts` | Created — `isoWeek(d: Date): string` returning `YYYY-Www` |
| `packages/contracts/src/dto/rider.dto.ts` | Created — `TASK_STATUS`, `zAvailabilityReq`, `zTaskStatusReq`, `zPodReq`, `zTaskFailReq`, `RiderTaskDto`, `CodSummaryDto`, `RiderEarningsDto` |

### Plan adherence

- **Route ordering (§0.1-5):** `PUT rider/availability`, `GET rider/cod/summary`, `GET rider/earnings`, `GET rider/tasks` declared BEFORE the param routes `GET/POST rider/tasks/:id/*` — mirrors the cart.controller.ts fix pattern.
- **POD validation:** OTP → `/^\d{4}$/` (4-digit, any digits accepted in mock); empty value → `FULFILMENT.INVALID_POD` 422. Photo/signature non-empty enforced by `zPodReq` schema `z.string().min(1)`.
- **COD POD:** sets `payment.collectedByRiderId` + `codCollectedAt`; variance (`codAmountCollected` vs `payment.amount`) is NOT blocking — stored at remittance-reconcile time per §6.
- **Seller earnings accrual:** `gross = qty * unitPrice`, `commission = 0`, `net = gross` (P4 recomputes); `codGated = payment.provider === 'cod'`.
- **Rider earnings accrual:** amount = `rider_task_fee.usd` from platform settings (default 1.5); period = `isoWeek(new Date())`.
- **Notifications:** buyer gets `delivered` (push) + `review_prompt` (in_app) on POD; buyer + warehouse get `delivery_failed` (in_app) on fail.
- **COD summary:** sums `payment.amount` for COD payments where `collectedByRiderId === riderId AND codReconciledAt === null`.
- **`@Idempotent()` on POST /rider/tasks/:id/pod** as required.
- **`updateStatus` event 'out_for_delivery':** idempotent no-op (task status set, no item engine transition — item already `OUT_FOR_DELIVERY` from warehouse dispatch).
- All status changes go through `OrderEngineService.transition()` — no direct `orderItemRepo.update({ itemStatus })`.

---

## Verification

| Check | Result |
|---|---|
| `npm run typecheck` | EXIT 0 |
| `npm test --workspace apps/api` | EXIT 0 — 47/47 tests pass (9 suites) |
| `node scripts/i18n-check.mjs` | EXIT 0 — all 46 ErrorCodes covered FR+EN |
| No stale `TODO(U3)` in payments.service.ts | Confirmed clean |
| No `orderItemRepo.update({itemStatus})` outside engine | Confirmed — only 2 occurrences inside `order-engine.service.ts` |
| Static-before-param route ordering in RiderController | Confirmed — 4 static routes, then 5 param routes |

---

## Notes for architect

1. **`User` interface does not have a `city` field** (only `role`, `status`, `language`, etc. per `user.repository.interface.ts`). Rider auto-assign filters by `riderOnline===true` (mock fixture field) and then city-matches only if a `city` property is found on the user row via `as unknown as Record<string, unknown>` cast. In the mock fixtures, users don't have an explicit `city` — so the city filter is effectively a no-op, meaning all online riders are eligible regardless of city. This means auto-assign will reliably pick `usr_rider2` (riderOnline:true) in tests regardless of seller city. The plan says "city matching is deterministic in mock" — this is consistent with the fixture approach.

2. **`warehouseRepo` in `RiderAssignmentService`** is injected per plan (§8 U3) but unused in U3/U4. It is kept for U5 (WarehouseService will use it via FulfilmentModule exports). This is the plan's intent.

3. **`rider.dto.ts` rider paths added to `api-paths.ts`** — done under U3 commit (paths file touched only once to avoid merge conflict).

4. **`RiderModule` registered in `app.module.ts` in the U3 commit** (app.module.ts was already being touched for NotificationModule/FulfilmentModule/SellerModule). This is correct per the "one file touch" rule — all app.module.ts changes in one commit.
