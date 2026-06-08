---
slug: somba-p4-finance
project: somba
phase: 4
mode: SCRATCH
owner: architect
status: READY_FOR_BUILD     # FINALIZED 2026-06-08 — P3 accepted (fix round 2 merged); reconciled against current code
finalize_gate: "CLEARED 2026-06-08. P3 accepted (fix round 2 merged, 166 tests green). Re-read rider.service.capturePod (accrual block now at lines 178-189; codAmountCollected persisted line 157), cod-reconciliation.reconcile (broad codGated flip confirmed lines 132-145), deriveHeadline (REFUNDED/PARTIALLY_REFUNDED aware — confirmed state-machine.ts L79-116). All U1-U6 before/after states match current code. See §0.6 reconciliation log."
max_parallel: 1            # backend-only phase → one developer, sequential units (CLAUDE.md §7 concurrency)
qa_cadence: per_module     # Finance is a complete backend module; QA fires once, after all units merge, before P4 closes
fix_round: 0
depends_on: P3
updated: 2026-06-08
---

# Plan — Phase 4: Finance (backend, mock mode)

Commission (Δ4) + seller_earnings 48h clearance + payout lifecycle ($10 min Δ4)
+ rider earnings weekly period + analytics aggregation. Backend-only, mock mode.
Drafted from the merged P1/P2/P3 code on `feat/somba-build` (HEAD `3f1b78a`,
157 tests green) and the architecture spec §4/§5.4/§6/§17, Δ2/Δ4.

This plan is **byte-precise**. The developer makes zero decisions. Every file,
contract, error code, locale string, setting key, fixture and test is specified.

---

## 0. State of the world this plan builds on (read before building)

**0.1 — What P3 already shipped that P4 consumes (do NOT re-implement):**
- `seller_earnings` rows ARE ALREADY created on POD in
  `apps/api/src/domains/rider/rider.service.ts` → `capturePod()` (lines ~174-186):
  `{ sellerId, orderItemId, gross = qty*unitPrice, commission: 0, net = gross,
  status: 'pending', codGated: provider==='cod', clearedAt: null, payoutId: null }`.
  **P4 owns the commission math** — U2 moves this accrual into a new
  `SellerEarningService.accrueOnDelivery()` and computes the real commission/net.
- `rider_earnings` rows ARE ALREADY created on POD in the same `capturePod()`
  (lines ~188-197): `{ riderId, taskId, amount = rider_task_fee.usd ?? 1.5,
  status: 'accrued', period: isoWeek(now) }`. **P4 keeps this as-is** but adds
  the read endpoint contract (`GET /rider/earnings` already exists in P3 —
  U4 only adds the period-filtered query already present; P4 adds NO rider write).
- `cod-reconciliation.service.reconcile()` ALREADY flips `seller_earnings.codGated
  → false` on zero-variance reconcile (the eligibility edge P4 consumes). **Carry-
  forward item 2** (P3 review): the flip is currently *broad* (flips ALL
  `codGated=true` rows, safe under controlled mock data). **P4 MUST treat
  `codGated=false` as the only signal it reads and MUST NOT assume the flip is
  per-order.** P4's clearance logic gates on `codGated === false` regardless of
  scope, so it is correct now in mock and survives the P10 SQL scope fix
  (item 0.4 below).
- `platform_settings` fixture already seeds `default_commission_rate {rate:10.0}`
  and `payout_schedule {cadence:"weekly", clearance_hours:48, min_payout_usd:10}`.
  **P4 reads these; do NOT re-seed them.**
- `commissions.json` and `payouts.json` fixtures exist as empty arrays `[]`
  (auto-loaded by `MockStore` from filename → table). P4 seeds rows into them (U6).
- `ID_PREFIX.commission='comm'`, `ID_PREFIX.payout='pout'`, `ID_PREFIX.earning='se'`,
  `ID_PREFIX.riderEarning='re'` already exist in `packages/contracts/src/id-prefixes.ts`.
  **Do NOT add prefixes.**
- `CAPABILITY` already includes `approve_payout` and `configure_settings`.
  **Do NOT add capabilities.**
- `ERROR_CODE` already includes `'PAYOUT.BELOW_MINIMUM'` and both FR+EN labels
  exist in `errors.json`. P4 adds the remaining payout/commission codes (U1).

**0.2 — What does NOT exist yet (P4 creates):**
- No `COMMISSION` or `PAYOUT` repo token in `apps/api/src/config/constants.ts`.
- No commission/payout repository interfaces or mock implementations.
- No `ISellerEarningRepository.findByStatus` / `findClearable` / `findByPayoutId`
  finders, no `IRiderEarningRepository` period finder beyond `findByRider`.
- No `FinanceController` (FinanceModule currently exports only the P3
  `CodReconciliationService`, no controller).
- No `CommissionService`, `SellerEarningService`, `PayoutService`,
  `AnalyticsService` (the arch §2.1 `shared-services/analytics.service.ts` slot
  is empty — P4 creates it as a finance-domain service, see U5 note).
- No `engine/jobs/` directory and no `payout-clearance.job.ts`.
- No finance DTOs (`packages/contracts/src/dto/finance.dto.ts`).
- No `finance` locale namespace (none needed — see §6 i18n: finance returns
  machine codes; labels go in `enums.json`/`errors.json`).

**0.3 — codGated semantics (canonical for this plan):**
A `seller_earnings` row is **eligible to begin its 48h clearance clock** iff
`codGated === false`. Non-COD earnings are created with `codGated=false`
(eligible immediately at delivery). COD earnings are created with `codGated=true`
and flipped to `false` only by `cod-reconciliation.reconcile()` on zero-variance
reconcile. **The clearance job (U4) and any "cleared" computation reads ONLY
`codGated`; it never re-derives COD state.** This is the contract that makes P4
correct in mock now and immune to the P10 flip-scope fix.

**0.4 — P10 dependency note (design-forward, no action in P4):**
The P3 carry-forward (review item 2) will, in P10, narrow the `codGated` flip to
the specific order items of the reconciled remittance. Because P4 only ever reads
the boolean `codGated` flag (never re-computes which earnings a remittance covers),
**the P10 SQL fix changes WHICH rows get flipped, not HOW P4 reacts.** P4 needs no
change when P10 lands. Do NOT have P4 re-scan payments/remittances to decide
clearance eligibility — that would couple P4 to the flip scope and break this
guarantee. Gate on `codGated` only.

**0.6 — Reconciliation log (finalize pass, 2026-06-08, against current `feat/somba-build`):**
Re-read every file P4 touches/consumes after P3 fix round 2 merged. Findings:
- `rider.service.capturePod()`: the inline seller_earnings accrual block is now at
  **lines 178-189** (the `const isCodPayment = payment?.provider === 'cod';`
  through the `sellerEarningRepo.create({...})` call). U2's "replace lines ~174-186"
  is conceptually correct — the block to replace is precisely the
  `const isCodPayment = ...` declaration plus the immediately-following
  `await this.sellerEarningRepo.create({...})` call. The rider-earnings block
  (lines 191-200) stays. `codAmountCollected` is now persisted at POD (line 157)
  — this does NOT affect P4 (P4 reads codGated, not codAmountCollected). No change.
- `sellerEarningRepo` is injected in rider.service constructor (line 24) and used
  ONLY in the accrual block — confirmed via grep. U2's "remove the
  `sellerEarningRepo` constructor dep + its `ISellerEarningRepository` import"
  is correct (also remove the unused import on line 7).
- `cod-reconciliation.reconcile()` flips `codGated → false` BROADLY (all
  `codGated===true` rows, lines 132-145) — confirms §0.1 item 2 + §0.3/§0.4.
  P4's codGated-only gate is correct now and survives the P10 scope narrowing.
- `deriveHeadline(itemStatuses): { status, partial }` is REFUNDED/PARTIALLY_REFUNDED
  aware (state-machine.ts L79-116: REFUNDED branch precedes DELIVERED short-circuit;
  PARTIALLY_REFUNDED when some refunded + some live). E6 GMV branch
  (`status ∈ {DELIVERED, PARTIALLY_REFUNDED}`) is therefore valid against the real
  headline values. No change to §4 E6.
- `OrderEngineService.deriveHeadline(itemStatuses)` is a public method (L71) — but
  P4 analytics reads `order.status` (already-persisted headline), NOT re-derives;
  no engine call needed. Confirmed.
- `AdminModule` ALREADY imports `FinanceModule` (admin.module.ts L9) and provides
  `OrderEngineService` + `AdminService` (L11). U3's "no new import needed; confirm
  PayoutService/AnalyticsService exported from FinanceModule" is correct.
- `RiderModule` imports `[FulfilmentModule]` and provides `OrderEngineService`
  directly (rider.module.ts). U2 must change `imports` to
  `[FulfilmentModule, FinanceModule]` (import from `../finance/finance.module`).
- `ID_PREFIX` has `commission:'comm'`, `earning:'se'`, `payout:'pout'`,
  `riderEarning:'re'` (id-prefixes.ts L27-30). Confirmed — do NOT add.
- `CAPABILITY` has `approve_payout`, `configure_settings` (capabilities.ts L11-12).
  Confirmed — do NOT add.
- `ERROR_CODE` has `'PAYOUT.BELOW_MINIMUM'` (error-codes.ts L47); NO
  `PAYOUT.NOTHING_TO_REQUEST` yet — U1 adds it as specified.
- `apps/api/src/utils/money.ts` exports `formatDual` only — NO `round2`. U1 adds
  `round2` exactly as §1.6 / U1 note specifies (no STUCK needed; the helper is
  absent, so add it).
- **CORRECTION — seller payout method snapshot field name:** the seller profile
  field is **`payoutDetails`** (camelCase) on `ISellerProfileRepository`, NOT
  `payout_details`. In §2.3 Request step 4 and U3's `requestPayout`, read the
  snapshot from `profile.payoutDetails` (load via `REPO.SELLER_PROFILE`
  `findByUserId(sellerId)` — confirm the finder name in the interface; if the
  finder is `findByUser`/`getByUserId`, use the actual name — this is a lookup,
  not a decision). Store `method = profile?.payoutDetails ?? null`.
- `seller_earnings` interface has `findBySeller` + `findByOrderItemId` only
  (confirmed) — U1 adds `findByStatus`, `findClearableForPayout`, `findByPayoutId`.
- `rider_earnings` interface has `findByRider` only (confirmed) — P4 adds NO
  rider-earning finder (U4 confirmed read-only; §2.4 unchanged).
- Existing tests: contract dir has account/auth/commerce/fulfilment/system/throttler;
  unit dir has auth/envelope/idempotency/order-engine/roles. U6's new files
  (finance.contract + 4 unit specs) do not collide. Baseline is **166 tests**
  (header) — U6 expects all green + new.

**0.5 — Clearance clock reference time (canonical):**
The 48h clearance window is measured from the **earning row's `createdAt`** for
non-COD earnings, and from the **`createdAt`** for COD earnings as well (the row
is created at delivery in both cases; COD merely adds the `codGated` gate on top).
Rationale: `seller_earnings` carries no `deliveredAt`; the row is created exactly
at POD (delivery), so `createdAt` IS the delivery time in mock. (P10 carry-
forward item 1 will add a real `deliveredAt` proxy for the *returns window*; the
clearance clock does NOT need it because the earning row's own `createdAt` is the
delivery instant.) **A COD earning's clearance clock therefore also runs from its
`createdAt`, but it cannot CLEAR until `codGated` is false** — i.e. clearance
requires BOTH `now - createdAt >= 48h` AND `codGated === false`.

---

## 1. Architectural decisions

1. **Finance services live in the `finance` domain module**
   (`apps/api/src/domains/finance/`), joining the existing
   `cod-reconciliation.service.ts`. New services: `commission.service.ts`,
   `seller-earning.service.ts`, `payout.service.ts`, `analytics.service.ts`.
   A new `finance.controller.ts` exposes the seller payout + earnings-summary
   routes and the analytics route owned by finance. **Rationale:** arch §2.1
   maps `domains/finance/` to `payout.service.ts commission.service.ts
   cod-reconciliation.service.ts`; we follow it exactly. Analytics is placed
   here (not in the empty `shared-services/analytics.service.ts` slot) because
   all KPI inputs are finance/order aggregates and it needs the finance repos;
   keeping it in the finance module avoids a cross-module provider tangle. This
   is a deliberate, contained deviation from the arch's `shared-services`
   placement, logged here so it is not a developer decision.

2. **Commission is resolved per-seller at accrual time** via
   `CommissionService.rateFor(sellerId)`: look up a `commissions` row with
   `sellerId = <id>` (per-seller override, Δ4); if none, look up the row with
   `sellerId = null` (platform default); if neither exists, fall back to the
   `platform_settings.default_commission_rate.rate` value (seeded 10.0). The
   `commissions` table is the source of truth; the setting is the bootstrap
   default. **A per-seller override row, when present, wins.** When multiple rows
   exist for the same `sellerId` (rate changes over time), the one with the
   latest `effectiveFrom` wins.

3. **Accrual ownership moves to `SellerEarningService.accrueOnDelivery()`**
   (U2). The P3 inline block in `rider.service.capturePod()` is replaced by a
   single call `await this.sellerEarnings.accrueOnDelivery(item, payment)`.
   This is the ONLY place commission is computed. Rider accrual stays inline in
   `capturePod()` (it is a flat fee, no finance logic) — P4 does NOT move it.

4. **Clearance is a scheduled sweep** (`@Cron`, `@nestjs/schedule` already in
   `app.module`) that promotes eligible `pending` earnings to `cleared`. It is
   also invokable synchronously by tests via a public method. **Rationale:** arch
   §1 / §2.1 lists `engine/jobs/payout-clearance.job.ts` as the in-process cron
   owner; we follow it. The job delegates to
   `SellerEarningService.sweepClearances(now)` so the logic is unit-testable
   without waiting on cron.

5. **Payout state machine** is a small explicit map inside `PayoutService`
   (not the order engine — different lifecycle). States:
   `requested → approved → paid` and `requested → rejected`. Illegal transitions
   throw `STATE.ILLEGAL_TRANSITION` (reused code). **Rationale:** reuse the
   existing error code; do not invent a payout-specific transition error.

6. **Money math** uses the existing `apps/api/src/utils/money.ts` rounding
   helper (`round2`) for every commission/net computation to avoid float drift.
   Read it; if it does not export `round2`, see U1 task note (U1 adds it).

7. **No new global state, no new design pattern.** Every repo follows the exact
   `MockBaseRepository` + DI-`useFactory`-token pattern in
   `data-source.module.ts`. Every controller follows the existing
   `@Roles`/`@Capabilities` + `ZBody`/`ZParam`/`ZQuery` + `@Audit`/`@Idempotent`
   pattern. No raw `mockStore.table()` access in services.

---

## 2. Flows affected (exact updated step sequences)

### 2.1 Seller-earnings accrual on delivery (REPLACES P3 inline accrual)
**Trigger:** `rider.service.capturePod()` after the item transitions to
`DELIVERED` (the existing `POD_CAPTURED` transition stays).
**New sequence (U2 replaces P3 lines ~174-186):**
1. `capturePod` transitions item → `DELIVERED` (unchanged).
2. `capturePod` calls `await this.sellerEarnings.accrueOnDelivery(item, payment)`
   where `item` is the `OrderItem` and `payment` is the `Payment | null` already
   loaded in `capturePod`.
3. `accrueOnDelivery`:
   a. `gross = round2(item.qty * item.unitPrice)`.
   b. `rate = await this.commission.rateFor(item.sellerId)` (percent, e.g. 10.0).
   c. `commission = round2(gross * rate / 100)`.
   d. `net = round2(gross - commission)`.
   e. `codGated = payment?.provider === 'cod'` (same rule as P3).
   f. create `seller_earnings` row:
      `{ sellerId: item.sellerId, orderItemId: item.id, gross, commission, net,
      status: 'pending', codGated, clearedAt: null, payoutId: null }`.
   g. return the created `SellerEarning`.
4. Rider accrual block in `capturePod` stays exactly as-is (flat fee).

**Idempotency note:** `capturePod` is already `@Idempotent()` on the controller;
the interceptor replays the whole response so accrual cannot double-fire on a
retried POD. No extra guard needed. (Defensive duplicate-accrual guard is NOT
added — it would contradict the idempotency interceptor and add untested paths.)

### 2.2 48h clearance sweep
**Trigger:** `@Cron(CronExpression.EVERY_HOUR)` in `payout-clearance.job.ts`,
plus synchronous test invocation.
**Sequence (`SellerEarningService.sweepClearances(now: Date)`):**
1. Read all `seller_earnings` with `status === 'pending'`
   (`sellerEarningRepo.findByStatus('pending')` — new finder, U1).
2. For each row, eligible iff: `row.codGated === false` AND
   `(now.getTime() - new Date(row.createdAt).getTime()) >= 48 * 3600 * 1000`.
   (48h read from `platform_settings.payout_schedule.clearance_hours`, default
   48 — see §3 for the exact read.)
3. For each eligible row: `update(row.id, { status: 'cleared',
   clearedAt: now.toISOString() })`.
4. Return `{ swept: <count cleared> }`.
No notification on clearance (silent; sellers see it via the earnings summary).

### 2.3 Payout request → approve/reject → paid
**Request (`POST /seller/payouts/request`, seller):**
1. Resolve seller = current user (role `seller`).
2. `available = sum(net)` of this seller's `seller_earnings` where
   `status === 'cleared'` AND `payoutId === null`
   (`sellerEarningRepo.findClearableForPayout(sellerId)` — new finder, U1).
3. If `available < min_payout_usd` (from `payout_schedule`, default 10) →
   throw `PAYOUT.BELOW_MINIMUM` (422).
4. Create `payouts` row `{ sellerId, amount: round2(available), fee: 0,
   status: 'requested', requestedAt: new Date().toISOString(),
   method: <seller payoutDetails snapshot>, rejectReason: null, approvedBy: null,
   paidAt: null }`. (method = the seller's `seller_profiles.payoutDetails` JSON
   [camelCase — see §0.6 correction]; load via `REPO.SELLER_PROFILE` by userId
   using the interface's actual finder name [look it up:
   `seller-profile.repository.interface.ts` — likely `findByUserId`; use the real
   name, do NOT guess]; if profile missing, store `null`.)
5. Mark every included earning `payoutId = <new payout id>` (so it is excluded
   from future requests; earnings stay `status: 'cleared'` until paid).
6. Notify the seller: `notify(sellerId, 'payout_requested', { payoutId, amount },
   'in_app')`.
7. Return `PayoutDto`.

**Admin approve (`POST /admin/payouts/:id/approve`, capability `approve_payout`):**
1. Load payout; not found → `NOT_FOUND` (404).
2. If `status !== 'requested'` → `STATE.ILLEGAL_TRANSITION` (409).
3. `update(id, { status: 'approved', approvedBy: actorId })`.
4. Notify seller `payout_approved`. Audit via `@Audit('approve_payout','payout')`.
5. Return `PayoutDto`.
*(Approve does NOT pay; arch §17 payout states are requested→approved→paid.
A separate "paid" step models the real-world disbursement. See below.)*

**Admin mark paid (`POST /admin/payouts/:id/paid`, capability `approve_payout`):**
1. Load payout; not found → `NOT_FOUND`.
2. If `status !== 'approved'` → `STATE.ILLEGAL_TRANSITION` (409).
3. `update(id, { status: 'paid', paidAt: now })`.
4. For every `seller_earnings` with `payoutId === id`:
   `update(eid, { status: 'paid' })`.
5. Notify seller `payout_paid`. Audit `@Audit('pay_payout','payout')`.
6. Return `PayoutDto`.

**Admin reject (`POST /admin/payouts/:id/reject`, capability `approve_payout`):**
1. Load payout; not found → `NOT_FOUND`.
2. If `status !== 'requested'` → `STATE.ILLEGAL_TRANSITION` (409).
3. `update(id, { status: 'rejected', rejectReason: dto.reason })`.
4. **Release the held earnings:** for every `seller_earnings` with
   `payoutId === id`: `update(eid, { payoutId: null })` (status stays `cleared`,
   so they become requestable again).
5. Notify seller `payout_rejected` with reason. Audit `@Audit('reject_payout','payout')`.
6. Return `PayoutDto`.

### 2.4 Rider earnings (read-only in P4)
Accrual already happens at POD (P3). P4 adds NO write. The existing
`GET /rider/earnings` (P3, period-filtered) is unchanged. **U4 only confirms the
contract DTO is exported from `contracts` (it is: `RiderEarningsDto`) and adds a
unit test for the weekly `period` grouping** (the `isoWeek` util is already used).
No code change to rider earnings beyond the unit test, unless P3 QA flags it.

### 2.5 Seller earnings summary (new read)
`GET /seller/payouts` (arch §5.4) returns both the payout history AND the
current balance buckets so the P6 Seller Portal can render the payout page.
**This is the seller-facing finance read.** See §4 endpoint E2.

### 2.6 Analytics aggregation (new reads)
Two endpoints (arch §5.4): `GET /admin/analytics` (platform KPIs by period+city)
and `GET /seller/analytics` (seller KPIs). See §4 endpoints E6/E7 for exact
shapes and computation.

---

## 3. Settings reads (exact)

All via the existing `IPlatformSettingRepository.getByKey(key)` → `{value} | null`.
Helper to add in `CommissionService` and `SellerEarningService` (private):

```ts
private async num(key: string, field: string, fallback: number): Promise<number> {
  const s = await this.settingsRepo.getByKey(key);
  const v = (s?.value as Record<string, number> | undefined)?.[field];
  return typeof v === 'number' ? v : fallback;
}
```
Reads used:
- default commission rate: `num('default_commission_rate', 'rate', 10)`.
- clearance hours: `num('payout_schedule', 'clearance_hours', 48)`.
- min payout USD: `num('payout_schedule', 'min_payout_usd', 10)`.

---

## 4. Endpoint catalogue (every endpoint P4 adds — 9 total)

All responses go through the global `EnvelopeInterceptor` (`return` raw payload).
All errors via `AllExceptionsFilter`. Auth column = role and/or capability.

| # | Method | Path | Owner ctrl | Auth | Idempotent | Audit |
|---|--------|------|-----------|------|-----------|-------|
| E1 | POST | `/seller/payouts/request` | FinanceController | `@Roles('seller')` | `@Idempotent()` | `@Audit('request_payout','payout')` |
| E2 | GET | `/seller/payouts` | FinanceController | `@Roles('seller')` | — | — |
| E3 | GET | `/seller/earnings` | FinanceController | `@Roles('seller')` | — | — |
| E4 | GET | `/admin/payouts` | AdminController | `@Capabilities('approve_payout')` | — | — |
| E5 | POST | `/admin/payouts/:id/approve` | AdminController | `@Capabilities('approve_payout')` | — | `@Audit('approve_payout','payout')` |
| E5b| POST | `/admin/payouts/:id/paid` | AdminController | `@Capabilities('approve_payout')` | `@Idempotent()` | `@Audit('pay_payout','payout')` |
| E5c| POST | `/admin/payouts/:id/reject` | AdminController | `@Capabilities('approve_payout')` | — | `@Audit('reject_payout','payout')` |
| E6 | GET | `/admin/analytics` | AdminController | `@Capabilities('configure_settings')` | — | — |
| E7 | GET | `/seller/analytics` | FinanceController | `@Roles('seller')` | — | — |

> **Route-ordering rule (arch §0.1-5, enforced in P3):** in `FinanceController`,
> `/seller/payouts/request` (POST) and `/seller/payouts` (GET) do not collide
> (different methods). No param routes in FinanceController, so no static-vs-param
> ordering hazard. In `AdminController`, the new `/admin/payouts` (GET, static)
> MUST be declared BEFORE `/admin/payouts/:id/approve|paid|reject` (param). Place
> the GET first in source order.

### E1 `POST /seller/payouts/request`
- **Request DTO:** none (empty body). Use `@ZBody(zEmptyReq)` where
  `zEmptyReq = z.object({}).strict()` — add to finance.dto.ts as `zPayoutRequestReq`.
- **Response DTO:** `PayoutDto` (§5).
- **Errors:** `PAYOUT.BELOW_MINIMUM` (422) when available < min; envelope-wrapped.
- **Logic:** §2.3 Request sequence.

### E2 `GET /seller/payouts`
- **Query:** none.
- **Response DTO:** `SellerPayoutsDto` (§5): `{ balance: { pending, cleared,
  requestable }, payouts: PayoutDto[] }` where amounts are sums of `net`:
  - `pending` = Σ net where status='pending'.
  - `cleared` = Σ net where status='cleared' AND payoutId=null (requestable pool).
  - `requestable` = same as `cleared` (alias kept for the portal's CTA gate;
    documented so it is not a developer guess).
  Plus the full payout history for this seller (newest first by `requestedAt`).

### E3 `GET /seller/earnings`
- **Query:** `?status=pending|cleared|paid` (optional), `?page`, `?limit`
  (defaults 1/20, max 100 — reuse pagination util).
- **Response DTO:** `SellerEarningsListDto` (§5): `{ rows: SellerEarningDto[],
  total }` with `meta` pagination via the envelope `{data, meta}` tuple pattern
  (see catalogue list endpoints for the exact `{ data, meta }` return shape).

### E4 `GET /admin/payouts`
- **Query:** `?status=requested|approved|paid|rejected` (optional), `?page`, `?limit`.
- **Response DTO:** `{ rows: PayoutDto[], total }` + `meta`.

### E5/E5b/E5c — see §2.3. Param: `z.object({ id: z.string().min(1) })`.
- E5 body: none. E5b body: none. E5c body: `zPayoutRejectReq =
  z.object({ reason: z.string().min(3).max(255) })`.
- Response DTO: `PayoutDto`.

### E6 `GET /admin/analytics`
- **Query:** `zAdminAnalyticsQuery = z.object({ period: z.enum(['day','week',
  'month']).optional().default('month'), city: z.enum(['Kinshasa','Lubumbashi'])
  .optional() })`.
- **Response DTO:** `AdminAnalyticsDto` (§5).
- **Computation (all from existing repos — orders, order_items, payments,
  seller_earnings):**
  - `gmv` = Σ `orders.total` for orders whose headline status is `DELIVERED` or
    `PARTIALLY_REFUNDED` (delivered revenue), within the period window, filtered
    by `orders.addressSnapshot.city === city` when `city` provided.
  - `orderCount` = count of those orders.
  - `commissionEarned` = Σ `seller_earnings.commission` for earnings whose
    `createdAt` is in the period window (and whose order's city matches when
    filtered).
  - `payoutsPaid` = Σ `payouts.amount` where status='paid' and `paidAt` in window.
  - `codOutstanding` = Σ `payments.amount` where provider='cod' AND
    status='pending_cod' (not yet reconciled).
  - `byStatus` = map of headline status → order count (all-time within window).
  - `period`, `city` echoed back.
  **Period window:** `day` = last 24h, `week` = last 7d, `month` = last 30d,
  measured from `now`. (No calendar-boundary math; rolling windows — documented
  so it is not a developer choice.)

### E7 `GET /seller/analytics`
- **Query:** `zSellerAnalyticsQuery = z.object({ period: z.enum(['day','week',
  'month']).optional().default('month') })`.
- **Response DTO:** `SellerAnalyticsDto` (§5):
  - `grossSales` = Σ `seller_earnings.gross` for this seller in window.
  - `commissionPaid` = Σ `seller_earnings.commission` for this seller in window.
  - `netEarned` = Σ `seller_earnings.net` for this seller in window.
  - `itemsSold` = count of this seller's `seller_earnings` rows in window.
  - `pendingClearance` = Σ net where status='pending'.
  - `availableForPayout` = Σ net where status='cleared' AND payoutId=null.
  - `period` echoed back.

---

## 5. Contracts — `packages/contracts/src/dto/finance.dto.ts` (NEW)

Export and add to `index.ts` (`export * from './dto/finance.dto';`). Mirror the
existing DTO files' style (zod schemas + `z.infer` types + plain interfaces for
responses).

```ts
import { z } from 'zod';

// ── Payout state ─────────────────────────────────────────────────────────────
export const PAYOUT_STATUS = ['requested','approved','paid','rejected'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUS)[number];

export const SELLER_EARNING_STATUS = ['pending','cleared','paid'] as const;
export type SellerEarningStatus = (typeof SELLER_EARNING_STATUS)[number];

// ── Request schemas ──────────────────────────────────────────────────────────
export const zPayoutRequestReq = z.object({}).strict();
export type PayoutRequestReq = z.infer<typeof zPayoutRequestReq>;

export const zPayoutRejectReq = z.object({ reason: z.string().min(3).max(255) });
export type PayoutRejectReq = z.infer<typeof zPayoutRejectReq>;

export const zAdminAnalyticsQuery = z.object({
  period: z.enum(['day','week','month']).optional().default('month'),
  city: z.enum(['Kinshasa','Lubumbashi']).optional(),
});
export type AdminAnalyticsQuery = z.infer<typeof zAdminAnalyticsQuery>;

export const zSellerAnalyticsQuery = z.object({
  period: z.enum(['day','week','month']).optional().default('month'),
});
export type SellerAnalyticsQuery = z.infer<typeof zSellerAnalyticsQuery>;

// ── Response DTOs ────────────────────────────────────────────────────────────
export interface PayoutDto {
  id: string;
  sellerId: string;
  amount: number;
  fee: number;
  status: PayoutStatus;
  method: Record<string, unknown> | null;
  rejectReason: string | null;
  requestedAt: string;
  approvedBy: string | null;
  paidAt: string | null;
}

export interface SellerEarningDto {
  id: string;
  sellerId: string;
  orderItemId: string;
  gross: number;
  commission: number;
  net: number;
  status: SellerEarningStatus;
  codGated: boolean;
  clearedAt: string | null;
  payoutId: string | null;
  createdAt: string;
}

export interface SellerPayoutsDto {
  balance: { pending: number; cleared: number; requestable: number };
  payouts: PayoutDto[];
}

export interface SellerEarningsListDto {
  rows: SellerEarningDto[];
  total: number;
}

export interface AdminAnalyticsDto {
  period: 'day' | 'week' | 'month';
  city: 'Kinshasa' | 'Lubumbashi' | null;
  gmv: number;
  orderCount: number;
  commissionEarned: number;
  payoutsPaid: number;
  codOutstanding: number;
  byStatus: Record<string, number>;
}

export interface SellerAnalyticsDto {
  period: 'day' | 'week' | 'month';
  grossSales: number;
  commissionPaid: number;
  netEarned: number;
  itemsSold: number;
  pendingClearance: number;
  availableForPayout: number;
}
```

Add to `packages/contracts/src/api-paths.ts` under a new `finance` block and
extend `seller`/`admin` blocks:
```ts
  seller: {
    orderItemReady: '/seller/order-items/:id/ready',
    orderItemFlagUnavailable: '/seller/order-items/:id/flag-unavailable',
    payoutsRequest: '/seller/payouts/request',   // P4
    payouts: '/seller/payouts',                   // P4
    earnings: '/seller/earnings',                 // P4
    analytics: '/seller/analytics',               // P4
  },
  admin: {
    ...existing,
    payouts: '/admin/payouts',                    // P4
    payoutApprove: '/admin/payouts/:id/approve',  // P4
    payoutPaid: '/admin/payouts/:id/paid',        // P4
    payoutReject: '/admin/payouts/:id/reject',    // P4
    analytics: '/admin/analytics',                // P4
  },
```

---

## 6. Localisation plan

Finance returns **machine codes only** (arch §3.4). There is NO `finance` locale
namespace to add — the backend never returns prose. The two i18n touch points:

1. **Error codes** — add to `packages/contracts/src/error-codes.ts` `ERROR_CODE`
   array (after the existing `'PAYOUT.BELOW_MINIMUM'`):
   ```
   'PAYOUT.NOTHING_TO_REQUEST',   // available pool is 0 (distinct from below-min)
   ```
   And add labels to BOTH `locales/fr/errors.json` and `locales/en/errors.json`
   under the existing `PAYOUT` object:
   - `PAYOUT.NOTHING_TO_REQUEST` — EN: `"No cleared earnings to request"` /
     FR: `"Aucun gain disponible à demander"`.
   *(`PAYOUT.BELOW_MINIMUM` already has FR/EN labels — do NOT touch.)*
   **Decision:** when `available === 0`, throw `PAYOUT.NOTHING_TO_REQUEST` (422);
   when `0 < available < min`, throw `PAYOUT.BELOW_MINIMUM` (422). This
   distinction gives the Seller Portal a clearer message; both are P4-added paths.

2. **Notification type codes** (rendered client-side from `enums`/templates later,
   no backend prose) — the new `notify()` type strings are:
   `payout_requested`, `payout_approved`, `payout_paid`, `payout_rejected`.
   These are stored in `notifications.type` and resolved by clients in P6/P9.
   **No locale file change is required in P4** (notification labels are a P6/P9
   concern; the codes are machine values). Do NOT add a `finance` namespace.

**i18n gate:** after U1 adds the error code + labels, `node scripts/i18n-check.mjs`
must stay green (it asserts every `ERROR_CODE` has an `errors.json` entry in both
locales). U1 is responsible for keeping it green.

---

## 7. File-by-file change list

### U1 — Tokens, repos, finders, error code, money helper (foundation)
`tier: senior`

**Create `apps/api/src/datasource/interfaces/commission.repository.interface.ts`:**
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface Commission {
  id: string;
  sellerId: string | null;       // null = platform default (Δ4)
  rate: number;                  // percent
  effectiveFrom: string;
  createdAt: string;
}
export interface ICommissionRepository extends IBaseRepository<Commission> {
  findBySeller(sellerId: string): Promise<Commission[]>;     // overrides
  findPlatformDefault(): Promise<Commission | null>;          // sellerId === null, latest effectiveFrom
}
```

**Create `apps/api/src/datasource/interfaces/payout.repository.interface.ts`:**
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface Payout {
  id: string;
  sellerId: string;
  amount: number;
  fee: number;
  status: string;                // requested|approved|paid|rejected
  method: Record<string, unknown> | null;
  rejectReason: string | null;
  requestedAt: string;
  approvedBy: string | null;
  paidAt: string | null;
  createdAt: string;             // base repo adds this; requestedAt mirrors it at create
}
export interface IPayoutRepository extends IBaseRepository<Payout> {
  findBySeller(sellerId: string): Promise<Payout[]>;
  findByStatus(status: string): Promise<Payout[]>;
}
```
> **Note on `requestedAt` vs `createdAt`:** the schema (arch §4) uses
> `requested_at` as the create timestamp; the mock base repo auto-sets
> `createdAt`. The mock repo (below) MUST set `requestedAt` = `createdAt` at
> create time so the DTO has a real value. Implement by overriding `create` in
> the mock payout repo to copy `createdAt` into `requestedAt` if unset.

**Extend `apps/api/src/datasource/interfaces/seller-earning.repository.interface.ts`** —
add to `ISellerEarningRepository`:
```ts
  findByStatus(status: string): Promise<SellerEarning[]>;
  findClearableForPayout(sellerId: string): Promise<SellerEarning[]>; // status='cleared' && payoutId===null
  findByPayoutId(payoutId: string): Promise<SellerEarning[]>;
```

**Create mock repos** mirroring `mock-seller-earning.repository.ts` exactly:
- `apps/api/src/datasource/mock/mock-commission.repository.ts`
  - `super(store, 'commissions', ID_PREFIX.commission)`.
  - `findBySeller(sellerId)`: rows where `sellerId === sellerId` (not deleted).
  - `findPlatformDefault()`: rows where `sellerId === null`, sorted by
    `effectiveFrom` desc, return `[0] ?? null`.
- `apps/api/src/datasource/mock/mock-payout.repository.ts`
  - `super(store, 'payouts', ID_PREFIX.payout)`.
  - Override `create` to set `requestedAt = entity.requestedAt ?? <now>` and let
    base set `createdAt` (use `new Date().toISOString()` to match base); simplest:
    set `requestedAt` in the create payload from the service (service passes
    `requestedAt: new Date().toISOString()`), so the mock repo needs NO override —
    **decision: the PayoutService sets `requestedAt` explicitly in the create
    payload.** Mock repo is a plain `MockBaseRepository` subclass with the two
    finders. (Keeps the repo trivial; no override needed.)
  - `findBySeller`, `findByStatus` as above.

**Extend mock seller-earning repo** `mock-seller-earning.repository.ts` with the
three new finders (same filter style as existing methods).

**Add tokens to `apps/api/src/config/constants.ts` `REPO`:**
```ts
  COMMISSION: Symbol('COMMISSION_REPO'),
  PAYOUT: Symbol('PAYOUT_REPO'),
```

**Wire providers + exports in `apps/api/src/datasource/data-source.module.ts`**
following the exact existing pattern (import the two mock classes; add two
provider blocks with `useFactory` → mock vs `new SqlStubRepository('commissions')`
/ `'payouts'`; add `REPO.COMMISSION`, `REPO.PAYOUT` to both `providers` provide
list and the `exports` array).

**Add error code** `'PAYOUT.NOTHING_TO_REQUEST'` to `error-codes.ts` and FR/EN
labels to `locales/{fr,en}/errors.json` under `PAYOUT` (§6).

**money helper:** Read `apps/api/src/utils/money.ts`. If it does not already
export a `round2(n: number): number` (banker-safe 2-dp round, e.g.
`Math.round((n + Number.EPSILON) * 100) / 100`), add it. If it exports an
equivalent under another name, the developer MUST surface this as a STUCK rather
than guess — but the expected action is: add `export function round2(n: number):
number { return Math.round((n + Number.EPSILON) * 100) / 100; }`.

**Build contracts** is not required in U1 (no contract file change except
error-codes — but error-codes IS in contracts). After editing `error-codes.ts`,
run `npm run build --workspace packages/contracts` so `i18n-check` sees the new
code. U1 ends with `node scripts/i18n-check.mjs` green and
`npm test --workspace apps/api` green (no behavioural change yet).

**Commit:** `feat(api): P4 U1 — commission/payout repos, earning finders, PAYOUT.NOTHING_TO_REQUEST, round2`

---

### U2 — CommissionService + SellerEarningService + accrual move
`tier: senior`  ·  `bundle: [U2, U3]` (see bundle note)

**Create `apps/api/src/domains/finance/commission.service.ts`:**
- Inject `@Inject(REPO.COMMISSION) commissionRepo`,
  `@Inject(REPO.PLATFORM_SETTING) settingsRepo`.
- `async rateFor(sellerId: string): Promise<number>`:
  1. `const overrides = await this.commissionRepo.findBySeller(sellerId);`
     if `overrides.length`, return the one with latest `effectiveFrom`'s `rate`.
  2. `const def = await this.commissionRepo.findPlatformDefault();`
     if `def`, return `def.rate`.
  3. else return `await this.num('default_commission_rate','rate',10)`.
- Add the private `num()` helper (§3).

**Create `apps/api/src/domains/finance/seller-earning.service.ts`:**
- Inject `@Inject(REPO.SELLER_EARNING) sellerEarningRepo`,
  `@Inject(REPO.PLATFORM_SETTING) settingsRepo`, `private commission: CommissionService`.
- `async accrueOnDelivery(item: OrderItem, payment: Payment | null):
  Promise<SellerEarning>` — §2.1 step 3 logic, using `round2`.
- `async sweepClearances(now: Date): Promise<{ swept: number }>` — §2.2 logic;
  reads `clearance_hours` via `num('payout_schedule','clearance_hours',48)`.
- `async listEarnings(sellerId, opts): Promise<SellerEarningsListDto>` — for E3:
  filter by `sellerId` (+ optional `status`), paginate with the existing
  `apps/api/src/utils/pagination.ts` helper, map to `SellerEarningDto`.
- `async balanceFor(sellerId): Promise<SellerPayoutsDto['balance']>` — for E2.
- `async analyticsFor(sellerId, period): Promise<SellerAnalyticsDto>` — for E7;
  window per §4 E7; sum from `findBySeller(sellerId)` filtered by `createdAt`
  in window.
- private `num()` helper (§3); private `toDto(e): SellerEarningDto`.
- private `inWindow(createdAt: string, period, now): boolean` (day=24h, week=7d,
  month=30d rolling).

**Edit `apps/api/src/domains/rider/rider.service.ts`:**
- Add constructor dep `private sellerEarnings: SellerEarningService` (import from
  `../finance/seller-earning.service`).
- In `capturePod`, **replace** the inline `seller_earnings` create block
  (current lines **178-189** post-P3-fix-round-2, the
  `const isCodPayment = payment?.provider === 'cod';` declaration through the
  `await this.sellerEarningRepo.create({...});` call — and delete the now-unused
  `isCodPayment` local) with:
  ```ts
  await this.sellerEarnings.accrueOnDelivery(item, payment ?? null);
  ```
  Keep the rider-earnings block below it unchanged. Leave the
  `@Inject(REPO.SELLER_EARNING)` dep in place ONLY if still used elsewhere; it is
  NOT (grep `sellerEarningRepo` in rider.service — used only in that block) →
  **remove the `sellerEarningRepo` constructor dep and its import** to keep the
  file clean (single responsibility; accrual now owned by finance).

**Edit `apps/api/src/domains/finance/finance.module.ts`:**
- Add `CommissionService`, `SellerEarningService` to `providers` and `exports`.
- (CodReconciliationService stays.)

**Edit `apps/api/src/domains/rider/rider.module.ts`:**
- Add `imports: [FulfilmentModule, FinanceModule]` (import `FinanceModule` from
  `../finance/finance.module`) so `SellerEarningService` resolves. (RiderModule
  currently imports only FulfilmentModule.)

**Bundle note (U2+U3):** U3 (PayoutService + analytics + controllers) depends on
U2's `SellerEarningService` (balance/clearable). One developer builds U2 then U3
in order, commits per unit, writes one build note `builds/somba-p4-finance-U2.md`
covering both? **No — one build note per unit per CLAUDE.md §3.** The bundled
developer writes `builds/somba-p4-finance-U2.md` AND `...-U3.md`. Commit per unit.

**Commit (U2):** `feat(api): P4 U2 — CommissionService + SellerEarningService; move delivery accrual to finance`

---

### U3 — PayoutService + AnalyticsService + FinanceController + admin payout routes
`tier: senior`  ·  bundled with U2

**Create `apps/api/src/domains/finance/payout.service.ts`:**
- Inject `@Inject(REPO.PAYOUT) payoutRepo`,
  `@Inject(REPO.SELLER_EARNING) sellerEarningRepo`,
  `@Inject(REPO.SELLER_PROFILE) sellerProfileRepo`,
  `@Inject(REPO.PLATFORM_SETTING) settingsRepo`,
  `private notify: NotificationService`.
- `async requestPayout(sellerId): Promise<PayoutDto>` — §2.3 Request.
- `async listForSeller(sellerId): Promise<SellerPayoutsDto>` — E2 (balance +
  history; calls `SellerEarningService.balanceFor`? No — to avoid a circular dep,
  compute balance here directly from `sellerEarningRepo`). **Decision: balance
  computed in PayoutService from `sellerEarningRepo`, not via SellerEarningService**
  (keeps PayoutService → SellerEarningService one-directional; SellerEarningService
  never imports PayoutService).
- `async listAll(filter): Promise<{rows: PayoutDto[]; total: number}>` — E4.
- `async approve(actorId, id): Promise<PayoutDto>` — §2.3 approve.
- `async markPaid(actorId, id): Promise<PayoutDto>` — §2.3 paid.
- `async reject(actorId, id, reason): Promise<PayoutDto>` — §2.3 reject.
- private `toDto(p): PayoutDto`; private `num()` helper.

**Create `apps/api/src/domains/finance/analytics.service.ts`:**
- Inject `@Inject(REPO.ORDER) orderRepo`, `@Inject(REPO.ORDER_ITEM) orderItemRepo`,
  `@Inject(REPO.PAYMENT) paymentRepo`, `@Inject(REPO.SELLER_EARNING) sellerEarningRepo`,
  `@Inject(REPO.PAYOUT) payoutRepo`.
- `async adminAnalytics(q: AdminAnalyticsQuery): Promise<AdminAnalyticsDto>` —
  §4 E6 computation. Use `orderRepo.findMany({})` then filter in memory by status
  headline (`order.status`), city (`order.addressSnapshot.city`), and window.
- private `inWindow(ts, period, now)` (shared helper — duplicate the small fn
  here; do NOT extract a util unless trivial; keep modules decoupled).
- (Seller analytics lives in `SellerEarningService.analyticsFor` from U2, called
  by the controller — keeps seller logic in the seller-earning service.)

**Create `apps/api/src/domains/finance/finance.controller.ts`:**
- `@SkipThrottle({ auth: true, otp: true })` `@Controller()`.
- Inject `PayoutService`, `SellerEarningService`, `AnalyticsService`.
- Routes (source order matters — none collide here):
  - `@Post('seller/payouts/request')` `@HttpCode(200)` `@Roles('seller')`
    `@Idempotent()` `@Audit('request_payout','payout')` `@ZBody(zPayoutRequestReq)`
    → `payoutService.requestPayout(user.id)`.
  - `@Get('seller/payouts')` `@Roles('seller')` → `payoutService.listForSeller(user.id)`.
  - `@Get('seller/earnings')` `@Roles('seller')` `@ZQuery(...)` →
    `sellerEarningService.listEarnings(user.id, query)` (return `{data, meta}`
    tuple for pagination — match catalogue list pattern).
  - `@Get('seller/analytics')` `@Roles('seller')` `@ZQuery(zSellerAnalyticsQuery)`
    → `sellerEarningService.analyticsFor(user.id, query.period)`.
- Use `@CurrentUser() user: PublicUser`, `ZBody/ZParam/ZQuery` from the existing
  decorators (see seller.controller / admin.controller imports).

**Edit `apps/api/src/domains/admin/admin.controller.ts`** — add (GET before param):
  - `@Get('admin/payouts')` `@Capabilities('approve_payout')` `@ZQuery(...)` →
    `adminService.listPayouts(query)`.
  - `@Post('admin/payouts/:id/approve')` `@HttpCode(200)`
    `@Capabilities('approve_payout')` `@Audit('approve_payout','payout')` →
    `adminService.approvePayout(user.id, params.id)`.
  - `@Post('admin/payouts/:id/paid')` `@HttpCode(200)`
    `@Capabilities('approve_payout')` `@Idempotent()` `@Audit('pay_payout','payout')`
    → `adminService.payPayout(user.id, params.id)`.
  - `@Post('admin/payouts/:id/reject')` `@HttpCode(200)`
    `@Capabilities('approve_payout')` `@Audit('reject_payout','payout')`
    `@ZBody(zPayoutRejectReq)` → `adminService.rejectPayout(user.id, params.id, body.reason)`.
  - `@Get('admin/analytics')` `@Capabilities('configure_settings')`
    `@ZQuery(zAdminAnalyticsQuery)` → `adminService.analytics(query)`.

**Edit `apps/api/src/domains/admin/admin.service.ts`** — add thin delegators:
  - `listPayouts(filter)` → `this.payoutService.listAll(filter)`.
  - `approvePayout(actorId,id)` → `this.payoutService.approve(actorId,id)`.
  - `payPayout(actorId,id)` → `this.payoutService.markPaid(actorId,id)`.
  - `rejectPayout(actorId,id,reason)` → `this.payoutService.reject(actorId,id,reason)`.
  - `analytics(q)` → `this.analyticsService.adminAnalytics(q)`.
  - Inject `private payoutService: PayoutService`, `private analyticsService:
    AnalyticsService`.

**Edit `apps/api/src/domains/finance/finance.module.ts`:**
- Add `PayoutService`, `AnalyticsService` to providers+exports; add
  `controllers: [FinanceController]`; import `NotificationModule` (already
  imported) — confirm `NotificationService` is available for PayoutService.
- FinanceModule providers now: `CodReconciliationService, CommissionService,
  SellerEarningService, PayoutService, AnalyticsService`; controllers:
  `[FinanceController]`; exports: all five services.

**Edit `apps/api/src/domains/admin/admin.module.ts`:**
- AdminModule already imports `FinanceModule` → `PayoutService`/`AnalyticsService`
  resolve once they are exported. No new import needed; confirm they are exported
  from FinanceModule (above).

**Build contracts:** U3 adds `finance.dto.ts` + api-paths entries → run
`npm run build --workspace packages/contracts` before running the API tests.

**Commit (U3):** `feat(api): P4 U3 — payout lifecycle + analytics + finance controller + admin payout routes`

---

### U4 — Clearance cron job + rider-earnings read confirmation
`tier: senior`

**Create dir `apps/api/src/engine/jobs/` and file `payout-clearance.job.ts`:**
```ts
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SellerEarningService } from '../../domains/finance/seller-earning.service';

@Injectable()
export class PayoutClearanceJob {
  constructor(private readonly sellerEarnings: SellerEarningService) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'payout-clearance' })
  async run(): Promise<void> {
    await this.sellerEarnings.sweepClearances(new Date());
  }
}
```
- Register the job: add `PayoutClearanceJob` to **FinanceModule providers**
  (it needs `SellerEarningService` from the same module; cleanest registration).
  `ScheduleModule.forRoot()` is already in `app.module` so `@Cron` activates.
- **No rider-earnings code change.** Confirm `GET /rider/earnings` + period filter
  still works (it does, P3). U4's rider work is a unit test only (see §8 T4).

**Commit (U4):** `feat(api): P4 U4 — hourly payout-clearance cron sweeping cleared earnings`

---

### U5 — Seed fixtures (commissions, payouts, demo earnings)
`tier: junior`  ·  `bundle: [U5, U6]`

> Junior-eligible: pure JSON data entry into existing fixture files, no logic.
> Bundled with U6 (tests) because the tests assert against these exact fixtures;
> one developer writes the fixtures then the tests that read them.

**Edit `mock-data/commissions.json`** — seed two rows:
```json
[
  { "id": "comm_default", "sellerId": null, "rate": 10.0,
    "effectiveFrom": "2026-05-01T08:00:00.000Z", "createdAt": "2026-05-01T08:00:00.000Z" },
  { "id": "comm_seller1", "sellerId": "usr_seller1", "rate": 8.0,
    "effectiveFrom": "2026-05-15T08:00:00.000Z", "createdAt": "2026-05-15T08:00:00.000Z" }
]
```
> `usr_seller1` MUST be the actual seller user id used in fixtures. **Verify the
> id** against `mock-data/users.json` (the seller used by the fulfilment contract
> test logs in as `seller@example.cd`). If that user's id is NOT `usr_seller1`,
> use the real id. This is a lookup, not a decision — read users.json and match
> the seller whose email is `seller@example.cd`.

**Edit `mock-data/payouts.json`** — seed ONE historical paid payout for portal
demo, referencing the real seller id:
```json
[
  { "id": "pout_demo1", "sellerId": "<real seller id>", "amount": 45.00, "fee": 0,
    "status": "paid", "method": null, "rejectReason": null,
    "requestedAt": "2026-05-20T10:00:00.000Z", "approvedBy": "usr_superadmin",
    "paidAt": "2026-05-21T09:00:00.000Z", "createdAt": "2026-05-20T10:00:00.000Z" }
]
```
> `usr_superadmin` is the seeded super admin id — verify against users.json.

**Edit `mock-data/seller_earnings.json`** — seed THREE demo rows for the real
seller id so analytics/balance endpoints return non-empty data:
```json
[
  { "id": "se_demo_cleared", "sellerId": "<seller>", "orderItemId": "<any seeded oi>",
    "gross": 20.00, "commission": 1.60, "net": 18.40, "status": "cleared",
    "codGated": false, "clearedAt": "2026-05-22T09:00:00.000Z", "payoutId": null,
    "createdAt": "2026-05-19T09:00:00.000Z" },
  { "id": "se_demo_pending", "sellerId": "<seller>", "orderItemId": "<any seeded oi>",
    "gross": 30.00, "commission": 2.40, "net": 27.60, "status": "pending",
    "codGated": false, "clearedAt": null, "payoutId": null,
    "createdAt": "2026-06-08T06:00:00.000Z" },
  { "id": "se_demo_paid", "sellerId": "<seller>", "orderItemId": "<any seeded oi>",
    "gross": 50.00, "commission": 4.00, "net": 46.00, "status": "paid",
    "codGated": false, "clearedAt": "2026-05-20T09:00:00.000Z", "payoutId": "pout_demo1",
    "createdAt": "2026-05-18T09:00:00.000Z" }
]
```
> `orderItemId` must reference real seeded `order_items` ids (read
> `mock-data/order_items.json` and use existing ids belonging to the seller).
> Commission values use rate 8.0 for the override seller (gross*0.08). If the
> chosen seller has no override (rate 10), use gross*0.10 — match the rate to the
> commission rows above. This is arithmetic, not a decision.

**Edit `mock-data/rider_earnings.json`** — leave `[]` (P3 contract test creates
rider earnings at runtime; no demo seed needed). Do NOT add rows.

**Commit (U5):** `feat(api): P4 U5 — seed commissions, demo payout + seller earnings fixtures`

---

### U6 — Tests (contract + unit)
`tier: senior`  ·  bundled with U5

**Create `apps/api/test/contract/finance.contract.spec.ts`** (mock-only,
`describe.skip` in live, matching the fulfilment spec header pattern):
- Login as buyer/seller/admin (reuse the fulfilment spec's login setup).
- **C1 commission accrual:** drive a stripe order through the full chain to POD
  (reuse fulfilment chain steps), then assert the created `seller_earnings` row
  (via `GET /seller/earnings` as the seller) has
  `commission === round2(gross * rateForSeller / 100)` and `net === gross -
  commission` and `status === 'pending'`, `codGated === false`.
- **C2 below-minimum:** as a seller whose cleared pool < 10, `POST
  /seller/payouts/request` → 422 with `error.code === 'PAYOUT.BELOW_MINIMUM'`
  (or `PAYOUT.NOTHING_TO_REQUEST` if pool is exactly 0 — set the fixture so the
  cleared pool is the demo seller's `se_demo_cleared` net 18.40 which is ≥ 10, so
  this case needs a seller with <10; use a second seller fixture OR assert the
  happy path instead — **decision: assert the HAPPY path** C3 and cover the
  below-min branch in a UNIT test, since seeding a sub-10 seller is brittle).
- **C3 payout happy path:** as the demo seller (cleared pool ≥ 10), `POST
  /seller/payouts/request` → 200, `status==='requested'`, `amount===18.40`
  (the cleared, unassigned net). Then `GET /seller/earnings?status=cleared` shows
  that earning now has `payoutId` set. Then as admin: `GET /admin/payouts` shows
  it; `POST /admin/payouts/:id/approve` → `approved`; `POST .../paid` → `paid`
  and the earning is now `status==='paid'`. Re-approve a paid payout → 409
  `STATE.ILLEGAL_TRANSITION`.
- **C4 reject releases:** create a fresh request (need cleared pool — adjust by
  using the runtime-accrued earning from C1 after clearing it, see C6), reject
  with reason → `rejected`; the earning's `payoutId` is back to null.
- **C5 analytics:** `GET /admin/analytics?period=month` → 200, numeric `gmv`,
  `commissionEarned`, `byStatus` object present; `GET
  /admin/analytics?period=month&city=Kinshasa` filters. `GET /seller/analytics`
  → 200 with `grossSales`, `netEarned`, `availableForPayout` numeric.
- **C6 clearance:** call a test-exposed path to clear — since the cron is hourly,
  the test invokes the sweep directly: resolve `SellerEarningService` from the
  Nest app (`app.get(SellerEarningService)`) and call
  `sweepClearances(new Date(Date.now() + 49*3600*1000))` to force the runtime
  pending earning (from C1, created "now") past the 48h window, then assert it is
  `cleared`. Assert a `codGated=true` earning is NOT cleared by the same sweep.
- **RBAC:** buyer hitting `/seller/payouts` → 403; seller hitting
  `/admin/payouts` → 403.

**Create `apps/api/test/unit/commission.service.spec.ts`:**
- Stub `ICommissionRepository` + `IPlatformSettingRepository`.
- T-comm-1: per-seller override present → returns override rate.
- T-comm-2: no override, platform default row present → returns default row rate.
- T-comm-3: no rows → returns setting fallback (10).
- T-comm-4: multiple override rows → returns latest `effectiveFrom`.

**Create `apps/api/test/unit/seller-earning.service.spec.ts`:**
- T-se-1: `accrueOnDelivery` non-COD → `codGated=false`, commission/net correct
  for a stubbed commission rate (e.g. 10 → gross 20 → commission 2.00, net 18.00).
- T-se-2: `accrueOnDelivery` COD payment → `codGated=true`.
- T-se-3: `sweepClearances` clears a `pending` `codGated=false` row older than 48h.
- T-se-4: `sweepClearances` does NOT clear a `codGated=true` row even if old.
- T-se-5: `sweepClearances` does NOT clear a row younger than 48h.

**Create `apps/api/test/unit/payout.service.spec.ts`:**
- T-pay-1: `requestPayout` with cleared pool < min → throws `PAYOUT.BELOW_MINIMUM`.
- T-pay-2: cleared pool === 0 → throws `PAYOUT.NOTHING_TO_REQUEST`.
- T-pay-3: happy request → payout `requested`, earnings get `payoutId`.
- T-pay-4: `approve` on non-requested → `STATE.ILLEGAL_TRANSITION`.
- T-pay-5: `markPaid` on `approved` → earnings flip to `paid`.
- T-pay-6: `reject` releases `payoutId` to null, earnings stay `cleared`.

**Add `apps/api/test/unit/rider-earnings.spec.ts`** (or extend existing rider
coverage): assert two POD-accrued rider earnings in the same ISO week share a
`period` key and `GET /rider/earnings?period=<key>` sums them. (Confirms §2.4.)

**Run gates:** `npm run build --workspace packages/contracts` then
`npm test --workspace apps/api` (expect all green, ~157 + new) and
`node scripts/i18n-check.mjs` (green).

**Commit (U6):** `test(api): P4 U6 — finance contract + commission/earning/payout unit suites`

---

## 8. Work units summary

| Unit | Title | Tier | Files (owns) | Depends on | Bundle |
|------|-------|------|--------------|-----------|--------|
| U1 | Repos/tokens/finders/error-code/round2 | senior | constants.ts, 2 new interfaces, 2 new mock repos, seller-earning interface+mock, data-source.module.ts, error-codes.ts, errors.json ×2, money.ts | — | — |
| U2 | CommissionService + SellerEarningService + accrual move | senior | finance/commission.service.ts, finance/seller-earning.service.ts, rider.service.ts, rider.module.ts, finance.module.ts | U1 | [U2,U3] |
| U3 | PayoutService + AnalyticsService + FinanceController + admin routes | senior | finance/payout.service.ts, finance/analytics.service.ts, finance/finance.controller.ts, finance.module.ts, admin.controller.ts, admin.service.ts, admin.module.ts, contracts/dto/finance.dto.ts, contracts/index.ts, contracts/api-paths.ts | U2 | [U2,U3] |
| U4 | Clearance cron job | senior | engine/jobs/payout-clearance.job.ts, finance.module.ts | U2 | — |
| U5 | Seed fixtures | junior | mock-data/commissions.json, payouts.json, seller_earnings.json | U3 | [U5,U6] |
| U6 | Tests (contract + unit) | senior | test/contract/finance.contract.spec.ts, test/unit/{commission,seller-earning,payout,rider-earnings}.service.spec.ts | U5 | [U5,U6] |

All SEQUENTIAL. `max_parallel: 1`. Build order: U1 → (U2,U3 bundle) → U4 →
(U5,U6 bundle).

---

## 9. Verification checklist (for QA, by flow)

1. **Commission resolution** — override seller gets override rate; others get
   default; rate flows into `seller_earnings.commission` at delivery.
2. **Accrual on delivery** — every POD creates exactly one `seller_earnings` row
   with correct gross/commission/net; non-COD `codGated=false`, COD `codGated=true`.
3. **48h clearance** — pending+codGated=false+aged ≥48h → cleared; COD stays
   gated until reconcile flips `codGated`; young earnings stay pending.
4. **Payout request** — below-min/zero rejected with the right code; happy path
   creates `requested`, assigns `payoutId`, excludes from re-request.
5. **Payout lifecycle** — requested→approved→paid flips earnings to paid;
   reject releases `payoutId`; illegal transitions → 409.
6. **Rider earnings** — weekly `period` grouping; read endpoint sums per period.
7. **Analytics** — admin KPIs (gmv/commission/payouts/codOutstanding/byStatus)
   compute and city/period filter; seller KPIs correct.
8. **RBAC** — seller-only and approve_payout-only routes enforce 403.
9. **i18n** — `i18n-check` green (new error code covered FR+EN).
10. **No regression** — full P1/P2/P3 suite green; no order-engine write bypass
    (accrual move does not touch item status — it reads the already-DELIVERED item).
11. **Cross-phase integration** — `codGated` is the only COD signal P4 reads
    (confirms P10 flip-scope fix won't break P4).

---

## 10. Notes carried to later phases
- **P6 Seller Portal** consumes E2/E3/E7 (`/seller/payouts`, `/seller/earnings`,
  `/seller/analytics`) and `POST /seller/payouts/request`.
- **P9 Admin Dashboard** consumes E4/E5/E5b/E5c/E6 + the existing
  `PUT /admin/settings` (commission/payout settings — P9 owns the settings CRUD
  controller; P4 only READS settings). The N1 override-DTO-shape note from the P3
  review is still a P9 item, untouched here.
- **P10 live cutover** must (a) implement Sql repos for `commissions`/`payouts`
  + the new seller-earning finders, and (b) narrow the `codGated` flip scope
  (P3 carry-forward item 2) — P4 is designed to need NO change when that lands.

---

## Task assignment — batch 1  (ISSUED — gate cleared 2026-06-08)

**Build NOW: U1 only** — foundation: REPO tokens (`COMMISSION`, `PAYOUT`), the two
new repo interfaces (`commission.repository.interface.ts`,
`payout.repository.interface.ts`), the two new mock repos
(`mock-commission.repository.ts`, `mock-payout.repository.ts`), the three new
seller-earning finders (interface + mock), the `'PAYOUT.NOTHING_TO_REQUEST'`
error code + FR/EN labels, and `round2` in `utils/money.ts`. Wire both new repos
into `data-source.module.ts` (providers + exports). See §7 U1 for the byte-exact
spec.

**Why first:** U1 is the only INDEPENDENT unit; everything else depends on its
tokens/repos/finders. It introduces zero behavioural change, so the full suite
must stay green after it.

**Gates U1 must pass before returning:**
`npm run build --workspace packages/contracts` (new error code compiled), then
`node scripts/i18n-check.mjs` (green — FR+EN cover `PAYOUT.NOTHING_TO_REQUEST`),
then `npm test --workspace apps/api` (166 baseline green — no behaviour change).

**Then (after U1 verified):** batch 2 = **[U2,U3] bundle** (one senior dev) →
batch 3 = **U4** → batch 4 = **[U5,U6] bundle**. All sequential, `max_parallel:1`.

**Dev instruction:** build exactly U1, commit with the message in §7 U1, write
`builds/somba-p4-finance-U1.md`, return to the architect. If anything in the plan
is unspecified or contradicts the code, STUCK immediately — do not improvise.
Spot-checks already reconciled against current code (§0.6); the accrual move
(§2.1, U2) and `codGated` semantics (§0.3) are confirmed stable — but U1 does NOT
touch them, so no risk in this batch.
