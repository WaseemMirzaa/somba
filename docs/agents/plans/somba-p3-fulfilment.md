---
slug: somba-p3-fulfilment
project: somba
phase: 3
mode: SCRATCH
title: Fulfilment (backend, mock mode) — seller-ready → rider assign (Δ6) → warehouse → POD → returns (Δ5) → COD reconciliation (Δ2)
owner: architect
status: READY_FOR_BUILD     # FIX ROUND 2 designed 2026-06-08 — 3 MAJOR + 1 MINOR from QA
max_parallel: 1            # backend-only phase → ONE developer, sequential units
qa_cadence: per_module     # P3 is a complete fulfilment surface
fix_round: 2
depends_on: P2 (QA_PASS, feat/somba-build — P2 fix round 1 reconciled)
updated: 2026-06-08
finalize_gate: "CLEARED 2026-06-08. Plan re-read against the live feat/somba-build P2 tree (post fix-round-1) and reconciled — see §0.1 Finalization reconciliation. Status flipped PLANNING → READY_FOR_BUILD. Batch 1 (Bundle A = U1+U2) is the first developer assignment."
---

# Plan — Phase 3 Fulfilment (backend, mock mode)

> **Status note.** FINALIZED. Originally a plan-ahead DRAFT from the committed
> P2 tree (`df7a2f3`); on P2 QA_PASS this plan was re-read against the live
> `feat/somba-build` tree (post P2 fix round 1) and reconciled. See §0.1 for
> exactly what changed. Status is `READY_FOR_BUILD`; build Bundle A first.

---

## 0.1 Finalization reconciliation (df7a2f3 draft → live feat/somba-build P2 tree)

Re-read on 2026-06-08: `payments.service.ts`, `orders.service.ts`,
`cart.service.ts`, `cart.controller.ts`, `state-machine.ts`,
`order-engine.service.ts`, `constants.ts`, `error-codes.ts`, `order.dto.ts`,
`id-prefixes.ts`, `utils/zone.ts`, `payments.module.ts`, `orders.module.ts`.

**What moved since the draft, and how this plan now reflects it:**

1. **COD now commits stock at payment-time.** `payments.service.ts` COD branch
   (lines 84–93) now decrements **both** `reservedQty` AND `stockQty` (same as
   stripe/airtel), not just reserved. **Impact on U2:** the COD-loop refactor
   replaces only the `orderItemRepo.update(item.id,{itemStatus:'AUTO_PROCESSING'})`
   call (line 92) with `transition(item.id,'COD_PLACED',{actorId:buyerId})`;
   the two-field stock-commit side-effect (lines 87–90) is **kept verbatim**.
   The exact before/after is now pinned in U2 below with current line numbers.
   This also confirms decision §1-flow 2.1: `flag-unavailable` must restore
   **both** `stockQty += qty` AND `reservedQty` is already 0 post-commit — so
   restore `stockQty` only (reserved was zeroed at payment). U3 brief updated.

2. **`orders.service.checkout()` already uses the filtered `getCheckoutLines`
   single source** (line 64) AND already hard-fails zones with
   `CHECKOUT.ZONE_UNAVAILABLE` (line 78). The `mockStore.table('zones')`
   shortcut is still present (lines 72–78). **Impact on U2:** the ZONE-repo
   refactor target is unchanged (still must replace the `mockStore.table`
   shortcut), but `resolveZoneId` signature is `(city, commune, zones)` — U2
   must call `resolveZoneId(address.city, address.commune, rows)` with `rows =
   await zoneRepo.findByCity(address.city)`. `checkout()` itself is otherwise
   untouched by U2 (do NOT touch the line source or the zone hard-fail).

3. **P2 error codes `CHECKOUT.COD_DISABLED / EMPTY_CART / ZONE_UNAVAILABLE`
   now exist** in `error-codes.ts` (lines 37–39) + locales. P3 adds only the
   three `FULFILMENT.*` codes (§4.2) — unchanged. `STATE.ILLEGAL_TRANSITION`,
   `RETURN.WINDOW_EXPIRED`, `COD.ALREADY_RECONCILED` confirmed present
   (lines 44, 46, 48).

4. **`promo_redemptions` repo + `REPO.PROMO_REDEMPTION` token + DI all exist**
   (constants.ts line 21; injected in both cart + orders services). The draft
   never assumed otherwise — no change.

5. **`cart.controller.ts` route order** now places `Post('cart/promo')` and
   `Delete('cart/promo')` **before** the `:itemId` param routes (lines 51–64
   precede the `Delete('cart/:itemId')` at line 65) so `promo` is not captured
   as an `:itemId`. **Impact on P3:** the rider/warehouse controllers in U4/U5
   have the same static-vs-param collision risk (`/rider/cod/summary` vs
   `/rider/tasks/:id`; `/warehouse/cod/...` vs `/warehouse/batches/:id`). U4/U5
   briefs updated with an explicit ordering rule (static segments declared
   before param routes within each controller).

6. **`OrderDto` already carries optional `paymentProvider?` / `paymentStatus?`**
   (order.dto.ts lines 33–34). U2 appends `partialDelivery?: boolean` after
   them — confirmed clean, no collision.

7. **`OrderEngineService` is currently repo-less and provided as a LOCAL
   provider in BOTH `payments.module.ts` and `orders.module.ts`** (not global).
   U1 changes its constructor to inject `REPO.ORDER_ITEM` + `REPO.ORDER`.
   `DataSourceModule` is `@Global()` and exports those tokens, so every module
   that lists `OrderEngineService` in `providers` keeps resolving. The engine
   becomes stateless-with-injected-repos, so multiple provider instances are
   safe. **Engine-ownership rule (NEW, pinned in U1/U3):** continue to list
   `OrderEngineService` in the `providers` array of each module that uses it
   (payments, orders, fulfilment, rider, warehouse, admin, finance). Do NOT
   convert it to a global/shared module in P3 — that is a larger refactor out
   of scope. Each module provides its own instance; correctness is unaffected
   because state lives in the repos.

8. **`deriveHeadline` current signature returns `OrderStatus` (a string), not
   `{status,partial}`.** Confirmed `state-machine.ts` lines 17–26 and the thin
   `order-engine.service.ts` wrapper (lines 7–9). Current callers:
   `payments.service.ts` lines 58, 94 and `orders.service.ts` line 182 all
   consume the bare `OrderStatus`. **Impact on U1/U2 (G3):** U1 changes
   `deriveHeadline` to return `{status,partial}`; therefore **all three current
   call sites break and MUST be updated in the same bundle.** Two are removed
   entirely by the U2 `transition()` refactor (payments no longer calls
   `deriveHeadline` — `transition()` recomputes headline); the third
   (`orders.service.toDto` line 182) is rewritten to read `head.status` /
   `head.partial`. The U2 before/after below pins every one of these. No
   `deriveHeadline` call may remain that treats the return as a bare string.

9. **`id-prefixes.ts` confirms every ID_PREFIX the 10 repos need already
   exists** (refund `ref`, codRemittance `codr`, warehouse `wh`, zone `zone`,
   batch `batch`, task `task`, earning `se`, riderEarning `re`, return `ret`,
   notification `ntf`). No id-prefix additions. The 9 missing `REPO.*` tokens
   (everything except `ZONE`, which exists at constants.ts line 23 but is never
   registered as a provider) are added in U1.

**Net effect on units:** no unit added or removed; no batch/bundle reorder.
U2's before/after line refs are now pinned to the live tree (below); U1 picks
up the mandatory `deriveHeadline` caller migration (G3); U3/U4/U5 briefs get
the small clarifications from points 1, 5, 7 above. Endpoint count unchanged
(**29**). Header stays `max_parallel: 1`, `qa_cadence: per_module`.

---

## 0. Carry items folded in from P2 (REQUIRED)

| Carry | Source | How P3 absorbs it |
|---|---|---|
| **G1** — guarded write-side `OrderEngine.transition()` state machine (arch §6.3) is absent; P2 mutates `item_status` with direct `orderItemRepo.update()` calls. | reviews/somba-p2-commerce-core.md finding 1 | **U1 builds `transition()`** as the single guarded write path. **U2 refactors the two existing P2 direct writers** (`payments.service.ts` PAID/AUTO_PROCESSING transitions, `orders.service.ts` sweep CANCELLED transition) to call `transition()`. Every P3 service writes item status **only** via `transition()`. |
| **G3** — partial-delivery headline flag not surfaced. | reviews/somba-p2-commerce-core.md finding 3 | **U1 adds `deriveHeadline()` partial flag**: returns `{ status, partial }`; `OrderDto` gains `partialDelivery: boolean`. Wired through `orders.service.ts.toDto()` in U2. |

---

## 1. Architectural decisions (and reasoning)

1. **One guarded write path for item status.** All `item_status` mutations go
   through `OrderEngineService.transition(itemId, event, ctx)`. No service
   calls `orderItemRepo.update({ itemStatus })` directly after U2. Reasoning:
   P3 introduces ~15 transition events across rider/warehouse/admin actors;
   without a central guard, illegal transitions and missing side-effects
   proliferate. This is the G1 carry and the spine of the whole phase.

2. **Event-based, not target-based, transitions.** `transition()` takes a
   semantic `event` (e.g. `SELLER_READY`, `RIDER_COLLECTED`, `POD_CAPTURED`),
   looks up `(fromStatus, event) → toStatus` in the table, runs the guard,
   applies the status, and returns the new status. The caller never names the
   target state. Reasoning: matches arch §6.3 ("`transition(itemId, event,
   actor, reason?)`"); keeps the table the single source of truth.

3. **Side-effects live in the calling service, not the engine.** `transition()`
   only validates + writes `item_status` (+ writes `cancelReason`/`failReason`
   when the event carries one) + recomputes & persists the order headline.
   Domain side-effects (create pickup task, accrue earnings, set
   `cod_collected_at`, create refund) are performed by the calling service
   **after** a successful `transition()`. Reasoning: keeps the engine
   mode-agnostic and free of repo fan-out beyond order/order-item; avoids a
   god-object; mirrors how P2 payments did capture side-effects in the service.

4. **`seller_earnings` accrual is created in P3 but cleared/paid in P4.** On
   `POD_CAPTURED` (non-COD) we INSERT a `seller_earnings` row with
   `status='pending'` and `commission=0, net=gross` **placeholder** (real
   commission math is Δ4/P4). On COD, accrual is created but gated: only after
   `reconcile()` flips the remittance to `reconciled` do we set the payment
   `captured`. **P3 does NOT compute commission or run the 48h clearance** —
   that is P4. Reasoning: P3's job is to *create the accrual hook at the right
   state edge*; P4 owns the money math. We seed the row now so P4 has data.
   The `gross` = `unitPrice * qty`; `commission`/`net` are recomputed in P4.

5. **ZONE gets a real repository now.** P2 reads zones via
   `mockStore.table('zones')` directly (a shortcut). Δ6 rider auto-assign needs
   queryable zones + the existing `REPO.ZONE` token (already in `constants.ts`).
   **U2 adds `IZoneRepository` + `MockZoneRepository` + registers `REPO.ZONE`**
   and refactors `orders.service.ts` to use it (removes the `mockStore.table`
   shortcut). Reasoning: consistency with every other entity; required for
   `findAvailableRiderForZone`.

6. **New repositories for every fulfilment entity** (warehouse, zone,
   dispatch_batch, delivery_task, cod_remittance, return, refund, rider_earning,
   seller_earning, notification) follow the exact P1/P2 pattern:
   `interfaces/<x>.repository.interface.ts` (entity + `I<X>Repository extends
   IBaseRepository<X>` + any custom finders) → `mock/mock-<x>.repository.ts`
   (`extends MockBaseRepository<X>`, `super(store, '<table>', ID_PREFIX.<x>)`)
   → `data-source.module.ts` provider (`useFactory` mock-vs-SqlStub) + export →
   `REPO.<X>` Symbol in `constants.ts`. No new abstraction is introduced.

7. **NotificationService is a thin in-app recorder in P3.** Real push/SMS/email
   is P11. P3's `NotificationService.notify(userId, type, payload, channel,
   language)` simply INSERTs a `notifications` row (channel `'in_app'`) via a
   new `INotificationRepository`. Mock push/sms/email adapters already exist
   (`integration/mock/*`) but are not wired into a domain; P3 wires the
   in-app record only, and additionally calls the existing `MockPushAdapter`
   for `push` channel events (fire-and-forget, logs). Reasoning: gives the
   chain observable notification rows for QA without faking external delivery.

8. **Rider provisioning + first-password are NOT in P3.** Riders/warehouse
   users already exist in `users.json` with `mustSetPassword=true`;
   `/auth/first-password` already exists from P1. Admin provisioning of new
   riders is a P9 (admin) concern. P3 uses the seeded rider/warehouse users.

9. **Manual rider reassign and admin override are guarded edges.**
   `reassign-rider` (warehouse) reassigns a batch's rider without changing item
   status. `admin override` calls a dedicated `OrderEngineService.override
   (itemId, toStatus, ctx, reason)` that bypasses the guard table, is
   audit-logged, and is the ONLY guard-bypassing path (arch §6.3).

10. **Idempotency on money/state writes.** POD capture, COD collect, reconcile,
    refund, and dispatch carry `@Idempotent()` (the P1 interceptor + header),
    consistent with P2 `/payments`.

---

## 2. Flows affected (exact updated step sequences)

### 2.1 Seller fulfilment (per order item)
1. Order item is `AWAITING_SELLER_CONFIRMATION` (set by P3 U3 fan-out, see 2.2).
2. Seller calls `POST /seller/order-items/:id/ready` →
   `transition(id, 'SELLER_READY')` → `READY_FOR_PICKUP`; service creates a
   `delivery_tasks` pickup row (`type='pickup'`, `orderItemId=id`,
   `status='assigned'` after auto-assign in 2.3, else unassigned); notify buyer
   (`type='item_ready'`, in_app).
3. OR seller calls `POST /seller/order-items/:id/flag-unavailable` →
   `transition(id, 'SELLER_FLAG_UNAVAILABLE', reason)` → item `CANCELLED`;
   service restores stock. **Live-tree fact (P2 fix round 1):** payment commits
   BOTH `reservedQty` and `stockQty` at payment-time, so post-commit the item's
   reserved is already released — restore ONLY `stockQty += qty` (do NOT touch
   `reservedQty`). Variant fetched via `@Inject(REPO.VARIANT)`. Then creates a
   `refunds` row
   (method derived from payment provider: stripe→`stripe`, airtel→`airtel`,
   cod→`manual`), notify buyer (`type='item_cancelled'`). Order headline
   recomputed (may become partial).

### 2.2 Auto-processing → seller fan-out (the missing AUTO_PROCESSING→AWAITING edge)
P2 leaves PAID items at `PAID` and COD items at `AUTO_PROCESSING`. **P3 U3 adds
the fan-out step** that advances items to `AWAITING_SELLER_CONFIRMATION`:
- Triggered by `FulfilmentService.autoProcess(orderId)`, called from payments
  service after capture (U2 wires it) AND from a new endpoint
  `POST /orders/:id/process` is NOT added (internal call only).
- For each non-cancelled item: `transition(id, 'COMMIT_INVENTORY')`
  (`PAID`→`AUTO_PROCESSING`, no-op if already AUTO_PROCESSING for COD) then
  `transition(id, 'NOTIFY_SELLER')` (`AUTO_PROCESSING`→
  `AWAITING_SELLER_CONFIRMATION`); notify each seller (`type='new_order_item'`).

### 2.3 Rider auto-assign (Δ6) + manual reassign
1. On `SELLER_READY`, after creating the pickup task,
   `RiderAssignmentService.autoAssign(task)` runs:
   - Resolve the **pickup zone** from the seller profile city → for pickup we
     assign by **seller city** (zone optional); resolve delivery zone from
     `order.deliveryZoneId`.
   - Find the nearest available rider: filter `users` where `role='rider'`,
     `status='active'`, and rider availability flag = online (see 2.3a), in the
     same `city`. "Nearest" in mock = first online rider in that city ordered
     by `id` asc (deterministic; no geo in mock). If none, leave task
     `status='assigned'` with `riderId=null` and notify warehouse
     (`type='no_rider_available'`).
   - Set `task.riderId`, `task.status='assigned'`, `task.assignedAt=now`;
     `transition(orderItemId, 'RIDER_ASSIGNED')`
     (`READY_FOR_PICKUP`→`RIDER_ASSIGNED`); notify rider (`type='task_assigned'`,
     push).
2. **Manual reassign** (`POST /warehouse/batches/:id/reassign-rider`, Δ6):
   warehouse sets a delivery **batch's** rider; does not change item status;
   audit-logged; notify new rider. (Pickup-task reassign uses the same body but
   targets a task — see endpoint table; we expose batch reassign per arch §5.4.)

### 2.3a Rider availability
`PUT /rider/availability { online: boolean }` writes an in-memory + persisted
flag. **Decision:** store availability on the `users` row via a new column
`rider_online TINYINT(1) DEFAULT 0` (added to schema note + fixture). Mock:
`userRepo.update(riderId, { riderOnline: online })`. Auto-assign reads it.

### 2.4 Rider pickup leg
1. `GET /rider/tasks` → rider's tasks (pickup + delivery), filtered by
   `riderId`, sorted by `sequenceNo asc, createdAt asc`.
2. `POST /rider/tasks/:id/accept` → `task.status='accepted'`; no item
   transition (item already `RIDER_ASSIGNED`).
3. `POST /rider/tasks/:id/status { event: 'collected' }` → pickup task
   `status='collected'`; `transition(orderItemId, 'RIDER_COLLECTED')`
   (`RIDER_ASSIGNED`→`PICKED_UP`); notify buyer (`type='item_picked_up'`).
4. `POST /rider/tasks/:id/status { event: 'at_warehouse' }` → pickup task
   `status='at_warehouse'`; `transition(orderItemId, 'ARRIVE_WAREHOUSE')`
   (`PICKED_UP`→`AT_WAREHOUSE`).

### 2.5 Warehouse receive → sort → batch → dispatch
1. `GET /warehouse/inbound` → items at `AT_WAREHOUSE` (and pickup tasks
   `at_warehouse`) awaiting receive.
2. `POST /warehouse/receive { orderItemId, exception? }`:
   - No exception → marks pickup task `status` stays, item stays `AT_WAREHOUSE`
     but a `received_at` is recorded on the task proof; ready to sort.
   - With exception (`damaged|missing|mismatch`) → `transition(orderItemId,
     'WAREHOUSE_EXCEPTION', reason)` → item `ON_HOLD`; notify admin + seller.
3. `POST /warehouse/sort { orderItemId, batchId? }`:
   `transition(orderItemId, 'SORT')` (`AT_WAREHOUSE`→`SORTED`); if `batchId`
   given, attach delivery task to batch; else create/attach to an open building
   batch for the delivery zone.
4. `POST /warehouse/batches { warehouseId, zoneId, direction? }` → creates a
   `dispatch_batches` row `status='building'`; auto-assigns rider via
   `RiderAssignmentService.autoAssignBatch(batch)` (Δ6, delivery-zone based).
5. `POST /warehouse/batches/:id/dispatch`:
   - For each delivery task in the batch: ensure a delivery task exists
     (`type='delivery'`, `batchId`, `orderItemId`); set `sequenceNo`;
     `transition(orderItemId, 'DISPATCH')` (`SORTED`→`OUT_FOR_DELIVERY`);
   - batch `status='dispatched'`, `dispatchedAt=now`; notify buyers
     (`type='out_for_delivery'`, push).

### 2.6 Rider delivery leg + POD + COD collect
1. `POST /rider/tasks/:id/status { event: 'out_for_delivery' }` (optional;
   already set by dispatch — accepted as idempotent no-op).
2. `POST /rider/tasks/:id/pod` (delivery task) — body carries proof
   (`method: 'otp'|'photo'|'signature'`, plus the proof value, recipient,
   notes) and for COD `codAmountCollected`:
   - Validate proof per method (see §6).
   - For COD item: set `payment.collectedByRiderId=riderId`,
     `payment.codCollectedAt=now` (payment stays `pending_cod`); push the
     amount into the rider's running COD owed.
   - `transition(orderItemId, 'POD_CAPTURED')`
     (`OUT_FOR_DELIVERY`→`DELIVERED`); write `task.proof`,
     `task.status='delivered'`.
   - Create `seller_earnings` accrual row (placeholder, see decision 4).
   - Accrue rider earning: create `rider_earnings` row (flat per-task amount
     from setting, see §3 settings) `status='accrued'`, `period`=ISO week key.
   - Notify buyer (`type='delivered'`, push) + review prompt
     (`type='review_prompt'`, in_app).
3. `POST /rider/tasks/:id/fail` — body `{ reason }`:
   `transition(orderItemId, 'DELIVERY_FAIL', reason)`
   (`OUT_FOR_DELIVERY`→`FAILED_DELIVERY`); `task.status='failed'`,
   `task.attempts += 1`, `task.failReason=reason`; notify buyer + warehouse.
4. `GET /rider/cod/summary` → `{ shiftDate, amountExpected, deliveries: [...] }`
   = sum of `payment.amount` for COD payments where
   `collectedByRiderId=riderId` AND `codReconciledAt IS NULL`.

### 2.7 Failed delivery → reschedule → max attempts
1. `POST /warehouse/returns` is NOT this — reschedule is on the **warehouse**:
   `POST /warehouse/tasks/:id/reschedule`:
   - If `task.attempts < maxAttempts` (setting, default 3):
     `transition(orderItemId, 'RESCHEDULE')` (`FAILED_DELIVERY`→`SORTED`);
     detach from old batch (set `batchId=null`), item re-enters sort queue.
   - If `task.attempts >= maxAttempts`: `transition(orderItemId,
     'MAX_ATTEMPTS')` (`FAILED_DELIVERY`→`ON_HOLD`); notify admin for
     disposition.

### 2.8 Returns (Δ5: 7-day window, platform-paid, per-item)
1. Buyer `POST /returns { orderItemId, reason, description?, photo? }`:
   - Guard: item must be `DELIVERED`; `now <= deliveredAt + window_days` (from
     `returns_policy` setting) else `RETURN.WINDOW_EXPIRED`.
   - `transition(orderItemId, 'RETURN_REQUEST')`
     (`DELIVERED`→`RETURN_REQUESTED`); create `returns` row
     `status='requested'`, `windowExpiresAt = deliveredAt + window_days`.
   - notify admin (`type='return_requested'`).
2. Admin `POST /admin/returns/:id/resolve { decision: 'approve'|'reject',
   reason? }`:
   - approve → return `status='approved'`; (platform arranges return logistics
     — in mock we just mark it); notify buyer.
   - reject → return `status='rejected'`, `adminReason=reason`;
     `transition(orderItemId, 'RETURN_REJECT')` (`RETURN_REQUESTED`→
     `DELIVERED`); notify buyer.
3. Warehouse `POST /warehouse/returns/:id/disposition { disposition:
   're_dispatch'|'return_to_seller'|'dispose', conditionOk: boolean }`
   (intake):
   - `transition(orderItemId, 'RETURN_INTAKE')` (`RETURN_REQUESTED`→`RETURNED`).
   - If `conditionOk` → create `refunds` row (full item amount, method per
     payment provider), `return.status='refunded'`, then
     `transition(orderItemId, 'REFUND')` (`RETURNED`→`REFUNDED`); recompute
     headline (may become `PARTIALLY_REFUNDED` at order level via headline
     rule). notify buyer (`type='refund_issued'`).
   - If not `conditionOk` → `return.status='returned'`, `disposition` set, no
     refund; notify admin.

### 2.9 COD remittance + reconciliation (Δ2) gating accrual
1. Rider end-of-shift: warehouse creates remittance OR rider summary triggers
   it. **Decision:** `POST /warehouse/cod/remittances { riderId, shiftDate }`
   creates a `cod_remittances` row with `amountExpected` = sum of uncollected-
   reconciled COD payments for that rider/shift; `status='pending'`.
2. `GET /warehouse/cod/remittances` → list `pending`/`reconciled`.
3. `POST /warehouse/cod/remittances/:id/reconcile { amountReceived, notes? }`:
   - Guard: remittance `status !== 'reconciled'` else `COD.ALREADY_RECONCILED`.
   - `variance = amountReceived - amountExpected`; `status` =
     `variance === 0 ? 'reconciled' : 'disputed'` — **but accrual gating only
     happens on `reconciled`** (variance≠0 stays disputed, admin handles).
   - On `reconciled`: for each COD payment in the remittance set
     `payment.status='captured'`, `payment.codReconciledAt=now`,
     `payment.codRemittanceId=id`; this is the edge that makes the COD
     `seller_earnings` accrual **eligible** for P4 clearance (we flip the
     accrual row's a flag — see schema note `cod_gated`).
   - audit-logged (`reconcile_cod` capability); notify admin.
4. `GET /admin/cod/remittances` → all remittances (admin read).

---

## 3. Integrations & permissions, settings (exact values)

- **No new platform permissions** at the backend layer; mobile/web permissions
  are arch §7 and are wired in the client phases (P7 rider, P8 warehouse).
- **Integrations:** P3 uses only the existing **mock** adapters
  (`MockPushAdapter`, `MockSmsAdapter`, `MockEmailAdapter`) via the new
  `NotificationService`. No real adapters (P11).
- **New platform_settings rows** (add to `mock-data/platform_settings.json`):
  | settingKey | value | id |
  |---|---|---|
  | `max_delivery_attempts` | `{ "attempts": 3 }` | `set_max_delivery_attempts` |
  | `rider_task_fee` | `{ "usd": 1.50 }` | `set_rider_task_fee` |
  `returns_policy` (`window_days:7`) and `cod_*` already seeded (P2). Read via
  `IPlatformSettingRepository.getByKey()` (exists).

---

## 4. Localisation plan

All FR/EN UI strings for fulfilment screens are owned by the **client phases**
(P7/P8/P9). P3 is backend-only and returns machine codes. P3's localisation
surface is limited to:

### 4.1 Error codes — ALL ALREADY EXIST in contracts + locales
Verified present in `error-codes.ts` and both `locales/{fr,en}/errors.json`:
`STATE.ILLEGAL_TRANSITION`, `RETURN.WINDOW_EXPIRED`, `COD.ALREADY_RECONCILED`,
`ORDER.NOT_FOUND`, `RBAC.FORBIDDEN`, `VALIDATION.FAILED`, `NOT_FOUND`,
`CONFLICT`. **One new error code to add** (see 4.2).

### 4.2 New error code (U1) — add to `packages/contracts/src/error-codes.ts`
ARRAY (append before the closing `] as const;`), AND to both locale files.
- Code: `FULFILMENT.NO_RIDER_AVAILABLE`
- `locales/en/errors.json` → add under a new `"FULFILMENT"` object:
  `"FULFILMENT": { "NO_RIDER_AVAILABLE": "No rider available", "INVALID_POD": "Invalid proof of delivery", "TASK_NOT_YOURS": "Task not assigned to you" }`
- `locales/fr/errors.json` → `"FULFILMENT": { "NO_RIDER_AVAILABLE": "Aucun livreur disponible", "INVALID_POD": "Preuve de livraison invalide", "TASK_NOT_YOURS": "Tâche non assignée à vous" }`
- Add the three codes to the ERROR_CODE array:
  `'FULFILMENT.NO_RIDER_AVAILABLE'`, `'FULFILMENT.INVALID_POD'`,
  `'FULFILMENT.TASK_NOT_YOURS'`.
  (`NO_RIDER_AVAILABLE` is non-fatal — it does not throw; it is the
  notification type. We still register the code for client parity. `INVALID_POD`
  and `TASK_NOT_YOURS` ARE thrown — 422 and 403 respectively.)

### 4.3 Enum labels — order statuses ALL ALREADY EXIST
`locales/{fr,en}/enums.json` already contains every `orderStatus.*` code used
by P3 (FAILED_DELIVERY, RETURN_REQUESTED, RETURNED, REFUNDED,
PARTIALLY_REFUNDED, ON_HOLD, etc.). **No enum additions needed.**

### 4.4 Notification type codes (no UI text in P3)
Notification `type` values are machine codes stored on the `notifications` row;
their FR/EN labels are added in the **notifications namespace by the client
phases**. P3 only writes the codes. The canonical type-code list P3 emits
(document in the build note, do NOT add locale keys):
`new_order_item, item_ready, item_cancelled, item_picked_up, no_rider_available,
task_assigned, out_for_delivery, delivered, review_prompt, delivery_failed,
return_requested, return_resolved, refund_issued, cod_reconciled,
warehouse_exception, max_attempts_hold`.

### 4.5 i18n-keys namespace
`packages/contracts/src/i18n-keys.ts` `I18N_NAMESPACES` currently =
`['common','auth','account','errors','enums','system']`. **No change in P3** —
the `notifications`, `rider`, `warehouse`, `admin` namespaces are added when
their client phases create the locale files. Adding empty namespaces now would
break the i18n completeness test (expects files to exist). Leave untouched.

---

## 5. Entities / tables / repositories touched

### 5.1 New repositories to create (interface + mock + DI + token)
Each follows the exact P2 pattern. Token already-or-newly in `constants.ts`.

| Entity | table | ID_PREFIX | REPO token | custom finders |
|---|---|---|---|---|
| Zone | `zones` | `zone` (exists) | `REPO.ZONE` (exists, register provider) | `findByCity(city)` |
| Warehouse | `warehouses` | `warehouse` (exists) | `REPO.WAREHOUSE` (**add**) | `findByCity(city)` |
| DispatchBatch | `dispatch_batches` | `batch` (exists) | `REPO.DISPATCH_BATCH` (**add**) | `findByStatus(status)` |
| DeliveryTask | `delivery_tasks` | `task` (exists) | `REPO.DELIVERY_TASK` (**add**) | `findByRiderId(id)`, `findByBatchId(id)`, `findByOrderItemId(id)` |
| CodRemittance | `cod_remittances` | `codRemittance` (exists) | `REPO.COD_REMITTANCE` (**add**) | `findByRider(riderId)`, `findByStatus(status)` |
| Return | `returns` | `return` (exists) | `REPO.RETURN` (**add**) | `findByOrderItemId(id)` |
| Refund | `refunds` | `refund` (exists) | `REPO.REFUND` (**add**) | `findByOrderId(id)` |
| RiderEarning | `rider_earnings` | `riderEarning` (exists) | `REPO.RIDER_EARNING` (**add**) | `findByRider(riderId)` |
| SellerEarning | `seller_earnings` | `earning` (exists) | `REPO.SELLER_EARNING` (**add**) | `findBySeller(sellerId)`, `findByOrderItemId(id)` |
| Notification | `notifications` | `notification` (exists) | `REPO.NOTIFICATION` (**add**) | `findByUser(userId)` |

All ID_PREFIX values already exist in `id-prefixes.ts` (verified). The REPO
tokens marked **add** must be appended to the `REPO` object in
`constants.ts` as `Symbol('<NAME>_REPO')`.

### 5.2 Entity TS interfaces (exact shapes — mirror schema §4 arch, camelCased)
Field names are the camelCase of the SQL columns (matching how P2 mapped
`order` → `Order`). Full field lists in the file-by-file section §8.

### 5.3 Schema notes (live-mode, for P10 — documented now, not built)
- `users` add `rider_online TINYINT(1) NOT NULL DEFAULT 0` (rider availability).
- `seller_earnings` add `cod_gated TINYINT(1) NOT NULL DEFAULT 0` — true while a
  COD accrual is awaiting reconciliation; reconcile flips it false → P4 sees it
  eligible. (Document in build note for P10 migration; mock fixture carries the
  field.)
- `delivery_tasks.proof` JSON carries `{ method, value, recipient, notes,
  receivedAt? }`.

### 5.4 Mock-data fixtures to seed (so the chain is demoable + testable)
All currently `[]` on disk. Seed minimal but complete rows. **Exact rows in
§8.** Files:
- `mock-data/warehouses.json` — 1 Kinshasa warehouse `wh_kin`.
- `mock-data/zones.json` — already has `zone_kin_gombe`, `zone_kin_limete`
  (P2). **No change** (keep as-is; do not overwrite).
- `mock-data/users.json` — **add** `riderOnline: false` to `usr_rider1`; add a
  2nd Kinshasa rider `usr_rider2` (role rider, active, `riderOnline:true`,
  mustSetPassword true) so auto-assign is deterministic + testable.
- `mock-data/delivery_tasks.json`, `dispatch_batches.json`,
  `cod_remittances.json`, `returns.json`, `refunds.json`,
  `rider_earnings.json`, `seller_earnings.json`, `notifications.json` — leave
  `[]` (created at runtime by the flow); the contract test drives a full chain
  that populates them.
- `mock-data/platform_settings.json` — **add** the two rows from §3.

---

## 6. Error & edge handling (per operation)

| Operation | Failure / edge | Handling |
|---|---|---|
| `transition()` | `(from,event)` not in table | throw `AppError('STATE.ILLEGAL_TRANSITION', 409)` |
| `transition()` | item not found | `AppError('ORDER.NOT_FOUND', 404)` |
| seller ready / flag | item not in `AWAITING_SELLER_CONFIRMATION` | `STATE.ILLEGAL_TRANSITION` |
| seller ready / flag | item's seller ≠ caller | `AppError('RBAC.FORBIDDEN', 403)` |
| rider accept/status/pod/fail | task.riderId ≠ caller | `AppError('FULFILMENT.TASK_NOT_YOURS', 403)` |
| rider pod | method `otp` but value ≠ stored otp / method `photo`\|`signature` but value empty | `AppError('FULFILMENT.INVALID_POD', 422)`. (Mock OTP: any 4-digit string accepted; empty → invalid.) |
| rider pod COD | `codAmountCollected` ≠ `payment.amount` | record `variance` later at remittance; do NOT block POD. Accept and store collected amount. |
| warehouse reconcile | remittance already `reconciled` | `AppError('COD.ALREADY_RECONCILED', 409)` |
| returns request | item not `DELIVERED` | `STATE.ILLEGAL_TRANSITION` |
| returns request | past 7-day window | `AppError('RETURN.WINDOW_EXPIRED', 422)` |
| returns request | duplicate open return for item | `AppError('CONFLICT', 409)` |
| reschedule | attempts ≥ max | route to `MAX_ATTEMPTS` (ON_HOLD), not an error |
| auto-assign | no online rider in city | non-fatal: task stays unassigned, emit `no_rider_available` notification |
| any admin override | always allowed (super_admin/capability), audit-logged | `OrderEngineService.override()` bypass |
| every write endpoint | RBAC role/capability | RolesGuard throws `RBAC.FORBIDDEN` |

Validation: every request body/param validated by a zod schema via `ZBody`/
`ZParam` (P1 pattern). Enum fields use `z.enum([...])` with the exact code
values in this plan.

---

## 7. Endpoint catalogue (HTTP method, path, request zod DTO, response DTO, RBAC, error codes)

All new DTO zod schemas + response interfaces go in new contract files
(`packages/contracts/src/dto/fulfilment.dto.ts`, `rider.dto.ts`,
`warehouse.dto.ts`, `return.dto.ts`, `seller-fulfilment.dto.ts`) and are
exported from `index.ts`. Paths added to `api-paths.ts` under new keys.
Response envelope is applied globally (controllers return raw payload).

### 7.1 Seller (role `seller`, capability `confirm_ready`)
| Method | Path | Req DTO (zod) | Response | RBAC | Errors |
|---|---|---|---|---|---|
| POST | `/seller/order-items/:id/ready` | param `{id:string}` | `OrderItemDto` | `@Roles('seller')` | STATE.ILLEGAL_TRANSITION, RBAC.FORBIDDEN, ORDER.NOT_FOUND |
| POST | `/seller/order-items/:id/flag-unavailable` | param `{id}`; body `zFlagUnavailableReq = { reason: z.string().min(3).max(120) }` | `OrderItemDto` | `@Roles('seller')` | same |

### 7.2 Rider (role `rider`, capability `fulfil_tasks`)
| Method | Path | Req DTO | Response | RBAC | Errors |
|---|---|---|---|---|---|
| PUT | `/rider/availability` | `zAvailabilityReq = { online: z.boolean() }` | `{ online: boolean }` | `@Roles('rider')` | — |
| GET | `/rider/tasks` | query `{ status?: z.enum([...taskStatus]) }` | `RiderTaskDto[]` | `@Roles('rider')` | — |
| GET | `/rider/tasks/:id` | param `{id}` | `RiderTaskDto` | `@Roles('rider')` | NOT_FOUND, FULFILMENT.TASK_NOT_YOURS |
| POST | `/rider/tasks/:id/accept` | param `{id}` | `RiderTaskDto` | `@Roles('rider')` | TASK_NOT_YOURS, CONFLICT |
| POST | `/rider/tasks/:id/status` | body `zTaskStatusReq = { event: z.enum(['collected','at_warehouse','out_for_delivery']) }` | `RiderTaskDto` | `@Roles('rider')` | STATE.ILLEGAL_TRANSITION, TASK_NOT_YOURS |
| POST | `/rider/tasks/:id/pod` | `zPodReq = { method: z.enum(['otp','photo','signature']), value: z.string().min(1), recipient: z.string().min(1), notes: z.string().max(255).optional(), codAmountCollected: z.number().nonnegative().optional() }` | `RiderTaskDto` (`@Idempotent()`) | `@Roles('rider')` | INVALID_POD, STATE.ILLEGAL_TRANSITION, TASK_NOT_YOURS |
| POST | `/rider/tasks/:id/fail` | `zTaskFailReq = { reason: z.string().min(3).max(120) }` | `RiderTaskDto` | `@Roles('rider')` | STATE.ILLEGAL_TRANSITION, TASK_NOT_YOURS |
| GET | `/rider/cod/summary` | — | `CodSummaryDto` | `@Roles('rider')` | — |
| GET | `/rider/earnings` | query `{ period?: string }` | `RiderEarningsDto` | `@Roles('rider')` | — |

> `/rider/earnings` is a thin read in P3 (lists `rider_earnings` rows + total);
> the weekly-period aggregation is P4. Included here because POD accrues rows.

### 7.3 Warehouse (role `warehouse`, capabilities `warehouse_ops`, `reconcile_cod`)
| Method | Path | Req DTO | Response | RBAC | Errors |
|---|---|---|---|---|---|
| GET | `/warehouse/inbound` | query `{ page?,limit? }` | `InboundItemDto[]` (paginated) | `@Roles('warehouse')` | — |
| POST | `/warehouse/receive` | `zReceiveReq = { orderItemId: z.string().min(1), exception: z.enum(['damaged','missing','mismatch']).optional(), notes: z.string().max(255).optional() }` | `OrderItemDto` | `@Capabilities('warehouse_ops')` | STATE.ILLEGAL_TRANSITION |
| POST | `/warehouse/sort` | `zSortReq = { orderItemId: z.string().min(1), batchId: z.string().optional() }` | `OrderItemDto` | `@Capabilities('warehouse_ops')` | STATE.ILLEGAL_TRANSITION |
| POST | `/warehouse/batches` | `zCreateBatchReq = { warehouseId: z.string().min(1), zoneId: z.string().min(1), direction: z.string().max(80).optional() }` | `DispatchBatchDto` | `@Capabilities('warehouse_ops')` | NOT_FOUND |
| POST | `/warehouse/batches/:id/dispatch` | param `{id}` (`@Idempotent()`) | `DispatchBatchDto` | `@Capabilities('warehouse_ops')` | STATE.ILLEGAL_TRANSITION, CONFLICT |
| POST | `/warehouse/batches/:id/reassign-rider` | `zReassignReq = { riderId: z.string().min(1) }` | `DispatchBatchDto` | `@Capabilities('warehouse_ops')` `@Audit('reassign_rider','dispatch_batch')` | NOT_FOUND |
| POST | `/warehouse/tasks/:id/reschedule` | param `{id}` | `RiderTaskDto` | `@Capabilities('warehouse_ops')` | STATE.ILLEGAL_TRANSITION |
| GET | `/warehouse/returns` | query `{ page?,limit? }` | `ReturnDto[]` | `@Roles('warehouse')` | — |
| POST | `/warehouse/returns/:id/disposition` | `zDispositionReq = { disposition: z.enum(['re_dispatch','return_to_seller','dispose']), conditionOk: z.boolean() }` | `ReturnDto` | `@Capabilities('warehouse_ops')` `@Audit('return_intake','return')` | STATE.ILLEGAL_TRANSITION, NOT_FOUND |
| GET | `/warehouse/dashboard` | — | `WarehouseDashboardDto` | `@Roles('warehouse')` | — |
| GET | `/warehouse/cod/remittances` | query `{ status? }` | `CodRemittanceDto[]` | `@Capabilities('reconcile_cod')` | — |
| POST | `/warehouse/cod/remittances` | `zCreateRemittanceReq = { riderId: z.string().min(1), shiftDate: z.string() }` | `CodRemittanceDto` | `@Capabilities('reconcile_cod')` | NOT_FOUND |
| POST | `/warehouse/cod/remittances/:id/reconcile` | `zReconcileReq = { amountReceived: z.number().nonnegative(), notes: z.string().max(255).optional() }` (`@Idempotent()`) `@Audit('reconcile_cod','cod_remittance')` | `CodRemittanceDto` | `@Capabilities('reconcile_cod')` | COD.ALREADY_RECONCILED, NOT_FOUND |

### 7.4 Buyer returns + Admin returns/override/cod
| Method | Path | Req DTO | Response | RBAC | Errors |
|---|---|---|---|---|---|
| POST | `/returns` | `zReturnReq = { orderItemId: z.string().min(1), reason: z.enum(['defective','wrong_item','not_as_described','other']), description: z.string().max(500).optional(), photo: z.string().optional() }` | `ReturnDto` | `@Roles('buyer')` | RETURN.WINDOW_EXPIRED, STATE.ILLEGAL_TRANSITION, CONFLICT, ORDER.NOT_FOUND |
| GET | `/returns/:id` | param `{id}` | `ReturnDto` | `@Roles('buyer')` | NOT_FOUND |
| POST | `/admin/returns/:id/resolve` | `zResolveReturnReq = { decision: z.enum(['approve','reject']), reason: z.string().max(255).optional() }` `@Audit('resolve_return','return')` | `ReturnDto` | `@Capabilities('authorise_refund')` | NOT_FOUND, STATE.ILLEGAL_TRANSITION |
| GET | `/admin/returns` | query `{ status?,page?,limit? }` | `ReturnDto[]` | `@Capabilities('authorise_refund')` | — |
| POST | `/admin/orders/:id/override` | `zOverrideReq = { orderItemId: z.string().min(1), toStatus: z.enum([...ORDER_STATUS]), reason: z.string().min(3).max(255) }` `@Audit('order_override','order_item')` | `OrderDto` | `@Capabilities('manual_order_override')` | NOT_FOUND |
| GET | `/admin/cod/remittances` | query `{ status?,page?,limit? }` | `CodRemittanceDto[]` | `@Capabilities('reconcile_cod')` | — |

**Total new endpoints: 29.**

---

## 8. File-by-file change list

> Conventions: every new repo interface mirrors §5; every mock repo extends
> `MockBaseRepository`. Every service injects repos via `@Inject(REPO.X)`.
> Every controller uses `@SkipThrottle({ auth: true, otp: true })`,
> `@CurrentUser()`, `@ZBody`/`@ZParam`, `@RequestLocale()` where prose is
> returned. New modules registered in `app.module.ts` imports array.

### U1 — Engine: guarded `transition()` + headline partial flag + error codes
**Files:**
- `apps/api/src/engine/state-machine.ts` (rewrite):
  - Keep `ORDINAL` map. Change `deriveHeadline` to return
    `{ status: OrderStatus; partial: boolean }`. `partial` = true when headline
    is `OUT_FOR_DELIVERY` (or `DELIVERED`) AND not all items share that status
    (mixed-progress order). Exact rule: `partial = (status === 'DELIVERED' &&
    !all DELIVERED-equivalent) || (status === 'OUT_FOR_DELIVERY' && items vary)`.
    Precise: compute as before; `partial = activeStatuses.size > 1 &&
    (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED' ||
    status === 'PARTIALLY_REFUNDED')`.
  - Add `export const TRANSITIONS: Record<string, Record<string, OrderStatus>>`
    keyed `[fromStatus][event] = toStatus`, encoding arch §6.3 + the P3 events.
    Exact table (every cell):
    ```
    PENDING_PAYMENT:            { PAYMENT_CAPTURED: PAID, PAYMENT_FAILED: CANCELLED, TTL_EXPIRE: CANCELLED, COD_PLACED: AUTO_PROCESSING }
    PAID:                       { COMMIT_INVENTORY: AUTO_PROCESSING, OOS_AT_COMMIT: CANCELLED }
    AUTO_PROCESSING:            { NOTIFY_SELLER: AWAITING_SELLER_CONFIRMATION }
    AWAITING_SELLER_CONFIRMATION:{ SELLER_READY: READY_FOR_PICKUP, SELLER_FLAG_UNAVAILABLE: CANCELLED, SLA_NO_RESPONSE: ON_HOLD }
    READY_FOR_PICKUP:           { RIDER_ASSIGNED: RIDER_ASSIGNED }
    RIDER_ASSIGNED:             { RIDER_COLLECTED: PICKED_UP }
    PICKED_UP:                  { ARRIVE_WAREHOUSE: AT_WAREHOUSE }
    AT_WAREHOUSE:               { SORT: SORTED, WAREHOUSE_EXCEPTION: ON_HOLD }
    SORTED:                     { DISPATCH: OUT_FOR_DELIVERY }
    OUT_FOR_DELIVERY:           { POD_CAPTURED: DELIVERED, DELIVERY_FAIL: FAILED_DELIVERY }
    FAILED_DELIVERY:            { RESCHEDULE: SORTED, MAX_ATTEMPTS: ON_HOLD }
    DELIVERED:                  { RETURN_REQUEST: RETURN_REQUESTED }
    RETURN_REQUESTED:           { RETURN_INTAKE: RETURNED, RETURN_REJECT: DELIVERED }
    RETURNED:                   { REFUND: REFUNDED }
    ON_HOLD:                    { RESCHEDULE: SORTED }   // admin can re-release a held item
    ```
- `apps/api/src/engine/order-engine.service.ts` (rewrite):
  - Inject `@Inject(REPO.ORDER_ITEM)` and `@Inject(REPO.ORDER)`.
  - `async transition(itemId: string, event: string, ctx: { actorId: string|null }, extra?: { cancelReason?: string; failReason?: string }): Promise<OrderItem>`:
    1. `const item = await orderItemRepo.findById(itemId); if (!item) throw AppError('ORDER.NOT_FOUND',404)`.
    2. `const to = TRANSITIONS[item.itemStatus]?.[event]; if (!to) throw AppError('STATE.ILLEGAL_TRANSITION',409)`.
    3. `const patch: Partial<OrderItem> = { itemStatus: to }; if (extra?.cancelReason) patch.cancelReason = extra.cancelReason;`
       (failReason is on the task, not the item — do NOT put on item).
    4. `const updated = await orderItemRepo.update(itemId, patch)`.
    5. `await this.recomputeHeadline(item.orderId)`; return `updated`.
  - `async override(itemId, toStatus: OrderStatus, ctx, reason): Promise<OrderItem>`
    — no table lookup; `orderItemRepo.update(itemId,{itemStatus:toStatus})`;
    recompute headline; return. (Audit done by `@Audit()` on the controller.)
  - `private async recomputeHeadline(orderId)`: read items, call
    `deriveHeadline`, `orderRepo.update(orderId, { status: head.status })`.
  - `deriveHeadline(statuses)` now returns `{ status: OrderStatus; partial:
    boolean }` (NOT a bare string). **This is a breaking signature change for
    the three live P2 call sites** — they MUST be migrated in this same bundle
    (Bundle A): `payments.service.ts` lines 58 & 94 (both DELETED by the U2
    `transition()` refactor — payments no longer calls `deriveHeadline`) and
    `orders.service.ts` line 182 (rewritten in U2 to read `head.status` /
    `head.partial`). After Bundle A there must be **zero** call sites treating
    `deriveHeadline`'s return as a string. Do NOT add a backward-compat string
    overload — migrate the callers (cleaner, and U2 removes two of the three
    anyway).
- `apps/api/src/engine/order-engine.service.spec` is NOT here; tests in U8.
- `packages/contracts/src/error-codes.ts`: append the three
  `FULFILMENT.*` codes (§4.2).
- `locales/en/errors.json` + `locales/fr/errors.json`: add `FULFILMENT`
  object (§4.2 exact strings).
- `apps/api/src/config/constants.ts`: append the 9 new `REPO.*` tokens (§5.1).

**Contracts exposed:** `TRANSITIONS`, `deriveHeadline(): {status,partial}`,
`OrderEngineService.transition()`, `.override()`, `.recomputeHeadline()`.

> **Caller-migration note (G3, executed in U2 same bundle):** the
> `deriveHeadline` signature change breaks the three live call sites
> (`payments.service.ts` lines 58, 94; `orders.service.ts` line 182). They are
> migrated as part of U2's P2-writer refactor (two are deleted, one rewritten)
> — see U2. U1 must not leave a compiling-but-wrong shim; the bundle compiles
> only after U2 finishes the migration. Build both before running the suite.

### U2 — Repositories + ZONE refactor + P2 writer refactor (G1/G3 backfill)
**Files (new repo interfaces — 10):** under
`apps/api/src/datasource/interfaces/`:
`zone.repository.interface.ts`, `warehouse.repository.interface.ts`,
`dispatch-batch.repository.interface.ts`, `delivery-task.repository.interface.ts`,
`cod-remittance.repository.interface.ts`, `return.repository.interface.ts`,
`refund.repository.interface.ts`, `rider-earning.repository.interface.ts`,
`seller-earning.repository.interface.ts`, `notification.repository.interface.ts`.
Each defines the entity interface (camelCase of §4 columns) + `I<X>Repository
extends IBaseRepository<X>` + the custom finders from §5.1. Exact entity fields:
- **Zone**: id, city, name, bounds(unknown|null), createdAt.
- **Warehouse**: id, name, city, createdAt.
- **DispatchBatch**: id, warehouseId, zoneId|null, direction|null, riderId|null,
  status, createdAt, dispatchedAt|null.
- **DeliveryTask**: id, type('pickup'|'delivery'), orderItemId|null, batchId|null,
  riderId|null, status, sequenceNo|null, proof(Record|null), failReason|null,
  attempts, assignedAt|null, createdAt.
- **CodRemittance**: id, riderId, warehouseId, shiftDate, amountExpected,
  amountReceived|null, variance|null, status, reconciledBy|null,
  reconciledAt|null, notes|null, createdAt.
- **Return**: id, orderId, orderItemId, reason, description|null, photo|null,
  status, disposition|null, adminReason|null, windowExpiresAt, createdAt.
- **Refund**: id, orderId, orderItemId|null, amount, reason|null, method,
  status, processedAt|null, createdAt.
- **RiderEarning**: id, riderId, taskId, amount, status, period, createdAt.
- **SellerEarning**: id, sellerId, orderItemId, gross, commission, net, status,
  codGated(boolean), clearedAt|null, payoutId|null, createdAt.
- **Notification**: id, userId, type, payload(Record|null), channel, language,
  readAt|null, createdAt.

**Files (new mock repos — 10):** under `apps/api/src/datasource/mock/`,
`mock-<x>.repository.ts`, each `extends MockBaseRepository<X> implements
I<X>Repository`, `super(store,'<table>',ID_PREFIX.<x>)`, implementing finders
via `findMany`/`findOne` (mirror `mock-order.repository.ts`).

**File (DI):** `apps/api/src/datasource/data-source.module.ts` — add 10
provider blocks (mock-vs-`SqlStubRepository('<table>')`) + add all 10 tokens to
`exports`. Also add the **ZONE** provider (token exists, never registered).

**File (P2 writer refactor — G1):** `apps/api/src/domains/payments/payments.service.ts`
(live line refs as of feat/somba-build, post P2 fix round 1):
- `OrderEngineService` is already injected (constructor line 18). U1 has given
  it `transition()`; this file now uses it.
- **Stripe/airtel branch (current lines 46–63):**
  - BEFORE (line 55): `await this.orderItemRepo.update(item.id, { itemStatus: 'PAID' } as never);`
    AFTER: `await this.orderEngine.transition(item.id, 'PAYMENT_CAPTURED', { actorId: buyerId });`
  - KEEP the variant stock decrement (lines 50–53) verbatim (reservedQty AND
    stockQty) — engine never touches stock.
  - DELETE the manual headline block (current lines 57–58:
    `const statuses = items.map(...)` + `const headline = this.orderEngine.deriveHeadline(statuses)`)
    — `transition()` recomputes the headline per item.
  - The `orderRepo.update(order.id, {...})` (current lines 59–63) keeps
    `paymentId` + `reservationExpiresAt: null` but DROP the `status: headline`
    field (headline now owned by `transition()`). The `toDto` return at line 65
    changes from `this.toDto(payment, headline)` to read the freshly-recomputed
    order status: `const fresh = await this.orderRepo.findById(order.id); return this.toDto(payment, fresh!.status);`
- **COD branch (current lines 68–101):**
  - BEFORE (line 92): `await this.orderItemRepo.update(item.id, { itemStatus: 'AUTO_PROCESSING' } as never);`
    AFTER: `await this.orderEngine.transition(item.id, 'COD_PLACED', { actorId: buyerId });`
  - KEEP the COD variant stock-commit (current lines 87–90: reservedQty AND
    stockQty decrement) verbatim — this is the P2-fix behaviour (COD commits
    stock at payment-time), NOT to be reverted.
  - DELETE the manual headline (current line 94). Adjust the `orderRepo.update`
    (lines 95–99) and `toDto` return (line 101) exactly as the stripe branch.
- **Auto-process fan-out:** after the per-item transitions in BOTH branches
  (stripe/airtel AND cod), and after the order update, call
  `await this.fulfilment.autoProcess(order.id);` to advance items to
  `AWAITING_SELLER_CONFIRMATION` (U3). Inject `FulfilmentService` via
  constructor (`private readonly fulfilment: FulfilmentService`). The `toDto`
  return must run AFTER autoProcess so the returned order status reflects the
  fan-out: re-read order status for the response in both branches.
  **Module wiring:** `payments.module.ts` (current: providers
  `[PaymentsService, OrderEngineService]`) → add `imports: [FulfilmentModule]`
  and import `FulfilmentModule` from `'../fulfilment/fulfilment.module'`. Keep
  `OrderEngineService` in `providers` (engine-ownership rule §0.1-7).
- **Idempotency guard at top (lines 26–29):** the early-return
  `if (existing && existing.status === 'captured') return this.toDto(existing, order.status);`
  stays unchanged.

- **File:** `apps/api/src/domains/orders/orders.service.ts` (live line refs):
  - `sweepExpiredReservations` — BEFORE (current line 226):
    `await this.orderItemRepo.update(item.id, { itemStatus: 'CANCELLED' } as never);`
    AFTER: `await this.orderEngine.transition(item.id, 'TTL_EXPIRE', { actorId: null });`
    KEEP the reservedQty restore (lines 222–224). DELETE the order-level
    `orderRepo.update(order.id, { status: 'CANCELLED' })` (current line 228) —
    `transition()` recomputes the headline (all-cancelled → CANCELLED).
  - `toDto` (current lines 178–206): change line 182 from
    `const headline = this.orderEngine.deriveHeadline(items.map((i) => i.itemStatus));`
    to `const head = this.orderEngine.deriveHeadline(items.map((i) => i.itemStatus)); // returns { status, partial }`.
    Replace `headline` with `head.status` at the compare/persist (lines 183–185)
    and at the returned `status:` field (line 188). ADD `partialDelivery: head.partial,`
    to the returned `OrderDto` (after `currency` / alongside the existing
    optional fields).
  - **ZONE-repo refactor (checkout, current lines 72–78):** replace
    ```
    const zones = Array.from(this.mockStore.table('zones').values()) as {...}[];
    const zoneId = address.zoneId ?? resolveZoneId(address.city, address.commune, zones);
    ```
    with
    ```
    const zoneRows = await this.zoneRepo.findByCity(address.city);
    const zoneId = address.zoneId ?? resolveZoneId(address.city, address.commune, zoneRows);
    ```
    `resolveZoneId(city, commune, zones)` signature is unchanged (utils/zone.ts)
    — pass `address.commune` as today. KEEP the zone hard-fail at line 78
    (`if (!zoneId) throw new AppError('CHECKOUT.ZONE_UNAVAILABLE', 422)`).
    Inject `@Inject(REPO.ZONE) private readonly zoneRepo: IZoneRepository`
    (constructor). REMOVE the `MockStore` injection (current line 39) and its
    import (line 18). Do NOT touch `getCheckoutLines` usage (line 64) or the
    EMPTY_CART guards (lines 62–65) — those are the P2-fix behaviour.
  - `orders.module.ts`: keep `OrderEngineService` in providers
    (engine-ownership rule). No new module import needed (DataSourceModule is
    `@Global()`, supplies `REPO.ZONE`).
- **File:** `packages/contracts/src/dto/order.dto.ts`: add
  `partialDelivery?: boolean;` to `OrderDto` (after the existing optional
  `paymentProvider?` / `paymentStatus?` fields at lines 33–34).

**Contracts exposed:** all 10 `I<X>Repository` + entity interfaces; `REPO.ZONE`
now resolvable. P2 services now route status writes through `transition()`.

### U3 — Fulfilment domain: engine fan-out, seller-ready/flag, NotificationService
**Files (new):**
- `apps/api/src/domains/notifications/notification.service.ts`:
  `@Injectable() NotificationService` injecting `@Inject(REPO.NOTIFICATION)` +
  `@Inject(INTEGRATION.PUSH)`. Method `async notify(userId, type, payload,
  channel: 'in_app'|'push'|'email'|'sms', language: 'fr'|'en'='fr')`: create a
  `notifications` row; if `channel==='push'` also call the mock push adapter
  (fire-and-forget, catch+log). Helper `notifyMany(userIds,...)`.
- `apps/api/src/domains/notifications/notification.module.ts` (exports
  `NotificationService`; `@Global()` NOT needed — import where used).
- `apps/api/src/domains/fulfilment/fulfilment.service.ts`:
  - `autoProcess(orderId)` — §2.2.
  - inject ORDER_ITEM, PRODUCT(for sellerId resolution — order_items already
    carry sellerId), NotificationService, OrderEngineService.
- `apps/api/src/domains/fulfilment/rider-assignment.service.ts`:
  - `autoAssign(task)` (pickup, by seller city) + `autoAssignBatch(batch)`
    (delivery, by zone→city) — §2.3. inject USER, DELIVERY_TASK,
    DISPATCH_BATCH, ZONE, WAREHOUSE, NotificationService, OrderEngineService.
    "available rider" = `userRepo.findMany({role:'rider',status:'active'})`
    filtered `riderOnline===true` and city match, sorted by id asc, first.
- `apps/api/src/domains/seller/seller.service.ts` (fulfilment slice only):
  `markReady(sellerUserId, orderItemId)` + `flagUnavailable(sellerUserId,
  orderItemId, reason)` — §2.1. inject ORDER_ITEM, VARIANT, PAYMENT, REFUND,
  ORDER, DELIVERY_TASK, OrderEngineService, RiderAssignmentService,
  NotificationService.
- `apps/api/src/domains/seller/seller.controller.ts`: the 2 seller endpoints
  (§7.1).
- `apps/api/src/domains/seller/seller.module.ts`.
- `apps/api/src/domains/fulfilment/fulfilment.module.ts` (providers:
  FulfilmentService, RiderAssignmentService; imports NotificationModule;
  exports both services + module). `OrderEngineService` provided here too.
- **Contracts:** `packages/contracts/src/dto/seller-fulfilment.dto.ts`
  (`zFlagUnavailableReq`), export from index; add seller paths to `api-paths.ts`.
- Register `SellerModule`, `FulfilmentModule`, `NotificationModule` in
  `app.module.ts`.

### U4 — Rider domain (tasks, status, POD, COD collect, availability, summary, earnings)
**Files (new):**
- `apps/api/src/domains/rider/rider.service.ts`:
  `setAvailability`, `listTasks`, `getTask`, `acceptTask`, `updateStatus`,
  `capturePod`, `failTask`, `codSummary`, `earnings` (§2.4, §2.6). inject USER,
  DELIVERY_TASK, ORDER_ITEM, PAYMENT, SELLER_EARNING, RIDER_EARNING, ORDER,
  PLATFORM_SETTING, OrderEngineService, NotificationService.
  - POD: validate proof (§6); COD set payment.codCollectedAt/collectedByRiderId;
    `transition('POD_CAPTURED')`; create seller_earnings accrual (gross only,
    commission 0, net=gross, status 'pending', `codGated = payment.provider===
    'cod'`); create rider_earnings (amount = `rider_task_fee` setting,
    period = ISO-week key `isoWeek(now)` helper); notify buyer.
  - codSummary: sum payments where collectedByRiderId===riderId &&
    codReconciledAt===null.
- `apps/api/src/domains/rider/rider.controller.ts` (§7.2, 9 endpoints).
  **Route-ordering rule (mirrors cart.controller.ts P2 fix):** declare static
  segments BEFORE param routes so static paths are not captured as `:id`.
  Required order in this controller: `PUT rider/availability`,
  `GET rider/cod/summary`, `GET rider/earnings`, `GET rider/tasks`, THEN the
  param routes `GET rider/tasks/:id`, `POST rider/tasks/:id/accept`,
  `POST rider/tasks/:id/status`, `POST rider/tasks/:id/pod`,
  `POST rider/tasks/:id/fail`.
- `apps/api/src/domains/rider/rider.module.ts`.
- **Contracts:** `packages/contracts/src/dto/rider.dto.ts`
  (`zAvailabilityReq`, `zTaskStatusReq`, `zPodReq`, `zTaskFailReq`,
  `RiderTaskDto`, `CodSummaryDto`, `RiderEarningsDto`, `TASK_STATUS` enum
  const array `['assigned','accepted','collected','at_warehouse',
  'out_for_delivery','delivered','failed']`). export from index; add rider
  paths to `api-paths.ts`.
- **Util:** `apps/api/src/utils/iso-week.ts` — `isoWeek(d: Date): string`
  returning `YYYY-Www` (the rider_earnings.period key).
- Register `RiderModule` in `app.module.ts`.

### U5 — Warehouse domain (inbound, receive, sort, batch, dispatch, reassign, reschedule, dashboard)
**Files (new):**
- `apps/api/src/domains/warehouse/warehouse.service.ts`:
  `inbound`, `receive`, `sort`, `createBatch`, `dispatch`, `reassignRider`,
  `reschedule`, `dashboard` (§2.5, §2.7). inject ORDER_ITEM, DELIVERY_TASK,
  DISPATCH_BATCH, WAREHOUSE, ZONE, PLATFORM_SETTING, OrderEngineService,
  RiderAssignmentService, NotificationService.
- `apps/api/src/domains/warehouse/warehouse.controller.ts` (§7.3 minus the
  cod + returns rows — those in U6/U7). Includes inbound, receive, sort,
  batches (create/dispatch/reassign), tasks/reschedule, dashboard.
  **Route-ordering rule (mirrors cart.controller.ts P2 fix):** declare static
  segments before param routes. Required order: `GET warehouse/inbound`,
  `GET warehouse/dashboard`, `POST warehouse/receive`, `POST warehouse/sort`,
  `POST warehouse/batches` (static), THEN param batch routes
  `POST warehouse/batches/:id/dispatch`,
  `POST warehouse/batches/:id/reassign-rider`,
  `POST warehouse/tasks/:id/reschedule`. (U6/U7 append the
  `warehouse/returns*` and `warehouse/cod/*` routes onto this same controller;
  cod/returns static collection routes precede any `:id` route in their group.)
- `apps/api/src/domains/warehouse/warehouse.module.ts`.
- **Contracts:** `packages/contracts/src/dto/warehouse.dto.ts`
  (`zReceiveReq`, `zSortReq`, `zCreateBatchReq`, `zReassignReq`,
  `InboundItemDto`, `DispatchBatchDto`, `RiderTaskDto` reused from rider.dto,
  `WarehouseDashboardDto`). export; add warehouse paths to `api-paths.ts`.
- Register `WarehouseModule` in `app.module.ts`.

### U6 — Returns domain (buyer request, admin resolve, warehouse disposition, refunds)
**Files (new):**
- `apps/api/src/domains/fulfilment/return.service.ts`:
  `requestReturn(buyerId, dto)`, `getReturn(buyerId, id)`,
  `adminResolve(actorId, id, dto)`, `warehouseDisposition(actorId, id, dto)`
  (§2.8). inject RETURN, REFUND, ORDER_ITEM, ORDER, PAYMENT, PLATFORM_SETTING,
  OrderEngineService, NotificationService.
- `apps/api/src/domains/fulfilment/return.controller.ts` — buyer `/returns`,
  `/returns/:id`.
- Returns admin + warehouse endpoints (§7.4 + §7.3 returns rows): place admin
  return endpoints in a new `apps/api/src/domains/admin/admin.controller.ts` +
  `admin.service.ts` (admin slice: `resolveReturn`, `listReturns`,
  `overrideOrder`, `listCodRemittances`) and the warehouse returns endpoints
  (`GET /warehouse/returns`, `POST /warehouse/returns/:id/disposition`) on the
  **WarehouseController** (call `ReturnService.warehouseDisposition`). Add
  `admin.module.ts`. Register `AdminModule` in `app.module.ts`; add
  `ReturnService` to both `FulfilmentModule` providers and ensure
  Warehouse/Admin modules import `FulfilmentModule`.
- **Contracts:** `packages/contracts/src/dto/return.dto.ts`
  (`zReturnReq`, `zResolveReturnReq`, `zDispositionReq`, `zOverrideReq`,
  `ReturnDto`, `RefundDto`). export; add return + admin paths to `api-paths.ts`.
- `admin.service.overrideOrder` uses `OrderEngineService.override()`.

### U7 — COD remittance + reconciliation (Δ2 accrual gating)
**Files (new/edit):**
- `apps/api/src/domains/finance/cod-reconciliation.service.ts`:
  `createRemittance(actorId, dto)`, `listRemittances(filter)`,
  `reconcile(actorId, id, dto)` (§2.9). inject COD_REMITTANCE, PAYMENT,
  SELLER_EARNING, USER, NotificationService.
  - reconcile: guard `ALREADY_RECONCILED`; compute variance; on zero-variance
    set status 'reconciled', set payments captured + codReconciledAt +
    codRemittanceId, flip matching `seller_earnings.codGated=false`; on
    nonzero set status 'disputed' (no gating change).
- `apps/api/src/domains/finance/finance.module.ts` (providers:
  CodReconciliationService; exports it). Register in `app.module.ts`.
- Wire the warehouse cod endpoints (`GET /warehouse/cod/remittances`,
  `POST /warehouse/cod/remittances`, `.../reconcile`) onto
  **WarehouseController** delegating to `CodReconciliationService`
  (Warehouse module imports FinanceModule). Wire
  `GET /admin/cod/remittances` onto **AdminController**.
- **Contracts:** `packages/contracts/src/dto/cod.dto.ts`
  (`zCreateRemittanceReq`, `zReconcileReq`, `CodRemittanceDto`,
  `CodSummaryDto` if not already in rider.dto — keep CodSummaryDto in rider.dto,
  CodRemittanceDto here). export; add cod paths to `api-paths.ts`.

### U8 — Mock-data seed + contract/unit tests (parity-ready)
**Files (fixtures):**
- `mock-data/warehouses.json`: `[{ "id":"wh_kin","name":"Entrepôt Kinshasa",
  "city":"Kinshasa","createdAt":"2026-05-01T08:00:00.000Z" }]`.
- `mock-data/users.json`: add `"riderOnline": false` to `usr_rider1`; append
  `usr_rider2` (role rider, name "Livreur Deux", email rider2@example.cd,
  phone +243900000022, status active, language fr, passwordHash = copy
  usr_rider1's hash, mustSetPassword true, `riderOnline:true`,
  emailVerified true, createdAt same epoch).
- `mock-data/platform_settings.json`: add `set_max_delivery_attempts` and
  `set_rider_task_fee` rows (§3 exact values).
- Leave `delivery_tasks/dispatch_batches/cod_remittances/returns/refunds/
  rider_earnings/seller_earnings/notifications` as `[]`.
**Files (tests):**
- `apps/api/test/unit/order-engine.spec.ts`: asserts every legal transition in
  TRANSITIONS resolves; every illegal `(from,event)` throws
  STATE.ILLEGAL_TRANSITION; `deriveHeadline` partial flag true for a mixed
  OUT_FOR_DELIVERY order, false for uniform; override bypasses guard.
- `apps/api/test/contract/fulfilment.contract.spec.ts` (`describe.skip` in
  live, same pattern as commerce spec): drives the FULL chain in mock:
  1. login buyer aline → cart add var_001 → checkout(stripe) addr_buyer1a →
     pay(stripe) → assert order PAID then auto-processed to
     AWAITING_SELLER_CONFIRMATION.
  2. login seller → `/seller/order-items/:id/ready` → assert READY_FOR_PICKUP +
     a pickup task auto-assigned to usr_rider2 (online).
  3. login rider2 → `/rider/tasks` lists it → accept → status collected →
     status at_warehouse → assert item AT_WAREHOUSE.
  4. login warehouse → `/warehouse/receive` → `/warehouse/sort` →
     `/warehouse/batches` → `/warehouse/batches/:id/dispatch` → assert
     OUT_FOR_DELIVERY.
  5. rider2 → `/rider/tasks/:id/pod` (method photo) → assert DELIVERED +
     a seller_earnings row + a rider_earnings row + buyer notification.
  6. buyer → `/returns` within window → assert RETURN_REQUESTED; admin
     `/admin/returns/:id/resolve approve`; warehouse
     `/warehouse/returns/:id/disposition {re_dispatch, conditionOk:true}` →
     assert REFUNDED + a refund row.
  7. COD branch: separate order via cod → deliver → POD with codAmountCollected
     → `/warehouse/cod/remittances` create → reconcile zero-variance → assert
     payment captured + codReconciledAt set + remittance reconciled.
  8. failed delivery: assert fail → reschedule path returns to SORTED.
- Extend `apps/api/test/helpers/app-factory.ts`: no change needed (AppModule
  imports cover new modules once registered).

**Commit messages (conventional commits), one per unit:**
- U1: `feat(api): guarded OrderEngine.transition() state machine + headline partial flag (P3 U1, G1/G3)`
- U2: `feat(api): fulfilment repositories + ZONE repo + route P2 status writes through transition() (P3 U2)`
- U3: `feat(api): fulfilment domain — auto-process fan-out, seller ready/flag, NotificationService (P3 U3)`
- U4: `feat(api): rider domain — tasks, status, POD, COD collect, availability, earnings (P3 U4)`
- U5: `feat(api): warehouse domain — receive/sort/batch/dispatch/reassign/reschedule/dashboard (P3 U5)`
- U6: `feat(api): returns domain — request/resolve/disposition/refund + admin override (P3 U6)`
- U7: `feat(api): COD remittance + reconciliation gating payout accrual (P3 U7, Δ2)`
- U8: `test(api): P3 fulfilment seed data + full-chain contract spec + engine unit tests (P3 U8)`

---

## 9. Work units (IDs, files, deps, tier, bundles)

Backend-only phase → **`max_parallel: 1`, ONE developer, SEQUENTIAL**. All
share `app.module.ts`, `constants.ts`, `data-source.module.ts`, `contracts/
index.ts`, `api-paths.ts` → no safe parallelism. Bundle aggressively.

| Unit | Title | Files | Dep | Tier |
|---|---|---|---|---|
| U1 | Engine transition() + partial flag + error codes + REPO tokens | engine/*, constants.ts, error-codes.ts, errors.json×2 | — | senior |
| U2 | 10 repos + ZONE refactor + P2 writer refactor + OrderDto.partialDelivery | datasource/interfaces/* ×10, mock/* ×10, data-source.module.ts, payments.service.ts, orders.service.ts, order.dto.ts | U1 | senior |
| U3 | Fulfilment domain + NotificationService + seller ready/flag | domains/fulfilment/*, domains/notifications/*, domains/seller/*, seller-fulfilment.dto.ts, api-paths.ts, app.module.ts | U2 | senior |
| U4 | Rider domain (POD/COD/availability/earnings) | domains/rider/*, rider.dto.ts, utils/iso-week.ts, api-paths.ts, app.module.ts | U3 | senior |
| U5 | Warehouse domain | domains/warehouse/*, warehouse.dto.ts, api-paths.ts, app.module.ts | U4 | senior |
| U6 | Returns + admin override | domains/fulfilment/return.*, domains/admin/*, return.dto.ts, api-paths.ts, app.module.ts | U5 | senior |
| U7 | COD remittance + reconciliation | domains/finance/*, cod.dto.ts, api-paths.ts, app.module.ts, warehouse.controller.ts, admin.controller.ts (wire) | U6 | senior |
| U8 | Seed data + tests | mock-data/* ×3, test/unit/order-engine.spec.ts, test/contract/fulfilment.contract.spec.ts | U7 | senior |

**Bundles (one developer task each, commit per unit, one build note per bundle):**
- **Bundle A = [U1, U2]** — U2 cannot compile without U1's tokens + engine
  signature; U2 would otherwise re-read all of U1. Build note
  `builds/somba-p3-fulfilment-U1.md` covering both.
- **Bundle B = [U3, U4]** — U4 (rider) depends tightly on U3's
  NotificationService + engine fan-out shape; coupled. Build note
  `builds/somba-p3-fulfilment-U3.md`.
- **Bundle C = [U5, U6, U7]** — warehouse/returns/cod all wire onto the same
  WarehouseController + AdminController + share FulfilmentModule/FinanceModule
  imports; splitting causes repeated re-reads of the controllers. Build note
  `builds/somba-p3-fulfilment-U5.md`.
- **U8** standalone (tests + seed) — build note
  `builds/somba-p3-fulfilment-U8.md`.

No `tier: junior` units — every unit involves logic/state/new modules.

---

## 10. Verification checklist (for QA, per flow — per_module)

- [ ] Engine: illegal transition → 409 `STATE.ILLEGAL_TRANSITION`; every legal
      edge advances correctly; admin override bypasses + audit row written.
- [ ] Auto-process: after stripe/airtel/cod payment, items reach
      `AWAITING_SELLER_CONFIRMATION`; seller notification rows exist.
- [ ] Seller ready → READY_FOR_PICKUP + pickup task created + rider2
      auto-assigned (online) → RIDER_ASSIGNED.
- [ ] Seller flag-unavailable → item CANCELLED + refund row + stock restored +
      order headline recomputed (partial when mixed).
- [ ] Rider: accept/collected/at_warehouse advance item correctly; task not
      yours → 403 `FULFILMENT.TASK_NOT_YOURS`.
- [ ] Warehouse receive (clean + exception→ON_HOLD), sort→SORTED,
      batch create + auto-assign, dispatch→OUT_FOR_DELIVERY + buyer notify.
- [ ] POD: photo/signature/otp validation; INVALID_POD → 422; on success
      DELIVERED + seller_earnings accrual + rider_earnings + buyer notify +
      review prompt.
- [ ] COD POD: payment stays pending_cod, codCollectedAt + collectedByRiderId
      set; `/rider/cod/summary` totals correctly.
- [ ] Failed delivery → FAILED_DELIVERY; reschedule < max → SORTED; ≥ max →
      ON_HOLD.
- [ ] Returns: within 7d → RETURN_REQUESTED; past window → 422
      `RETURN.WINDOW_EXPIRED`; admin approve → warehouse disposition
      conditionOk → REFUNDED + refund row; reject → back to DELIVERED.
- [ ] COD reconcile: zero-variance → reconciled + payments captured +
      codReconciledAt + seller_earnings.codGated flipped; re-reconcile → 409
      `COD.ALREADY_RECONCILED`; nonzero variance → disputed (no gating).
- [ ] RBAC: each endpoint rejects wrong role/capability with 403.
- [ ] Audit rows for reassign-rider, return resolve, return intake, reconcile,
      order override.
- [ ] `npm test --workspace apps/api` green; engine unit + full-chain contract
      spec pass; i18n completeness still green (new FULFILMENT error keys
      present in both locales).
- [ ] No direct `orderItemRepo.update({itemStatus})` remains anywhere except
      inside `OrderEngineService` (grep check).

---

## Task assignment — batch 1

> **READY — DISPATCH NOW.** Status `READY_FOR_BUILD`. Plan finalized against the
> live `feat/somba-build` P2 tree (post fix round 1) — see §0.1. All line refs
> in U2 are pinned to the current code; the developer is not building against
> stale `df7a2f3` assumptions.

**Batch 1 = Bundle A [U1, U2].** One senior (Sonnet) developer, branch off
`feat/somba-build`.
- Build U1 first (engine `transition()` table + `deriveHeadline` →
  `{status,partial}` + the three FULFILMENT error codes + FR/EN locale entries
  + the 9 new REPO tokens in constants.ts), then U2 (10 repo interfaces + 10
  mock repos + DI providers incl. the never-registered `REPO.ZONE` + the P2
  payments/orders writer refactor through `transition()` + ZONE-repo refactor
  in `orders.service.checkout` + `OrderDto.partialDelivery` + migrate the three
  live `deriveHeadline` call sites). Commit per unit (two commits). One build
  note: `docs/agents/builds/somba-p3-fulfilment-U1.md` covering both.
- **Why first:** U1 is the G1 spine every later unit calls; U2 backfills the
  repositories + retrofits P2's direct writers so the whole codebase has a
  single guarded status path before any new domain is added.
- **Critical reconciliation points (read §0.1 first):** (a) U2 KEEPS the
  COD two-field stock-commit (P2 fix) when swapping to `transition('COD_PLACED')`;
  (b) `deriveHeadline` now returns `{status,partial}` — all three current
  callers MUST be migrated this bundle (two are deleted by the payments
  refactor); (c) `resolveZoneId(city, commune, zones)` keeps its 3-arg
  signature — pass `address.commune`; (d) keep `OrderEngineService` in each
  module's `providers` (do NOT make it global — §0.1-7); (e) do NOT touch
  `getCheckoutLines` / EMPTY_CART / ZONE_UNAVAILABLE in `checkout` — those are
  the P2-fix behaviour.
- **To the developer:** Implement EXACTLY as specified in §8 (U1 + U2) and §9.
  Make no decisions — every signature, table cell, token name, error code,
  locale string, and before/after line ref is in this plan. When both units
  are done and `npm test --workspace apps/api` is green (47 existing tests must
  stay green; U8 adds the new specs later), return to the architect with the
  build note. The architect assigns batch 2 (Bundle B) then. If any current
  line ref in §8 has drifted from what you see, or anything is ambiguous,
  return immediately — do not improvise.

**Subsequent batches (for reference, dispatched one at a time after each
returns):** batch 2 = Bundle B [U3,U4]; batch 3 = Bundle C [U5,U6,U7];
batch 4 = U8.

---

## Fix plan round 2

> **Source:** QA review (`reviews/somba-p3-fulfilment.md` → "## QA review",
> verdict `QA_REPORTED`, 3 MAJOR + 1 MINOR, build `@ 1bca9ef`).
> **Baseline:** canonical `feat/somba-build` HEAD `1bca9ef`, `npm test
> --workspace apps/api` → **157/157, 11 suites**, typecheck EXIT 0, i18n-check
> PASSED (46 codes FR+EN). All four findings are point-fixes, not redesigns.
> **Verdict on each:** all four are FIXED (none deferred).
>
> **Concurrency:** backend-only → **ONE senior developer, sequential.** All
> four items + the test extensions are ONE developer task (one batch). Commit
> per work unit FU1–FU4 (four commits), one build note
> `docs/agents/builds/somba-p3-fulfilment-FIX2.md`.
>
> **i18n / locales:** NO locale or enum additions are required. Verified on the
> tree: `ORDER_STATUS` already contains `'PARTIALLY_REFUNDED'`
> (`packages/contracts/src/enums.ts:44`); `locales/en/enums.json:20` and
> `locales/fr/enums.json:20` already carry `orderStatus.PARTIALLY_REFUNDED`
> ("Partially refunded" / "Partiellement remboursé"). No new error codes. Do
> NOT touch any locale file in this round.
>
> **Read before you change.** Re-read each cited file at HEAD `1bca9ef` before
> editing — the line numbers below are pinned to that tree. If any line ref has
> drifted, return to the architect; do not improvise.

### Root-cause summary

| Finding | Severity | Root cause | Fix unit |
|---|---|---|---|
| 1 | MAJOR | `sort()` attach logic is gated behind the `SORT` transition (legal only from `AT_WAREHOUSE`); a rescheduled `SORTED` item with a batchless task has no re-attach path → re-dispatch + `MAX_ATTEMPTS→ON_HOLD` unreachable. | FU1 |
| 4 | MINOR | `sort()` with no `batchId` and no `building` batch creates an orphan task (`batchId:null`) instead of creating a building batch for the delivery zone (§2.5.3 deviation). | FU1 (same method) |
| 2 | MAJOR | `capturePod()` COD branch drops `dto.codAmountCollected`; `codSummary()` hardcodes `amountCollected: null`. Nothing persists the rider-collected figure. | FU2 |
| 3 | MAJOR | `deriveHeadline()` has no REFUNDED-aware branch — all-REFUNDED collapses to `CANCELLED`, mixed `[DELIVERED, REFUNDED]` filters REFUNDED out and reports `DELIVERED`; `PARTIALLY_REFUNDED` is never emitted as a `status`. | FU3 |

Findings 1 and 4 share one method (`warehouse.service.sort`) and are fixed in
one unit (FU1). Test extensions are FU4.

---

### FU1 — Re-batch path for rescheduled SORTED items + create-batch fallback (findings 1 & 4)

**File:** `apps/api/src/domains/warehouse/warehouse.service.ts`

**Design decision (which of QA's options):** adopt a hybrid of QA options (a)
and (c)-flavoured **(a) + create-batch fallback**. The single guarded write
path is preserved: `transition(SORT)` is called ONLY when the item is fresh
from `AT_WAREHOUSE`; for an already-`SORTED` (rescheduled) item we SKIP the
transition (the item is already in the correct state) and re-attach its
existing delivery task to a batch. This is idempotent and keeps the engine the
sole status writer (no illegal `SORT` from `SORTED`). The create-batch fallback
(finding 4) is folded into the same `sort()` rewrite: when no `batchId` is given
and no `building` batch exists, create one for the item's **delivery zone** so a
task is never orphaned.

**Resolving "delivery zone" for the fallback batch:** the order item's order
carries `deliveryZoneId` (set at checkout; confirm field name on the `Order`
entity — it is the zone resolved in `orders.service.checkout`). `sort()` already
injects `REPO.ORDER` (`this.orderRepo`). For the create-batch fallback:
1. `const item = await this.orderItemRepo.findById(dto.orderItemId)` (already
   fetched at the top of `sort`).
2. `const order = await this.orderRepo.findById(item.orderId)`.
3. `const zoneId = order?.deliveryZoneId ?? null;`
4. `const warehouseId = 'wh_kin';` — the single seeded Kinshasa warehouse
   (consistent with `cod-reconciliation.service.ts:46` which uses the same
   constant default for the mock). Document this as a P10 carry: live mode must
   resolve the operator's warehouse from the authenticated warehouse user, not a
   hardcoded `'wh_kin'`. (Add this one line to the build-note carry-forward
   list; do NOT change `wh_kin` here.)
5. Create the building batch via `this.batchRepo.create({...})` with the SAME
   shape `createBatch()` uses (warehouseId, zoneId, direction:null, riderId:null,
   status:'building', dispatchedAt:null) and DO auto-assign a rider via
   `this.riderAssignment.autoAssignBatch(batch)` (mirror `createBatch` so the
   fallback batch is dispatch-ready). Use the returned (rider-assigned) batch's
   `id` as `targetBatchId`.

**Exact rewrite of `sort()` (current lines 103–144).**

BEFORE (current, lines 103–144):
```ts
  async sort(actorId: string, dto: { orderItemId: string; batchId?: string }) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    await this.orderEngine.transition(dto.orderItemId, 'SORT', { actorId });

    // Find existing delivery task for this item
    const tasks = await this.taskRepo.findByOrderItemId(dto.orderItemId);
    let deliveryTask = tasks.find((t) => t.type === 'delivery') ?? null;

    // Determine which batch to attach to
    let targetBatchId: string | null = dto.batchId ?? null;
    if (!targetBatchId) {
      // Find an open building batch
      const buildingBatches = await this.batchRepo.findByStatus('building');
      if (buildingBatches.length > 0) {
        targetBatchId = buildingBatches[0].id;
      }
    }

    if (deliveryTask) {
      if (targetBatchId) {
        await this.taskRepo.update(deliveryTask.id, { batchId: targetBatchId } as never);
      }
    } else {
      // Create a new delivery task
      await this.taskRepo.create({
        type: 'delivery',
        orderItemId: dto.orderItemId,
        batchId: targetBatchId,
        riderId: null,
        status: 'assigned',
        sequenceNo: null,
        proof: null,
        failReason: null,
        attempts: 0,
        assignedAt: null,
      } as never);
    }

    return (await this.orderItemRepo.findById(dto.orderItemId))!;
  }
```

AFTER (replace the whole method body with exactly this):
```ts
  async sort(actorId: string, dto: { orderItemId: string; batchId?: string }) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    // Item-status transition. A fresh item arrives AT_WAREHOUSE → SORT → SORTED.
    // A RESCHEDULED item is ALREADY SORTED (FAILED_DELIVERY → RESCHEDULE → SORTED
    // happened in reschedule()); re-running SORT would be an illegal transition.
    // For the rescheduled case we skip the transition and only re-attach the task.
    const isReSort = item.itemStatus === 'SORTED';
    if (!isReSort) {
      await this.orderEngine.transition(dto.orderItemId, 'SORT', { actorId });
    }

    // Find existing delivery task for this item.
    const tasks = await this.taskRepo.findByOrderItemId(dto.orderItemId);
    const deliveryTask = tasks.find((t) => t.type === 'delivery') ?? null;

    // Resolve the target batch:
    //   1. explicit dto.batchId, else
    //   2. first open 'building' batch, else
    //   3. create a building batch for the item's delivery zone (§2.5.3) so the
    //      task is never orphaned (finding 4).
    let targetBatchId: string | null = dto.batchId ?? null;
    if (!targetBatchId) {
      const buildingBatches = await this.batchRepo.findByStatus('building');
      if (buildingBatches.length > 0) {
        targetBatchId = buildingBatches[0].id;
      } else {
        const order = await this.orderRepo.findById(item.orderId);
        const zoneId = order?.deliveryZoneId ?? null;
        const created = await this.batchRepo.create({
          warehouseId: 'wh_kin', // P10 carry: resolve from authenticated warehouse user in live mode
          zoneId,
          direction: null,
          riderId: null,
          status: 'building',
          dispatchedAt: null,
        } as never);
        const assigned = await this.riderAssignment.autoAssignBatch(created);
        targetBatchId = assigned.id;
      }
    }

    if (deliveryTask) {
      // Re-attach (covers both fresh-but-task-exists and the rescheduled case):
      // restore batch link AND reset the task to a dispatchable 'assigned' state.
      await this.taskRepo.update(deliveryTask.id, {
        batchId: targetBatchId,
        status: 'assigned',
      } as never);
    } else {
      await this.taskRepo.create({
        type: 'delivery',
        orderItemId: dto.orderItemId,
        batchId: targetBatchId,
        riderId: null,
        status: 'assigned',
        sequenceNo: null,
        proof: null,
        failReason: null,
        attempts: 0,
        assignedAt: null,
      } as never);
    }

    return (await this.orderItemRepo.findById(dto.orderItemId))!;
  }
```

**Notes on the AFTER:**
- `order?.deliveryZoneId` — CONFIRMED present on the `Order` entity at
  `apps/api/src/datasource/interfaces/order.repository.interface.ts:15`
  (`deliveryZoneId: string | null`). Use exactly this name; no verification
  needed.
- The re-attach branch now ALSO resets `status: 'assigned'`. This is required so
  that after a fail (`status:'failed'`) → reschedule (`status:'assigned'`,
  detach) → re-sort, the task is a clean `assigned` task that `dispatch()` will
  pick up and set to `out_for_delivery`. (`reschedule()` already sets
  `status:'assigned'`; this line is harmless reinforcement and also covers a
  task that is re-sorted while still `failed` if ordering ever changes.)
- `dispatch()` is UNCHANGED. It already (a) filters by `findByBatchId`, (b) skips
  the `building→dispatched` guard correctly per-batch, and (c) does NOT reset
  `attempts`, so attempts accumulate across delivery attempts and `MAX_ATTEMPTS`
  becomes reachable. Do NOT touch `dispatch()`, `reschedule()`, or `failTask()`.

**Why this reaches `MAX_ATTEMPTS → ON_HOLD`:** with `max_delivery_attempts=3`,
the loop is: fail#1 (attempts=1) → reschedule (1<3 → SORTED, detach) → sort
(re-attach, no transition) → dispatch (OUT_FOR_DELIVERY) → fail#2 (attempts=2) →
reschedule (2<3 → SORTED) → sort → dispatch → fail#3 (attempts=3) → reschedule
(3>=3 → `MAX_ATTEMPTS` → ON_HOLD). Proven by the FU4 test extension.

**Contracts exposed/changed:** none — `sort()` signature unchanged, response
unchanged (`OrderItemDto`). Internal behaviour only.

**Commit:** `fix(api): re-batch path for rescheduled SORTED items + create-batch fallback in warehouse.sort (P3 fix round 2, F1/F4)`

---

### FU2 — Persist & surface COD `codAmountCollected` (finding 2)

**Decision (where to store):** persist on the `payment` row as a new field
`codAmountCollected: number | null`. Rationale: `cod_summary` and the future
reconcile variance both already key off the `payment` row (provider, amount,
collectedByRiderId, codReconciledAt) — co-locating the collected amount there
keeps the reconcile audit trail on one entity. (Storing on the task proof would
force `codSummary` to join task→item→payment AND read proof; the payment is the
canonical money record.)

**File 1 — `apps/api/src/datasource/interfaces/payment.repository.interface.ts`**
(current `Payment` interface lines 3–17). Add ONE field after
`codRemittanceId: string | null;` (line 15):

BEFORE (lines 14–16):
```ts
  codReconciledAt: string | null;
  codRemittanceId: string | null;
  createdAt: string;
```
AFTER:
```ts
  codReconciledAt: string | null;
  codRemittanceId: string | null;
  codAmountCollected: number | null;
  createdAt: string;
```

**File 2 — `apps/api/src/domains/rider/rider.service.ts`** (`capturePod`, COD
branch, current lines 149–156).

BEFORE (lines 149–156):
```ts
    const payment = await this.paymentRepo.findByOrderId(item.orderId);
    if (payment && payment.provider === 'cod') {
      await this.paymentRepo.update(payment.id, {
        collectedByRiderId: riderId,
        codCollectedAt: new Date().toISOString(),
      } as never);
      // Note: codAmountCollected variance is stored; do NOT block POD for variance (§6)
    }
```
AFTER:
```ts
    const payment = await this.paymentRepo.findByOrderId(item.orderId);
    if (payment && payment.provider === 'cod') {
      await this.paymentRepo.update(payment.id, {
        collectedByRiderId: riderId,
        codCollectedAt: new Date().toISOString(),
        // Persist rider-collected amount; default to full payment.amount when the
        // rider omits it (door-collected the exact due). Variance vs amount is
        // computed later at remittance reconcile — POD is never blocked (§6).
        codAmountCollected: dto.codAmountCollected ?? payment.amount,
      } as never);
    }
```

**File 3 — `apps/api/src/domains/rider/rider.service.ts`** (`codSummary`, current
lines 290–295). Surface the persisted amount instead of hardcoded `null`.

BEFORE (lines 290–295):
```ts
      deliveries.push({
        taskId: t.id,
        orderItemId: t.orderItemId,
        amountExpected: payment.amount,
        amountCollected: null, // variance stored at remittance-reconcile time
      });
```
AFTER:
```ts
      deliveries.push({
        taskId: t.id,
        orderItemId: t.orderItemId,
        amountExpected: payment.amount,
        amountCollected: payment.codAmountCollected,
      });
```

**File 4 — `mock-data/payments.json`.** Add `"codAmountCollected": null` to
EVERY existing payment row (so seeded rows match the new field shape). Read the
file first; for each object insert the key after `"codRemittanceId"` (or, if the
seeded rows omit the COD fields entirely, after `"status"`). If the file is
`[]` (no seeded payments), no change. Keep all other field values verbatim.

**Schema note (build-note carry-forward, P10):** live SQL must add
`payments.cod_amount_collected DECIMAL(12,2) NULL` alongside the existing COD
columns (§5.3 already records `collectedByRiderId`/`codReconciledAt`/
`codRemittanceId`). Mock behaviour above is the correct semantics.

**`CodSummaryDelivery.amountCollected` DTO type** is already `number | null`
(`packages/contracts/src/dto/rider.dto.ts:63`) — NO contract change. `PodReq`
already accepts `codAmountCollected` (line 33) — NO change.

**Commit:** `fix(api): persist rider-collected COD amount on payment + surface in cod/summary (P3 fix round 2, F2)`

---

### FU3 — `deriveHeadline` REFUNDED / PARTIALLY_REFUNDED branch (finding 3)

**File:** `apps/api/src/engine/state-machine.ts` (`deriveHeadline`, current
lines 79–99). This is the ONLY change for this finding (the
`order-engine.service.ts` wrapper delegates to this function unchanged).

**Exact semantics to implement (decision):**
- All items terminal and at least one `REFUNDED`:
  - every non-CANCELLED item is `REFUNDED` → `REFUNDED` (fully refunded;
    distinct from `CANCELLED`).
- Mix of `REFUNDED` with one or more NON-terminal / `DELIVERED` items present
  (i.e. some refunded, some not) → `PARTIALLY_REFUNDED`.
- All items `CANCELLED` (no REFUNDED) → `CANCELLED` (unchanged).
- Existing DELIVERED / OUT_FOR_DELIVERY / min-ordinal logic preserved for orders
  with no REFUNDED item.

**Precise rule ordering** (REFUNDED handling MUST come before the
CANCELLED-collapse and before the all-DELIVERED short-circuit, because a
`[DELIVERED, REFUNDED]` order must NOT be reported as `DELIVERED`):

BEFORE (lines 79–99):
```ts
export function deriveHeadline(itemStatuses: string[]): { status: OrderStatus; partial: boolean } {
  if (itemStatuses.length === 0) return { status: 'PENDING_PAYMENT', partial: false };
  if (itemStatuses.every((s) => s === 'DELIVERED')) return { status: 'DELIVERED', partial: false };
  if (itemStatuses.every((s) => s === 'CANCELLED' || s === 'REFUNDED')) return { status: 'CANCELLED', partial: false };
  if (itemStatuses.some((s) => s === 'OUT_FOR_DELIVERY')) {
    const activeStatuses = new Set(itemStatuses.filter((s) => s !== 'CANCELLED' && s !== 'REFUNDED'));
    const partial = activeStatuses.size > 1;
    return { status: 'OUT_FOR_DELIVERY', partial };
  }
  const active = itemStatuses.filter((s) => s !== 'CANCELLED' && s !== 'REFUNDED');
  if (active.length === 0) return { status: 'CANCELLED', partial: false };

  const activeStatuses = new Set(active);
  const min = active.reduce((a, b) => (ORDINAL[a] ?? 99) <= (ORDINAL[b] ?? 99) ? a : b);
  const status = min as OrderStatus;

  const partial = activeStatuses.size > 1 &&
    (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED' || status === 'PARTIALLY_REFUNDED');

  return { status, partial };
}
```

AFTER (replace the whole function body with exactly this):
```ts
export function deriveHeadline(itemStatuses: string[]): { status: OrderStatus; partial: boolean } {
  if (itemStatuses.length === 0) return { status: 'PENDING_PAYMENT', partial: false };

  // --- REFUNDED-aware branch (must precede the DELIVERED short-circuit and the
  // CANCELLED-collapse). A refunded order is semantically distinct from a
  // pre-fulfilment cancellation. ---
  const hasRefunded = itemStatuses.some((s) => s === 'REFUNDED');
  if (hasRefunded) {
    // Items that are neither REFUNDED nor CANCELLED are "still-live" lines.
    const nonRefundedNonCancelled = itemStatuses.filter(
      (s) => s !== 'REFUNDED' && s !== 'CANCELLED',
    );
    if (nonRefundedNonCancelled.length === 0) {
      // Every non-cancelled item is refunded → fully refunded.
      return { status: 'REFUNDED', partial: false };
    }
    // Some refunded, some still-live → partially refunded.
    return { status: 'PARTIALLY_REFUNDED', partial: true };
  }

  if (itemStatuses.every((s) => s === 'DELIVERED')) return { status: 'DELIVERED', partial: false };
  if (itemStatuses.every((s) => s === 'CANCELLED')) return { status: 'CANCELLED', partial: false };
  if (itemStatuses.some((s) => s === 'OUT_FOR_DELIVERY')) {
    const activeStatuses = new Set(itemStatuses.filter((s) => s !== 'CANCELLED'));
    const partial = activeStatuses.size > 1;
    return { status: 'OUT_FOR_DELIVERY', partial };
  }
  const active = itemStatuses.filter((s) => s !== 'CANCELLED');
  if (active.length === 0) return { status: 'CANCELLED', partial: false };

  const activeStatuses = new Set(active);
  const min = active.reduce((a, b) => (ORDINAL[a] ?? 99) <= (ORDINAL[b] ?? 99) ? a : b);
  const status = min as OrderStatus;

  const partial = activeStatuses.size > 1 &&
    (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED');

  return { status, partial };
}
```

**Changes explained (so the dev makes no judgement calls):**
1. Added the `hasRefunded` block at the top (after the empty short-circuit).
   Full refund → `REFUNDED`; partial → `PARTIALLY_REFUNDED` with `partial:true`.
2. Removed `REFUNDED` from the `.filter(... !== 'REFUNDED' ...)` exclusions in
   the three downstream branches (the all-CANCELLED check, the OUT_FOR_DELIVERY
   active set, the min-ordinal active set) — once we reach those branches there
   is provably no REFUNDED item left (the `hasRefunded` block returned early), so
   filtering REFUNDED is dead code; dropping it keeps the logic honest and avoids
   the old `[CANCELLED, REFUNDED] → CANCELLED` collapse path.
3. `every(... === 'CANCELLED' || === 'REFUNDED')` became `every(... ===
   'CANCELLED')` for the same reason.
4. Removed `'PARTIALLY_REFUNDED'` from the final `partial` predicate — that
   status now returns early from the `hasRefunded` block with its own
   `partial:true`, so the tail predicate never sees it. (Leaving it would be
   harmless dead code; remove it for clarity.)

**ORDINAL map:** unchanged. `REFUNDED`/`PARTIALLY_REFUNDED` are never reached by
the min-ordinal reducer now, so they need no ORDINAL entry.

**Enum / locale:** NONE. `PARTIALLY_REFUNDED` and `REFUNDED` already exist in
`ORDER_STATUS` and both `enums.json` locales (verified — see header note).

**Caller impact:** `recomputeHeadline` persists `head.status`; `orders.service
.toDto` reads `head.status`/`head.partial`. Both already handle any
`OrderStatus` value — no caller change.

**Commit:** `fix(api): deriveHeadline emits REFUNDED / PARTIALLY_REFUNDED instead of collapsing to CANCELLED/DELIVERED (P3 fix round 2, F3)`

---

### FU4 — Test extensions proving every gap QA found is now covered

**File A — `apps/api/test/unit/order-engine.spec.ts`** (`deriveHeadline()`
describe block). APPEND the following `it()` cases inside the existing
`describe('deriveHeadline() — partial flag', ...)` block, after the last
existing case (currently the `partial=true for PARTIALLY_REFUNDED…` case at
lines 366–374). Add EXACTLY these five cases:

```ts
    it('returns REFUNDED (not CANCELLED) when the only non-cancelled item is REFUNDED', () => {
      const result = deriveHeadline(['REFUNDED']);
      expect(result.status).toBe('REFUNDED');
      expect(result.partial).toBe(false);
    });

    it('returns REFUNDED when every non-cancelled item is REFUNDED (mix with CANCELLED)', () => {
      const result = deriveHeadline(['REFUNDED', 'CANCELLED']);
      expect(result.status).toBe('REFUNDED');
      expect(result.partial).toBe(false);
    });

    it('returns PARTIALLY_REFUNDED for [DELIVERED, REFUNDED]', () => {
      const result = deriveHeadline(['DELIVERED', 'REFUNDED']);
      expect(result.status).toBe('PARTIALLY_REFUNDED');
      expect(result.partial).toBe(true);
    });

    it('returns PARTIALLY_REFUNDED when one of several live items is refunded', () => {
      const result = deriveHeadline(['REFUNDED', 'OUT_FOR_DELIVERY', 'SORTED']);
      expect(result.status).toBe('PARTIALLY_REFUNDED');
      expect(result.partial).toBe(true);
    });

    it('still returns CANCELLED when all items are CANCELLED (no REFUNDED)', () => {
      const result = deriveHeadline(['CANCELLED', 'CANCELLED']);
      expect(result.status).toBe('CANCELLED');
      expect(result.partial).toBe(false);
    });
```

> NOTE: the EXISTING case at lines 348–352 (`'returns CANCELLED when all items
> are CANCELLED or REFUNDED'`, asserting `['CANCELLED','REFUNDED','CANCELLED'] →
> CANCELLED`) is now WRONG under the new rule (that input has a REFUNDED item →
> must be `REFUNDED`). **Edit that existing case in place:**
> - rename the title to `'returns REFUNDED when items are CANCELLED + REFUNDED'`
> - change the input to keep the REFUNDED + CANCELLED mix and assert `REFUNDED`:
>   ```ts
>     it('returns REFUNDED when items are CANCELLED + REFUNDED', () => {
>       const result = deriveHeadline(['CANCELLED', 'REFUNDED', 'CANCELLED']);
>       expect(result.status).toBe('REFUNDED');
>       expect(result.partial).toBe(false);
>     });
>   ```
> This avoids a duplicate-with-the-new-case and removes the stale assertion.
> Net new `it()` in this block: +5 added − 0 removed (one edited in place) = **+5**.

Also extend the **legal-transitions** coverage is already complete; NO change to
`LEGAL_CASES`/`ILLEGAL_CASES`.

**File B — `apps/api/test/contract/fulfilment.contract.spec.ts`**, Step 8
(`describe('Step 8: failed delivery → reschedule → SORTED', ...)`).

**(B1) Drive the full re-dispatch + MAX_ATTEMPTS loop (finding 1).** After the
existing `it('warehouse reschedules → item SORTED, order SORTED', ...)` (ends at
line 699), APPEND these `it()` cases INSIDE the same Step-8 `describe` block
(before its closing `});` at line 700). They reuse the `describe`-scoped
`failOrderId`, `failOrderItemId`, `failBatchId2`, `failDeliveryTaskId`. Add EXACTLY:

```ts
    it('after reschedule, warehouse re-sorts the SORTED item (no batchId) → new batch auto-created, task re-attached', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId });
      expect(res.status).toBe(200);
      expect(res.body.data.itemStatus).toBe('SORTED');

      // The delivery task is re-attached to a building batch (batchId not null).
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task = (tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      expect(task).toBeDefined();
      expect(task!.batchId).toBeTruthy();
      failDeliveryTaskId = task!.id;
    });

    it('re-dispatch the re-attached task → item OUT_FOR_DELIVERY again (2nd attempt)', async () => {
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task = (tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      const batchId = task!.batchId as string;

      const res = await request(app.getHttpServer())
        .post(`/warehouse/batches/${batchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(res.status).toBe(200);

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('OUT_FOR_DELIVERY');
    });

    it('drives fail → reschedule → re-sort → re-dispatch until MAX_ATTEMPTS → ON_HOLD', async () => {
      // max_delivery_attempts = 3 (seeded). One fail already occurred (attempts=1)
      // and the 2nd dispatch is live above. Fail #2, reschedule, re-sort,
      // re-dispatch, then fail #3 → reschedule must hit MAX_ATTEMPTS → ON_HOLD.
      const refetchDeliveryTaskId = async (): Promise<string> => {
        const r = await request(app.getHttpServer())
          .get('/rider/tasks')
          .set('Authorization', `Bearer ${rider2Token}`);
        const t = (r.body.data as Array<{ id: string; type: string; orderItemId: string }>)
          .find((x) => x.type === 'delivery' && x.orderItemId === failOrderItemId);
        return t!.id;
      };

      // Fail #2
      let tid = await refetchDeliveryTaskId();
      await request(app.getHttpServer())
        .post(`/rider/tasks/${tid}/fail`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ reason: 'Buyer not home (2)' })
        .expect(200);

      // Reschedule (attempts=2 < 3) → SORTED
      await request(app.getHttpServer())
        .post(`/warehouse/tasks/${tid}/reschedule`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .expect(200);

      // Re-sort (no batchId) → re-attach, then re-dispatch
      await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId })
        .expect(200);
      const tasksRes2 = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task2 = (tasksRes2.body.data as Array<{ type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      await request(app.getHttpServer())
        .post(`/warehouse/batches/${task2!.batchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .expect(200);

      // Fail #3 (attempts becomes 3)
      tid = await refetchDeliveryTaskId();
      await request(app.getHttpServer())
        .post(`/rider/tasks/${tid}/fail`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ reason: 'Buyer not home (3)' })
        .expect(200);

      // Reschedule with attempts >= max → MAX_ATTEMPTS → ON_HOLD
      const reschedRes = await request(app.getHttpServer())
        .post(`/warehouse/tasks/${tid}/reschedule`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(reschedRes.status).toBe(200);

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('ON_HOLD');
    });
```

> IMPLEMENTATION NOTE for the dev: the `attempts` counter lives on the delivery
> TASK and increments in `failTask`. Each reschedule keeps the SAME task row
> (it does not create a new task; `sort` re-attaches the existing one), so
> `attempts` accumulates across the loop — this is what makes attempt #3 trip
> `MAX_ATTEMPTS`. If at runtime a fresh task is created instead of re-attached
> (it must NOT be, given FU1), the loop would never converge — that would signal
> the FU1 re-attach branch is wrong; return to the architect.

**(B2) Assert COD collected amount surfaces (finding 2).** In Step 7, the
existing case `it('/rider/cod/summary shows COD amount for rider2', ...)` (lines
524–530) only checks `amountExpected` is a number. REPLACE its body assertions
to also assert `amountCollected` equals the POD-sent `49.99`:

BEFORE (lines 524–530):
```ts
    it('/rider/cod/summary shows COD amount for rider2', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/cod/summary')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      expect(typeof res.body.data.amountExpected).toBe('number');
    });
```
AFTER:
```ts
    it('/rider/cod/summary shows COD amount collected (49.99) for rider2', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/cod/summary')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      expect(typeof res.body.data.amountExpected).toBe('number');
      const codDelivery = (res.body.data.deliveries as Array<{ orderItemId: string | null; amountCollected: number | null }>)
        .find((d) => d.orderItemId === codOrderItemId);
      expect(codDelivery).toBeDefined();
      expect(codDelivery!.amountCollected).toBe(49.99);
    });
```
(`codOrderItemId` is already a `describe`-scoped variable in Step 7 — line 402.)

**(B3) Assert PARTIALLY_REFUNDED / REFUNDED headline (finding 3).** Step 6's
single-item return order goes fully REFUNDED. The existing case
`it('order item is now REFUNDED', ...)` (lines 385–396) asserts the ITEM status.
APPEND one case immediately after it (inside the Step-6 `describe`, before its
closing `});`) asserting the ORDER headline is now `REFUNDED` (the fully-refunded
single-item case — previously wrongly `CANCELLED`):

```ts
    it('order headline is REFUNDED (not CANCELLED) after full refund', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REFUNDED');
    });
```
(`orderId` is the top-level happy-path order var used through Steps 1–6.)

> The contract suite does not currently build a MIXED multi-item single-order
> partial-refund scenario, and constructing one would require a multi-item
> single-seller order through the full chain (heavy). The `PARTIALLY_REFUNDED`
> emission is fully proven by the FU4 unit cases (File A) which test
> `deriveHeadline` directly with `[DELIVERED, REFUNDED]` and
> `[REFUNDED, OUT_FOR_DELIVERY, SORTED]`. The contract layer proves the
> fully-refunded headline end-to-end (this case). This split is intentional and
> sufficient — do NOT add a multi-item partial order to the contract spec.

**Commit:** `test(api): cover reschedule→re-dispatch→MAX_ATTEMPTS, COD amountCollected, REFUNDED/PARTIALLY_REFUNDED headline (P3 fix round 2, F1/F2/F3)`

---

### Verification (required, run on the fix branch before returning)

1. **Unit + contract suite:**
   `npm test --workspace apps/api`.
   - Baseline was **157**. New cases: File A unit spec **+5** net `it()`
     (5 added, 1 edited in place); File B contract spec **+4** net `it()`
     (B1 adds 3, B2 edits 1 in place, B3 adds 1) → **+4**.
   - **Expected new total: 157 + 5 + 4 = 166 tests, 11 suites, 0 fail.**
   - (If a count differs by ±1 because Jest counts an `it.each` row block
     differently, the load-bearing assertion is **0 failures** and the four new
     behavioural assertions present. The `it()`-count target is 166.)
2. **Typecheck:** `npm run typecheck` → EXIT 0. (New `Payment.codAmountCollected`
   field must compile across `rider.service.ts`, `cod-reconciliation.service.ts`,
   and any other `Payment` consumer — grep `payment.codAmountCollected` and the
   `paymentRepo.update` call sites if it errors.)
3. **i18n completeness:** `node scripts/i18n-check.mjs` → PASSED (still 46 codes
   FR+EN — this round adds NO codes/keys; the check must remain green and
   unchanged).
4. **Engine-routing grep (regression guard):** zero direct
   `orderItemRepo.update({ itemStatus })` outside `order-engine.service.ts`
   (FU1 adds NO direct item-status write — it only skips a transition and writes
   the TASK row).
5. **The four QA repros must now pass (manual or via the new tests):**
   - **F1:** fail → reschedule → re-sort (no batchId) → re-dispatch →
     OUT_FOR_DELIVERY; repeat to attempt 3 → reschedule → **ON_HOLD** (not stuck
     at SORTED). Proven by FU4 B1.
   - **F4:** `POST /warehouse/sort` with no `batchId` and no building batch →
     task gets a non-null `batchId` (a building batch is created), not orphaned.
     Proven by FU4 B1 first case (`task.batchId` truthy).
   - **F2:** POD `codAmountCollected: 49.99` → `GET /rider/cod/summary`
     `deliveries[].amountCollected === 49.99`. Proven by FU4 B2.
   - **F3:** fully-refunded single-item order → `GET /orders/:id`
     `status === 'REFUNDED'` (not `CANCELLED`); `deriveHeadline([DELIVERED,
     REFUNDED]) → PARTIALLY_REFUNDED`. Proven by FU4 B3 + File A.

### Work units (this round) — tiers

| Unit | Title | Files | Dep | Tier |
|---|---|---|---|---|
| FU1 | Re-batch path + create-batch fallback in `warehouse.sort` (F1, F4) | `warehouse.service.ts` | — | senior |
| FU2 | Persist + surface COD `codAmountCollected` (F2) | `payment.repository.interface.ts`, `rider.service.ts`, `mock-data/payments.json` | — | senior |
| FU3 | `deriveHeadline` REFUNDED/PARTIALLY_REFUNDED branch (F3) | `state-machine.ts` | — | senior |
| FU4 | Test extensions (unit + contract) | `test/unit/order-engine.spec.ts`, `test/contract/fulfilment.contract.spec.ts` | FU1, FU2, FU3 | senior (assertions depend on F1/F2/F3 behaviour, not pure boilerplate) |

**Concurrency:** ONE senior developer, sequential FU1→FU2→FU3→FU4 (FU4 last;
its assertions depend on all three behavioural fixes). Branch off
`feat/somba-build` @ `1bca9ef`. Four commits (one per FU). One build note:
`docs/agents/builds/somba-p3-fulfilment-FIX2.md`. On green, return to the
architect for re-verify → re-QA.

### To the developer
Implement EXACTLY as specified above — every before/after block, field name,
and assertion is pinned (including `Order.deliveryZoneId`, confirmed at
`order.repository.interface.ts:15`). Make no decisions. If any cited line ref
has drifted from HEAD `1bca9ef`, STOP and return to the architect.
