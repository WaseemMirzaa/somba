---
slug: somba-p3-fulfilment
project: somba
phase: 3
mode: SCRATCH
owner: architect
status: ACCEPTED_PENDING_FINAL_QA  # fix round 2 merged (166 tests, all 4 findings covered by new tests). Deep re-QA DEFERRED to final comprehensive QA per Waseem directive (2026-06-08): "complete all remaining tasks then do qa". Partial re-QA before stop confirmed F2 resolved.
fix_round: 2
updated: 2026-06-08
---

# Review — Phase 3 Fulfilment

## Batch 1-2 verification

**Date:** 2026-06-08
**Scope verified:** Bundle A [U1, U2] + Bundle B [U3, U4], both merged to
`feat/somba-build` (HEAD `bdb5742`).
**Verdict:** DEVIATIONS — single deviation: 2 stale P2 test assertions surfaced
by the (correct, intended) fulfilment fan-out. No code defect. Fix is a
junior assertion swap. Bundle C may proceed immediately after the swap.

---

### Order-status ruling (the headline question) — RULED

**`AWAITING_SELLER_CONFIRMATION` is the CORRECT order headline in the
`POST /payments` response AND in `GET /orders/:id`.** The two surfaces are
already consistent (both read the same recomputed `order.status` via
`OrderEngineService.recomputeHeadline()`), so no contract drift exists.

Reasoning:
- Arch §6 / Δ flow makes the fan-out (`PAID → AUTO_PROCESSING → AWAITING_SELLER_CONFIRMATION`)
  a **synchronous, in-request** step of payment capture, not a deferred job.
  P2 deliberately left items stranded at `PAID`/`AUTO_PROCESSING` because the
  fan-out edge did not exist yet (plan §2.2). P3 U3 supplies that edge and
  wires it into `payments.service.pay()` exactly as the finalized plan §8 U2/U3
  prescribed (`this.fulfilment.autoProcess(order.id)` after each capture branch,
  then re-read for the DTO). The post-fan-out headline is therefore the
  truthful state at the moment the payment response is returned.
- Returning `PAID` from `POST /payments` and only revealing
  `AWAITING_SELLER_CONFIRMATION` on a later `GET` would be the *inconsistent*
  option — it would make the synchronous response lie about the state that has
  already been committed in the same transaction. The frontends (P5 customer
  app, P6 seller portal) consume one `order.status` contract; both endpoints
  must and do return the same value. We keep them consistent at
  `AWAITING_SELLER_CONFIRMATION`.
- The fan-out is intended and must NOT be deferred or unwound. The code is
  correct; the two P2 tests encode the **pre-fan-out** P2 reality and are now
  stale.

Consequence: the contract a `PAID` headline is no longer reachable via the
single-seller happy path the moment payment succeeds — the order moves
straight to `AWAITING_SELLER_CONFIRMATION`. This is the designed Somba order
lifecycle. Tests must assert the new headline.

---

### The fix (tier: junior — pure assertion swaps, no code change)

File: `apps/api/test/contract/commerce.contract.spec.ts`

**Edit 1 — line 89** (inside `it('POST /payments captures stripe payment')`):
```
BEFORE:  expect(res.body.data.order.status).toBe('PAID');
AFTER:   expect(res.body.data.order.status).toBe('AWAITING_SELLER_CONFIRMATION');
```

**Edit 2 — line 97** (inside `it('GET /orders/:id returns paid order')`):
```
BEFORE:  expect(res.body.data.status).toBe('PAID');
AFTER:   expect(res.body.data.status).toBe('AWAITING_SELLER_CONFIRMATION');
```

No other change. Do NOT rename the `it()` titles (keeps the audit trail; the
title "returns paid order" still describes a successfully-paid order). Do NOT
touch any source file. Leave `res.body.data.status` (payment) assertion at
`'captured'` on line 88 — that is the payment status and is correct.

**Diagnostic note on the GET 404 the PM saw:** when the suite is filtered to
`-t "paid"`, the upstream `POST /checkout` test is skipped, so `orderId` stays
undefined and `GET /orders/undefined` 404s — a filtering artifact, not a bug.
In the full suite both failures are the same `AWAITING_SELLER_CONFIRMATION`
mismatch (confirmed: `Tests: 2 failed, 45 passed, 47 total`). No GET-route
defect exists. Both edits above clear both failures.

**No other P2/P3 test or headline-derivation expectation is affected.** The
multi-seller split test (F6) passes — it asserts group structure, not headline.
Searched: no other assertion in the repo expects `'PAID'` as a post-payment
headline.

---

### Plan adherence — per unit

**U1 (engine spine + headline + codes) — PASS.**
- `TRANSITIONS` table matches plan §8 U1 cell-for-cell (15 from-states), incl.
  `ON_HOLD → RESCHEDULE → SORTED` re-release edge.
- `deriveHeadline()` returns `{ status, partial }`; partial rule matches §8
  (`activeStatuses.size > 1 && status ∈ {OUT_FOR_DELIVERY, DELIVERED,
  PARTIALLY_REFUNDED}`). `OUT_FOR_DELIVERY` branch correctly excludes
  CANCELLED/REFUNDED before sizing the active set.
- `transition()` guard → `STATE.ILLEGAL_TRANSITION` (409); not-found →
  `ORDER.NOT_FOUND` (404); `failReason` correctly NOT written to the item.
- `override()` bypass present, audit deferred to controller `@Audit()`. Correct.
- 3 `FULFILMENT.*` codes + FR/EN locales added; i18n-check green.
- 9 REPO tokens added.

**U2 (repos + ZONE + P2 writer retrofit) — PASS.**
- 10 interfaces + 10 mock repos + DI providers + exports; orphaned `REPO.ZONE`
  now registered.
- COD two-field stock-commit kept verbatim (reservedQty + stockQty) per §0.1-1.
- Both P2 writers routed through `transition()` (`PAYMENT_CAPTURED`,
  `COD_PLACED`, sweep `TTL_EXPIRE`); `orders.service.toDto` reads `head.status`
  / `head.partial`; `partialDelivery?: boolean` on OrderDto.
- ZONE refactor: `mockStore.table('zones')` removed; `IZoneRepository.findByCity`
  used; `MockStore` injection removed; ZONE_UNAVAILABLE hard-fail preserved.
- `autoProcess` wiring correctly deferred to U3 (FulfilmentModule did not exist
  in Bundle A) — TODO left, then removed in U3. Acceptable bundle sequencing.

**U3 (fan-out + NotificationService + autoProcess wiring + seller ready/flag) — PASS.**
- `autoProcess()` implements §2.2 exactly: PAID→COMMIT_INVENTORY→
  AUTO_PROCESSING, COD already-AUTO_PROCESSING handled by the no-op guard
  (re-reads, skips if not AUTO_PROCESSING), then NOTIFY_SELLER + per-seller
  `new_order_item` notify. Terminal set {CANCELLED, REFUNDED} skipped.
- Wired into both payment branches; TODO(U3) removed (confirmed clean).
- `flagUnavailable()` restores `stockQty` only (reserved zeroed at payment) per
  §0.1-1; refund method derived from provider (stripe/airtel/manual).
- NotificationService is the thin in-app recorder + mock push fire-and-forget
  per §1.7. Engine-ownership rule observed (OrderEngineService in each module's
  providers, not global).

**U4 (rider service/controller/POD/COD/earnings) — PASS.**
- Route ordering verified: 4 static routes (`availability`, `cod/summary`,
  `earnings`, `tasks`) declared before 5 `tasks/:id/*` param routes — no
  static-vs-param collision (§0.1-5).
- POD: OTP `/^\d{4}$/`, empty→`FULFILMENT.INVALID_POD` 422; `@Idempotent()` on
  pod. COD variance non-blocking, stored for remittance. Seller accrual
  (gross=qty*unitPrice, commission=0, net=gross, codGated by provider) + rider
  accrual (`rider_task_fee.usd`, period=isoWeek) per §2.6.
- `out_for_delivery` event = idempotent no-op (item already OUT_FOR_DELIVERY).

**Engine routing — PASS (hard requirement).** Grep confirms **zero** direct
`orderItemRepo.update({ itemStatus })` writes anywhere outside
`order-engine.service.ts`. All 11 transition call sites (seller, payments,
rider, fulfilment, rider-assignment, orders-sweep) go through `transition()`.

---

### Integration with already-shipped phases (P1/P2)

- P2 commerce contract: cart→checkout→payment chain still works end-to-end;
  the only delta is the (correct) post-payment headline. No API path/shape
  change to `POST /payments` or `GET /orders/:id` — only the value of a
  state field that the design intends to change.
- P1 RBAC/guards, idempotency interceptor, locale pipeline: untouched and
  green (i18n-check passes with 46 codes FR+EN).

---

### Next action

1. **Fix round 1 (junior):** apply the 2 assertion swaps above. Run
   `npm test --workspace apps/api` → expect 47/47 green. Commit:
   `test(api): update P2 commerce contract headline to post-fan-out AWAITING_SELLER_CONFIRMATION (P3 fix round 1)`.
2. On green, **proceed to Bundle C** (U5 warehouse + U6 returns/admin/finance
   per the plan) — no blocker. Bundle C does not depend on this assertion fix
   beyond a green baseline.

---

## Full phase verification (U1-U8)

**Date:** 2026-06-08
**Scope:** all of P3 Fulfilment (U1-U8) merged to `feat/somba-build` (HEAD `3f1b78a`).
U5-U8 plan adherence (new this pass; U1-U4 passed in batch 1-2 above), epic P3
acceptance-criteria fulfilment, and cross-phase integration with P1/P2.
**Baseline:** `npm test --workspace apps/api` → **157/157, 11 suites, 0 fail**;
`node scripts/i18n-check.mjs` → PASSED (46 codes FR+EN); typecheck green
(re-run by me on the canonical tree, not trusting the build note).
**Verdict:** **PASS** (clean for QA). Two non-blocking carry-forward items for
P10 (already flagged by the dev) and one minor contract-shape note for P9 — none
block QA or the chain; all logged below. No fix round required.

### U5-U8 plan adherence (per unit)

**U5 (warehouse domain) — PASS.** `inbound/receive/sort/createBatch/dispatch/
reassignRider/reschedule/dashboard` all present and match §2.5/§2.7. Every item
status change routes through `orderEngine.transition()` (`WAREHOUSE_EXCEPTION`,
`SORT`, `DISPATCH`, `RESCHEDULE`, `MAX_ATTEMPTS`). `reschedule` reads
`max_delivery_attempts` (default 3) and forks SORTED vs ON_HOLD correctly.
Controller route order is static-before-param exactly per §0.1-5 (inbound,
dashboard, receive, sort, batches; then batches/:id/dispatch, reassign-rider,
tasks/:id/reschedule). RBAC `@Roles('warehouse')`/`@Capabilities('warehouse_ops')`,
`@Idempotent()` on dispatch, `@Audit('reassign_rider','dispatch_batch')` all present.

**U6 (returns + admin override) — PASS (with one minor note, below).** Buyer
request → admin resolve → warehouse disposition → refund chain matches §2.8
cell-for-cell. 7-day window guard throws `RETURN.WINDOW_EXPIRED` (422); duplicate
open return → `CONFLICT` (409); DELIVERED guard delegated to the engine
(`RETURN_REQUEST` illegal-transition). conditionOk=true path: refund row created
(method from provider stripe/airtel/manual, amount=qty*unitPrice) → `REFUND`
transition → REFUNDED + buyer notify. reject → `RETURN_REJECT` back to DELIVERED.
Admin override uses `orderEngine.override()` (the sole guard-bypass) with
`@Audit('order_override','order_item')` + `@Capabilities('manual_order_override')`
and an ownership check (item.orderId === :id). Audit on resolve/intake present.

**U7 (COD remittance + reconciliation, Δ2) — PASS (carry-forward P10, below).**
`createRemittance` sums uncollected COD payments (provider=cod,
collectedByRiderId, codReconciledAt null). `reconcile`: `ALREADY_RECONCILED`
guard (409); variance = received − expected; zero-variance → `reconciled` +
each matching COD payment set `captured`/`codReconciledAt`/`codRemittanceId` +
`seller_earnings.codGated` flipped false (the P4 accrual-eligibility edge);
nonzero → `disputed`, no gating change. `@Idempotent()` +
`@Audit('reconcile_cod','cod_remittance')` present. This satisfies the Δ2
"reconciliation gates payout accrual" criterion.

**U8 (seed + tests) — PASS.** Fixtures seeded: `wh_kin` warehouse;
`usr_rider1.riderOnline=false` + new online `usr_rider2`; `max_delivery_attempts`
(3) + `rider_task_fee` ($1.50). Engine unit spec asserts every legal transition,
illegal→`STATE.ILLEGAL_TRANSITION`, override bypass, and the `deriveHeadline`
partial flag (12 override refs confirm bypass coverage). Full-chain contract spec
(`describe.skip` in live) drives all 8 steps end-to-end: stripe pay→fan-out→
seller ready→auto-assign rider2→pickup→warehouse receive/batch/sort/dispatch→POD
photo→DELIVERED+accruals→return→admin approve→disposition→REFUNDED; COD branch
through POD+codAmountCollected→remittance create→zero-variance reconcile→captured
+ re-reconcile 409; failed-delivery→reschedule→SORTED. RBAC 403s asserted at each
boundary. 157/157 green on the canonical tree (re-run by me).

### Epic P3 acceptance criteria — per-criterion result

| Criterion | Result | Evidence |
|---|---|---|
| Seller ready / flag-unavailable | **MET** | U3 markReady/flagUnavailable; restores stockQty only (reserved zeroed at P2 payment); refund row; engine transitions |
| Zone rider auto-assign (Δ6) + manual reassign | **MET** | autoAssign (pickup, seller city) + autoAssignBatch (delivery, zone→city); `/warehouse/batches/:id/reassign-rider` audited; contract test asserts rider2 auto-assigned |
| Rider task status + POD (otp/photo/signature) + COD collect | **MET** | U4 capturePod (otp `/^\d{4}$/`, photo/signature non-empty), INVALID_POD 422, COD codCollectedAt/collectedByRiderId, `/rider/cod/summary` |
| Warehouse receive(+exceptions)/sort/batch/dispatch | **MET** | U5; exception→ON_HOLD; SORT→SORTED; createBatch+autoAssignBatch; dispatch→OUT_FOR_DELIVERY + buyer notify |
| Failed-delivery + reschedule + max-attempts | **MET** | DELIVERY_FAIL→FAILED_DELIVERY; reschedule<max→SORTED, ≥max→ON_HOLD; step 8 contract test |
| Returns request (7-day Δ5) → admin approve → intake → refund | **MET** (impl proxy, see P10) | U6 full chain + REFUNDED; window uses item.createdAt proxy in mock (see carry-forward) |
| COD remittance + reconciliation (Δ2) gating payout accrual | **MET** (gating scope, see P10) | U7; reconcile flips codGated; carry-forward on flip scope |
| All status changes via the guarded engine | **MET (hard req)** | grep: zero `orderItemRepo.update({itemStatus})` outside `order-engine.service.ts`; 11 transition call sites + 1 override |
| FR/EN coverage | **MET** | i18n-check 46 codes FR+EN; 3 FULFILMENT.* codes added; no hardcoded user strings (backend returns machine codes) |
| **G1** (single guarded write path) | **RESOLVED** | confirmed grep-clean; P2 writers retrofitted in U2 |
| **G3** (partial headline) | **RESOLVED** | `deriveHeadline → {status,partial}`; `OrderDto.partialDelivery`; unit-tested |

### Cross-phase integration

**P2 — clean.** Payment fan-out wires `fulfilment.autoProcess()` into both
stripe/airtel and COD capture branches; post-payment headline is
`AWAITING_SELLER_CONFIRMATION` and identical across `POST /payments` and
`GET /orders/:id` (the AWAITING_SELLER_CONFIRMATION contract, ruled in batch 1-2).
COD two-field stock-commit preserved. commerce.contract.spec still green. No API
path/shape change to P2 endpoints.

**P1 — clean.** Envelope, idempotency interceptor, RBAC roles+capabilities, zod
validation, locale pipeline, audit decorator — all reused, no parallel patterns
introduced. New repos follow the exact P1 IBaseRepository/MockBaseRepository
pattern; `REPO.ZONE` (orphaned in P1) now registered. Engine-ownership rule
(§0.1-7) observed — `OrderEngineService` provided per-module, not globalised.

### Deviations / notes

- **N1 (MINOR, contract shape, carry to P9 — not a fix round):** plan §7.4 types
  `POST /admin/orders/:id/override` response as `OrderDto`; the implementation
  returns the bare `OrderItem` (`admin.service.overrideOrder`). Override has unit
  coverage but no contract-endpoint test, so it stayed unsurfaced. Not blocking
  P3 QA (no consumer yet). **Decide at P9 admin-dashboard planning:** either align
  the impl to return the recomputed `OrderDto` (preferred, matches every other
  order surface) or amend the contract. Logged for the P9 plan; do not fix in P3.

### Carry-forward items

**To P10 (live-cutover SQL — both already flagged by the U5-U7 dev, confirmed
correct to defer; mock behaviour is correct):**
1. **Returns window reference.** `requestReturn` uses `item.createdAt` as the
   delivered-time proxy because `OrderItem` carries no `deliveredAt` in mock. P10
   must add `delivery_tasks.proof.receivedAt`→`deliveredAt` (schema note §5.3
   already records the proof JSON) and switch the window math to the real
   delivered timestamp. Guard logic itself is correct.
2. **COD `codGated` flip scope.** `reconcile` currently flips **all**
   `seller_earnings` rows with `codGated=true` (safe under controlled mock data,
   green in tests). The proper SQL path must scope the flip to earnings for the
   order items belonging to the reconciled remittance's payments — the
   `ISellerEarningRepository.findByOrderItemId` finder already exists for this.
   P10 must rewrite the flip to join by orderId/orderItemId. **P4 dependency:**
   P4 reads `codGated` to gate clearance — P4 must not assume the flip is
   per-order until P10 fixes the scope; for the mock demo it is fine.

**To P4 (finance):**
3. **Accrual hooks are live.** `seller_earnings` rows are created on POD
   (gross=qty*unitPrice, commission=0, net=gross, status pending,
   `codGated`=provider==='cod') and `rider_earnings` on POD (flat `rider_task_fee`,
   period=ISO week). P4 owns commission math (Δ4) + 48h clearance + payout
   lifecycle. The `codGated=false` edge (set at COD reconcile) is the
   eligibility signal P4 consumes — subject to the scope fix in item 2.

### Next action

Status flipped **READY_FOR_QA**. Route to qa-specialist for the P3 fulfilment
module (`qa_cadence: per_module`). N1 + carry-forwards 1-3 are tracked here, not
QA-blocking.

---

## QA review

**Verdict:** QA_REPORTED
**Build round reviewed:** initial (full P3, U1-U8 merged @ `1bca9ef`)
**How it was verified:** Booted the API in mock mode on PORT 3000 (`npm run
dev:api`, port owned + released). Logged in all roles from seeded users
(`aline@example.cd` buyer, `seller@example.cd`/`seller2@example.cd` sellers,
`rider@example.cd` offline rider1, `rider2@example.cd` online rider2,
`wh@example.cd` warehouse, `admin@somba.cd` super_admin, `sub@example.cd`
sub_admin; all password `Passw0rd!`). Exercised end-to-end with live curl:
stripe pay → fan-out (headline parity POST /payments vs GET /orders/:id) →
seller ready → zone auto-assign (rider2 online, rider1 skipped) → pickup leg
(accept/collected/at_warehouse) → warehouse receive/sort/batch/dispatch →
POD (otp/photo/signature, INVALID_POD 422) → DELIVERED + rider/seller accruals
→ returns request (window + duplicate CONFLICT) → admin approve → warehouse
disposition → REFUNDED + refund row; full COD branch (pending_cod → POD with
codAmountCollected → cod/summary → remittance create → zero-variance reconcile
→ captured + re-reconcile 409 ALREADY_RECONCILED; separate disputed
non-zero-variance path → disputed, no gating); seller flag-unavailable →
CANCELLED + stock restore + headline recompute; warehouse exception → ON_HOLD;
failed delivery → FAILED_DELIVERY → reschedule → SORTED; admin override; RBAC
at every boundary (wrong role/cap → RBAC.FORBIDDEN 403, cross-seller/cross-rider
ownership → RBAC.FORBIDDEN / FULFILMENT.TASK_NOT_YOURS, no token → 401);
validation (bad enum → VALIDATION.FAILED); idempotency (POD replay no double
accrual). Re-ran on the canonical tree: `npm test --workspace apps/api` →
**157/157, 11 suites**; `npm run typecheck` → EXIT 0; `node scripts/i18n-check.mjs`
→ PASSED (46 codes FR+EN). Engine-routing grep → zero direct
`orderItemRepo.update({itemStatus})` outside `order-engine.service.ts`.

The known carry-items were observed and are NOT re-reported as findings: N1
(admin override returns bare `OrderItem` not `OrderDto` — confirmed, keys are
item fields; deferred to P9); the two P10 carry-forwards (returns window uses
`item.createdAt` proxy; `codGated` flip scope flips all gated rows).

### Findings (all of them, every severity)

1. **[MAJOR] Reschedule → re-delivery is a dead end; MAX_ATTEMPTS is unreachable**
   - **Where:** `apps/api/src/domains/warehouse/warehouse.service.ts:249-277`
     (`reschedule`) + `:103-144` (`sort`) + `:173-221` (`dispatch`);
     `apps/api/src/engine/state-machine.ts:53-63` (`SORTED`/`FAILED_DELIVERY`
     transition rows).
   - **What:** On reschedule (`attempts < max`), the item goes
     `FAILED_DELIVERY → SORTED` and the delivery task is updated to
     `{ batchId: null, status: 'assigned' }` — i.e. detached from its batch.
     There is no endpoint that re-attaches a detached delivery task to a new
     batch: `sort` is the only attach path and it first calls
     `transition(SORT)` which is only legal from `AT_WAREHOUSE`. The item is
     now `SORTED`, so re-`sort` throws `STATE.ILLEGAL_TRANSITION` (verified
     live). `dispatch` only processes tasks already linked via
     `findByBatchId`, so a fresh batch never picks up the orphaned task.
   - **Why it fails:** Plan §2.7 + §10 require the failed → reschedule → SORTED
     → (re-dispatch) → second attempt → eventually `MAX_ATTEMPTS → ON_HOLD`
     loop to be functional. As built, a rescheduled item is permanently stuck
     at SORTED with a batchless task; it can never reach OUT_FOR_DELIVERY again,
     so a 2nd/3rd failure (and therefore the `attempts >= max → ON_HOLD` path)
     can never occur through the normal flow. The U8 contract test stops at
     "reschedule → SORTED" (test/contract/fulfilment.contract.spec.ts:689) and
     never re-dispatches, so the dead end was never surfaced.
   - **Root cause:** Missing re-batch path for an already-SORTED item.
     `sort`'s attach logic is gated behind the `SORT` transition, which assumes
     the item arrives fresh from `AT_WAREHOUSE`; the reschedule path produces a
     `SORTED` item that the attach logic cannot service.
   - **Recommended fix (for the architect):** Decouple "attach task to batch"
     from the `SORT` transition. Options: (a) in `sort`, if the item is already
     `SORTED` (rescheduled), skip the `transition(SORT)` and just (re)attach the
     delivery task + reset its `status` to `assigned`/`batchId`; or (b) add an
     explicit re-batch endpoint (e.g. `POST /warehouse/sort` made idempotent
     for SORTED items, or a dedicated `attach-to-batch`); or (c) have
     `createBatch`/`dispatch` for a zone auto-pull orphaned SORTED delivery
     tasks for that zone. Whichever path is chosen, add a contract-test step
     that drives fail → reschedule → re-dispatch → fail again ×N →
     `MAX_ATTEMPTS → ON_HOLD` so the loop is proven.

2. **[MAJOR] `codAmountCollected` from POD is silently discarded**
   - **Where:** `apps/api/src/domains/rider/rider.service.ts:148-156`
     (`capturePod` COD branch) + `:269-303` (`codSummary`, `amountCollected`
     hardcoded `null` at :294). DTO accepts it:
     `packages/contracts/src/dto/rider.dto.ts` (`zPodReq.codAmountCollected`).
   - **What:** POD accepts `codAmountCollected` but the service only writes
     `collectedByRiderId` + `codCollectedAt` on the payment; the actual amount
     the rider collected is never persisted anywhere. `cod/summary` returns
     `amountCollected: null` for every delivery (verified live: POD sent 19.99,
     summary shows `amountCollected: null`).
   - **Why it fails:** Plan §2.6 step 2 ("push the amount into the rider's
     running COD owed") and §6 ("Accept and store collected amount … record
     `variance` later at remittance") both require the collected amount to be
     persisted so reconciliation can compare rider-collected vs cash-remitted.
     As built, the rider-collected figure is lost, so the variance computed at
     reconcile (`amountReceived − amountExpected`, where `amountExpected` is the
     full `payment.amount`) cannot distinguish "rider collected the right amount
     but remitted short" from "rider under-collected at the door" — the audit
     trail Δ2 depends on is incomplete.
   - **Root cause:** The COD branch in `capturePod` drops the `codAmountCollected`
     field; no column/field on payment or task captures it.
   - **Recommended fix (for the architect):** Persist `codAmountCollected` on
     POD — e.g. `payment.codAmountCollected` (or on the delivery task proof) —
     and surface it in `cod/summary.deliveries[].amountCollected`. Add the
     schema note for P10 (live column) alongside the existing proof note §5.3.
     Reconcile can then compare collected vs remitted explicitly.

3. **[MAJOR] `deriveHeadline` never yields `PARTIALLY_REFUNDED`; fully-refunded order reports `CANCELLED`**
   - **Where:** `apps/api/src/engine/state-machine.ts:79-99` (`deriveHeadline`).
   - **What:** Two related defects in the headline rule:
     (a) An order whose items are all `REFUNDED` (or a mix of CANCELLED +
     REFUNDED) returns headline `CANCELLED` (line 82) — verified live: a
     single-item order that went DELIVERED → … → REFUNDED reported
     `order.status = CANCELLED`. (b) A mixed `[DELIVERED, REFUNDED]` order
     filters REFUNDED out of the active set (line 88) and reports `DELIVERED`,
     masking the refund entirely. `PARTIALLY_REFUNDED` is referenced only in the
     `partial`-flag predicate (line 96) but is **never produced** as a `status`
     for any input, even though it is a valid `ORDER_STATUS`
     (`packages/contracts/src/enums.ts:44`).
   - **Why it fails:** Plan §2.8.3 explicitly states the headline "may become
     `PARTIALLY_REFUNDED` at order level via headline rule". A fully-refunded
     post-delivery order being reported as `CANCELLED` conflates it with a
     pre-fulfilment cancellation (different buyer/seller/finance semantics), and
     a partially-refunded order showing `DELIVERED` hides the refund from the
     buyer and from P4 finance.
   - **Root cause:** `deriveHeadline` has no REFUNDED-aware branch; REFUNDED is
     treated identically to CANCELLED (terminal-ignore) instead of as a distinct
     refunded/partially-refunded headline.
   - **Recommended fix (for the architect):** Add REFUNDED handling before the
     CANCELLED-collapse: if any item is REFUNDED and at least one non-REFUNDED
     non-CANCELLED item exists → `PARTIALLY_REFUNDED`; if every non-CANCELLED
     item is REFUNDED → `REFUNDED` (or `PARTIALLY_REFUNDED` if some were
     CANCELLED). Keep all-CANCELLED → `CANCELLED`. Extend the U8 engine unit
     spec (`test/unit/order-engine.spec.ts`) with `[DELIVERED, REFUNDED]` and
     all-`REFUNDED` cases. Note: this is a small, contained engine change, not a
     redesign.

4. **[MINOR] `sort` with no `batchId` and no open building batch orphans the delivery task**
   - **Where:** `apps/api/src/domains/warehouse/warehouse.service.ts:113-141`
     (`sort`).
   - **What:** When `sort` is called without `batchId` and no `building` batch
     exists, the code creates a delivery task with `batchId: null` and leaves it
     orphaned (verified live: sorting before any batch existed produced a task
     dispatch later reported `taskCount: 0` for). Plan §2.5.3 says "else
     create/attach to an open building batch for the delivery zone" — the impl
     does not create a batch when none exists.
   - **Why it fails:** Plan §2.5.3 deviation; produces a silently-stranded
     delivery task on a non-canonical (but valid) operator ordering. Low impact
     because the canonical flow creates the batch first then sorts with
     `batchId`, but it is a latent foot-gun.
   - **Root cause:** `sort` falls back to "first building batch" only; no
     create-batch-for-zone fallback as the plan prescribes.
   - **Recommended fix (for the architect):** Either implement the
     create-an-open-building-batch-for-the-delivery-zone fallback per §2.5.3, or
     (if the canonical flow is intentionally batch-first) make `batchId`
     required on `sort` and reject the no-batch case with a clear error rather
     than orphaning the task. This finding also intersects with finding 1's
     re-batch fix — solve them together.

### Acceptance criteria
- [x] Seller ready / flag-unavailable (CANCELLED + refund row + stock restore + headline recompute)
- [x] Zone rider auto-assign (Δ6) — rider2 online picked, rider1 offline skipped — + manual reassign (audited)
- [x] Rider task status + POD (otp/photo/signature; INVALID_POD 422) + COD collect (collectedByRiderId/codCollectedAt set) — **but** collected amount not persisted (finding 2)
- [x] Warehouse receive (clean + exception → ON_HOLD) / sort / batch / dispatch (→ OUT_FOR_DELIVERY + buyer notify)
- [ ] Failed-delivery + reschedule + max-attempts — fail→FAILED_DELIVERY and reschedule→SORTED work, but **re-dispatch and MAX_ATTEMPTS are unreachable** (finding 1)
- [x] Returns request (7-day Δ5; duplicate CONFLICT) → admin approve → intake → refund (→ REFUNDED + refund row); window proxy is a known P10 carry
- [ ] COD remittance + reconciliation (Δ2) gating payout accrual — reconcile/dispute/gating/409 all work, but the **order/refund headline for refunded orders is wrong** (finding 3) and rider-collected amount is dropped (finding 2)
- [x] All item-status changes via the guarded engine (grep-clean; illegal → STATE.ILLEGAL_TRANSITION 409)
- [x] RBAC at every endpoint (wrong role/cap → RBAC.FORBIDDEN 403; cross-owner → FORBIDDEN/TASK_NOT_YOURS; no token → 401)
- [x] FR/EN coverage (i18n-check 46 codes; FULFILMENT.* present both locales; backend returns machine codes by design, envelope `{ok,error:{code,requestId}}`)
- [x] `npm test` 157/157 green; typecheck EXIT 0; i18n-check PASSED

### Next action
Three MAJOR + one MINOR → verdict **QA_REPORTED**. Architect to read findings +
current code, design Fix plan round 2 (findings 1, 3, 4 are contained engine/
warehouse-service changes — likely senior; finding 2 spans DTO+service+summary).
All four are point-fixes, not redesigns. Re-QA after the fix round.
