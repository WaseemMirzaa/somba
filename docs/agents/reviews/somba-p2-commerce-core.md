---
slug: somba-p2-commerce-core
project: somba
phase: 2
owner: architect
status: QA_PASS
fix_round: 1
updated: 2026-06-08
---

# Reviews — Phase 2 Commerce core

## Recovery gating verdict — P2 (architect, 2026-06-08)

**Context:** P2 commerce core was built and committed (`df7a2f3`) WITHOUT a prior
plan file (protocol violation). The retroactive architectural record is now at
`docs/agents/plans/somba-p2-commerce-core.md`. This is the build-verification +
gating pass over the committed tree on `feat/somba-build`.

### How it was verified
- Read every P2 service (catalogue, cart, orders/checkout, payments), the engine
  (`state-machine.ts` / `order-engine.service.ts`), the reservation-sweep job,
  the DI wiring (`data-source.module.ts`, `constants.ts`), the 4 new contract DTO
  files, and the P2 contract spec — against epic P2 criteria + arch §5.4/§6/Δ2/Δ3.
- Ran the full backend suite: `npm test --workspace apps/api` → **EXIT 0**,
  **9 suites / 44 tests pass** (incl. `commerce.contract.spec`: catalogue →
  cart → promo WELCOME10 → checkout(stripe) → payment(captured/PAID) → order
  read(PAID) → delete-on-empty 404). `tsc -b` clean (PM-confirmed, trusted).

### Acceptance-criteria result (epic §"P2 Commerce core")
**11/12 MET, 1 PARTIAL.** Full table in the plan §2. Highlights:
- Catalogue (6 routes), cart CRUD, **all 5 promo branches**, checkout with
  per-zone fee (Δ3) + COD cap + cod_enabled (Δ2), payments (stripe/airtel/cod),
  multi-seller split (`fg_<sellerId>` groups), headline derivation, reservation
  TTL sweep, COD → AUTO_PROCESSING + `pending_cod` — all **MET**.
- **PARTIAL:** write-side guarded `OrderEngine.transition()` (arch §6.3) is
  absent; item-status changes are direct `update()` calls. Passes P2's narrow
  edge set, but is required for P3. Logged as G1.

### Integration with P1 (cross-phase check)
- Reuses P1 envelope interceptor, AllExceptionsFilter, ZodValidationPipe, JWT +
  RolesGuard, idempotency interceptor, and the dual-mode RepositoryFactory — no
  parallel pattern introduced. New REPO tokens follow the P1 Symbol convention.
- All P2 error codes (`CART.*`, `CHECKOUT.*`, `PAYMENT.*`, `ORDER.*`) were already
  seeded in `locales/{fr,en}/errors.json` during P1; i18n-check stays EXIT 0.
- `@Roles('buyer')` enforced on cart/orders/payments; catalogue is correctly public.
- Same `as never` cast ergonomics as the P1 mock base repo — consistent, not new debt.

### Findings (recorded; none block P2 per epic wording)
1. **[MAJOR] G1** — guarded write-side `transition()` state machine missing
   (arch §6.3). **Disposition: carry to P3 as a required opening item**, not a
   P2 fix. P2 criterion "transitions enforced" is satisfied for the edges P2 has.
2. **[MINOR] G2** — `/orders/:id/cancel`, `/reorder`, `/tracking` (arch §5.4)
   not present. **Disposition: OUT of P2 scope** (P5/P3 dependent); not a finding.
3. **[MINOR] G3** — partial-delivery headline flag not surfaced. **Carry to P3.**
4. **[MINOR] G4** — `fulfilmentGroup` not a prefixed-nanoid PK (it is a grouping
   key, not a stored PK). Low; QA may note. No fix required.
5. **[INFO] G5** — `as never` casts on repo update patches; known generic-repo
   ergonomics. No action.

### Verdict: **READY_FOR_QA**

P2 is functionally complete and green; spawn the QA specialist for the deep P2
backend pass (live-curl every flow in mock mode: catalogue bilingual, all promo
branches, checkout Δ3 fee + COD cap + cod_enabled, out-of-stock + price-changed
edges, multi-seller split, stripe/airtel/cod payment paths, TTL sweep restoring
stock). QA returns ALL findings to the architect. G1 + G3 are **not** QA's to
re-find — they are pre-recorded and assigned to the P3 plan.

---

## QA review

**Verdict:** QA_REPORTED
**Build round reviewed:** initial
**How it was verified:**
- Booted the API in mock mode from a fresh `nest build` (`node dist/main.js`, port 3000). `tsc -b packages/contracts apps/api` clean; `npm test --workspace apps/api` = **9 suites / 44 tests pass**; `node scripts/i18n-check.mjs` PASSED (40/40 ErrorCodes, FR/EN parity).
- Live-curled every P2 flow as buyer1 (`aline@example.cd` / `Passw0rd!`): catalogue (`/products`, `/products/:id`, `/categories`, `/stores/:slug`, `/search`, `/home-feed`) incl. FR default + `Accept-Language: en` bilingual; 404 paths; cart CRUD (add/update/remove) + validation (qty 0/neg/>99) + OUT_OF_STOCK guards; promo branches (valid WELCOME10 → discount 25 on 249.95; invalid → PROMO_INVALID; min-not-met → PROMO_MIN_NOT_MET; empty-cart → PROMO_INVALID; `DELETE /cart/promo`); checkout (per-zone fee Δ3 Gombe=3.0; COD cap exceeded; empty-cart; foreign/bad address; bad/missing fields); payments (stripe→captured/PAID + stock commit, airtel→captured/PAID + commit, cod→pending_cod/AUTO_PROCESSING); idempotency (replay same Idempotency-Key returns same captured payment; re-pay PAID order → CONFLICT; double-COD → CONFLICT); order list + read; RBAC (no token → 401; seller token on `/cart` → RBAC.FORBIDDEN; catalogue public).
- Source-read (via `git show feat/somba-build:...`) of cart/orders/payments controllers + services, `state-machine.ts`, `zone.ts`, error-codes, locale errors.json, and the arch schema for `promo_codes`/`promo_redemptions` and §6 Δ2 COD.

> **Environment note (for PM/architect):** during the run the **main working tree was switched off `feat/somba-build` onto `somba/p1/fix3b` by another process** — the P2 domain folders (`cart/`, `catalogue/`, `orders/`, `payments/`) vanished from the working copy mid-review. The running API was already built from `feat/somba-build` so live-curl remained valid, and all source re-reads were done against `feat/somba-build` via `git show`. **This is a concurrency-safety violation of CLAUDE.md §7 (one branch/worktree per agent).** The P2 source is intact on `feat/somba-build` (commit `df7a2f3`); the checkout must be restored before any fix round.

### Findings (all severities)

1. **[CRITICAL] `DELETE /cart/promo` is unreachable — route-ordering shadow; promo cannot be removed**
   - **Where:** `apps/api/src/domains/cart/cart.controller.ts` — `@Delete('cart/:itemId')` (removeItem) is declared **before** `@Delete('cart/promo')` (clearPromo).
   - **What:** Express matches `DELETE /cart/promo` against the earlier `:itemId` route, calling `removeItem('promo')`, which finds no cart item.
   - **Repro:** `curl -X DELETE localhost:3000/cart/promo -H "Authorization: Bearer $BT"` → **actual** `{"ok":false,"error":{"code":"NOT_FOUND"}}`; **expected** `{ok:true, data:{...promoCode:null, discount:0}}`.
   - **Why it fails:** Breaks the epic P2 criterion "`DELETE /cart/promo` clears". Downstream consequence confirmed live: after applying WELCOME10 and emptying the cart, the promo could not be cleared and **silently carried into a later checkout** (an order showed `discount:10` the buyer never intended).
   - **Root cause:** Static route declared after a dynamic param route on the same method+prefix.
   - **Recommended fix (for architect):** Declare `@Delete('cart/promo')` **before** `@Delete('cart/:itemId')` (NestJS registers in declaration order). Same hazard does not affect POST/GET because `cart/promo` POST and `cart` GET don't collide with a param route — but verify no other `:param`-before-static pairs exist.

2. **[MAJOR] COD payment never commits reserved stock → permanent reservation leak / inventory desync**
   - **Where:** `apps/api/src/domains/payments/payments.service.ts:68-95` (cod branch); contrast stripe/airtel branch lines 47-55 which do `reservedQty -= qty; stockQty -= qty`.
   - **What:** On COD pay, items go `AUTO_PROCESSING` and `reservationExpiresAt` is nulled, but `reservedQty` is **not decremented** and `stockQty` is **not decremented**. The reserved units are held forever (TTL sweep also can't reclaim them — expiry was cleared).
   - **Repro:** add var_003 (stock 50) → checkout cod (reserved=1, available=49) → `POST /payments {provider:cod}` → order `AUTO_PROCESSING`; `GET /products/prod_002` variant available = **49** (expected 49 with committed sale, i.e. `stockQty` should be 49 / `reservedQty` 0; instead `stockQty`=50, `reservedQty`=1 → unit is double-counted: neither sold nor releasable).
   - **Why it fails:** Arch §6 (line ~1153) states COD placement → **stock committed**. Current state leaves inventory inconsistent; over many COD orders, `reservedQty` grows unbounded and available stock under-reports.
   - **Root cause:** COD branch copied the order-status transition but omitted the stock-commit arithmetic that the card/wallet branch performs.
   - **Recommended fix (for architect):** In the COD branch, mirror the commit step: `reservedQty = max(0, reservedQty - qty); stockQty = stockQty - qty`. (Architect to confirm whether COD commits at payment or should commit at POD per the Δ2 lifecycle — but it must not remain permanently reserved.)

3. **[MAJOR] Checkout reserves/orders cart items that the priced cart excluded (inactive/deleted product) → order total ≠ order contents**
   - **Where:** `apps/api/src/domains/orders/orders.service.ts:59` (`cartDto` via `cartService.getCart`, which **filters** inactive/deleted products, `cart.service.ts:54`) vs `orders.service.ts:89-98` reservation loop and `:121-142` order-item loop, which iterate **raw `cartItems`** with no product-status check.
   - **What:** A product deactivated/soft-deleted after add is omitted from `cartDto.subtotal/total` (so the buyer is charged less) but its variant is still reserved and an `order_item` is still created for it.
   - **Repro:** not live-reproducible with current fixtures (both products active); confirmed by code path. Divergence: order `subtotal`/`total` are taken from the filtered `cartDto`, while `order_items` are built from the unfiltered list — the persisted order's line items will not sum to its total.
   - **Why it fails:** Data-correctness (CLAUDE.md §5) — priced total must match ordered contents; stock should not be reserved for an unsellable item.
   - **Root cause:** Two different sources of truth for "what's in the cart" (filtered DTO for pricing, raw rows for reservation/order creation).
   - **Recommended fix (for architect):** Reserve/create order items from the **same filtered set** used for pricing (resolve product status once and drive both pricing and reservation from it), or add the `product.deletedAt || status!=='active'` guard inside the reservation loop and skip/abort consistently.

4. **[MAJOR] `cod_enabled` gate returns the wrong error code (`CHECKOUT.COD_CAP_EXCEEDED`)**
   - **Where:** `apps/api/src/domains/orders/orders.service.ts:79-82`.
   - **What:** When `cod_enabled = false`, checkout throws `CHECKOUT.COD_CAP_EXCEEDED` — the same code used for the value-cap rejection (line 78). The two Δ2 conditions (admin disabled COD vs order over cap) are conflated; the buyer/UI is told "cap exceeded" when COD is simply turned off.
   - **Repro:** not live-toggleable (no admin settings endpoint in P2, `MOCK_PERSIST=false`); confirmed by code. Cap path verified live (199.96 > 150 → COD_CAP_EXCEEDED).
   - **Why it fails:** Misleading error code; arch Δ2 treats `cod_enabled` and `cod_max_order_value` as distinct gates. There is **no `CHECKOUT.COD_DISABLED` code** in `error-codes.ts`.
   - **Root cause:** No dedicated error code minted for the disabled-COD case.
   - **Recommended fix (for architect):** Add `CHECKOUT.COD_DISABLED` (or `CHECKOUT.COD_NOT_AVAILABLE`) to the `ERROR_CODE` union + FR/EN `errors.json`, and throw it for the `cod_enabled=false` branch. (Adds 1 ErrorCode → i18n-check will require both locale entries.)

5. **[MAJOR] `perUserLimit` not enforced and `promo_redemptions` never written**
   - **Where:** `apps/api/src/domains/cart/cart.service.ts:136-157` (applyPromo — no per-user check); `apps/api/src/domains/orders/orders.service.ts:144-149` (checkout increments global `usedCount` only, no redemption row).
   - **What:** WELCOME10 has `perUserLimit: 1`, but a single buyer can apply and check out the promo repeatedly. The arch schema defines a `promo_redemptions` table (promo_id, order_id, buyer_id) precisely for per-buyer enforcement; it is never populated and never consulted.
   - **Repro:** live — same buyer1 applied WELCOME10 across multiple carts/checkouts with no `PROMO_USAGE_EXCEEDED` (`promo_redemptions.json` stays `[]`).
   - **Why it fails:** Epic P2 criterion "`/cart/promo` (all branches)" — the per-user-limit branch is silently absent; the `CART.PROMO_USAGE_EXCEEDED` code is only reachable via the global `usageLimit`, never per user.
   - **Root cause:** Per-user redemption tracking was not implemented; only the global counter exists.
   - **Recommended fix (for architect):** On applyPromo, count this buyer's `promo_redemptions` for the promo and reject with `CART.PROMO_USAGE_EXCEEDED` when `>= perUserLimit`; on checkout, insert a `promo_redemption` row. Decide whether the global `usedCount++` should move to checkout-only (it already is) and whether the redemption row is the source of truth.

6. **[MAJOR] Multi-seller split is unverifiable — no multi-seller fixtures**
   - **Where:** fixtures `mock-data/products.json` (both `prod_001`/`prod_002` → `usr_seller1`); split logic `orders.service.ts:121-142`.
   - **What:** Every live order produces exactly one `fg_<sellerId>` group, so the core P2 criterion "order engine performs multi-seller split" cannot be exercised end-to-end. The grouping code reads correct, but there is no second seller / second seller's product to prove a 2-group order.
   - **Repro:** all checkouts yielded a single `fulfilmentGroup`. No fixture exists to produce two.
   - **Why it fails:** A headline P2 acceptance criterion is effectively untested; QA cannot confirm the split, payment fan-out, or per-group headline behaviour.
   - **Root cause:** Mock dataset has one seller with both products.
   - **Recommended fix (for architect):** Add a second active seller + ≥1 product/variant to `mock-data` (and a contract-spec assertion that a cross-seller cart yields two `fg_*` groups). This also unblocks proper P3 fulfilment testing.

7. **[MINOR] Order item titles are locale-frozen at checkout, not re-localized on read**
   - **Where:** `apps/api/src/domains/orders/orders.service.ts:169` (`toDto` takes `_locale` but ignores it; returns stored `productTitle` snapshotted at checkout, `:134`).
   - **What:** An order placed in FR shows French titles even when read with `Accept-Language: en` (verified live). Defensible as a historical snapshot, but arch §3.4 prefers language-neutral, re-localizable responses.
   - **Recommended fix (for architect):** Confirm intent. If bilingual order history is desired, snapshot both `productTitleFr/En` (or re-resolve from product) and pick by request locale in `toDto`.

8. **[MINOR] `resolveZoneId` matches `city` case-sensitively (commune is case-insensitive)**
   - **Where:** `apps/api/src/utils/zone.ts:14` — `z.city === city` (exact) vs `z.name...toLowerCase()` for commune.
   - **What:** "kinshasa" vs "Kinshasa" would fail city match → `zoneId=null` → `deliveryFee=0` silently. Inconsistent normalization; an unmatched zone silently yields a free delivery rather than an error.
   - **Recommended fix (for architect):** Normalize city the same way (trim+lowercase), and decide whether an unresolvable zone should hard-fail checkout rather than default to fee 0.

9. **[MINOR] `ProductDetail.variants[].stockQty` exposes available inventory (stock − reserved) as `stockQty`**
   - **Where:** `apps/api/src/domains/catalogue/catalogue.service.ts:90`.
   - **What:** The field named `stockQty` actually returns `stockQty - reservedQty`. Functionally fine for storefront, but the name is misleading vs the schema's true `stockQty`. Cosmetic/contract-clarity only.
   - **Recommended fix (for architect):** Rename the DTO field to `available` (or document the semantics) — architect's call; not load-bearing for P2.

10. **[NIT] Empty-cart checkout returns generic `VALIDATION.FAILED`**
    - **Where:** `apps/api/src/domains/orders/orders.service.ts:60`.
    - **What:** `throw new AppError('VALIDATION.FAILED', 422)` for an empty cart. A `CART.*`/`CHECKOUT.*`-namespaced code would be clearer to clients. Low impact.

11. **[NIT] Scope enum mismatch: arch schema says `all|category|seller`, code/fixture use `platform`**
    - **Where:** arch `promo_codes.scope` comment `-- all|category|seller`; impl `cart.service.ts:153` rejects `scope !== 'platform'`; fixture `scope:"platform"`.
    - **What:** The implemented scope vocabulary (`platform`) doesn't match the documented schema enum. Works internally (fixture matches code) but diverges from the architecture spec; will matter when category/seller-scoped promos arrive.
    - **Recommended fix (for architect):** Reconcile the scope vocabulary between schema doc, fixtures, and code.

### Pre-recorded items observed (NOT QA findings — assigned to P3 per architect)
- **G1** guarded write-side `OrderEngine.transition()` — confirmed absent; item-status changes are direct `repo.update()` in services. Carried to P3.
- **G2** `/orders/:id/cancel`, `/reorder`, `/tracking` — confirmed not present (out of P2 scope).
- **G3** partial-delivery headline flag — `deriveHeadline` returns a status string with no partial flag. Latent (no mixed OUT_FOR_DELIVERY in P2). Carried to P3.
- **G4** `fulfilmentGroup = fg_<sellerId>` (grouping key, not prefixed-nanoid PK) — observed, no action.
- **G5** `as never` repo-update casts — observed throughout, no action.

### Acceptance criteria (epic §"P2 Commerce core")
- [x] `GET /products|/categories|/stores|/search|/home-feed` — all 6 routes live, bilingual FR/EN verified.
- [x] Cart CRUD — add/update/remove + stock guards + validation verified.
- [ ] `/cart/promo` (all branches) — valid/invalid/min-not-met/empty live; expired/usage/scope code-verified only (no fixtures). **`DELETE /cart/promo` BROKEN (F1)** and **per-user-limit branch not enforced (F5)**.
- [x] `/checkout` reserve + per-zone fee Δ3 — verified (Gombe 3.0; reservation increments reservedQty).
- [~] `/checkout` COD cap Δ2 — cap verified live; **cod_enabled gate uses wrong code (F4)**.
- [~] `/payments` stripe/airtel/cod — all three live; **COD stock-commit broken (F2)**.
- [ ] Order engine multi-seller split — code present but **unverifiable: no multi-seller fixtures (F6)**.
- [~] State machine transitions enforced — read-side `deriveHeadline` correct; write-side guarded transition absent (G1, P3).
- [x] Headline derivation correct — PENDING_PAYMENT→PAID→AUTO_PROCESSING verified; matches §6.2 ordinal/terminal rules.
- [x] Reservation TTL sweep — `@Cron(EVERY_MINUTE)` + `sweepExpiredReservations` wired and logically correct (no expired order to trigger live; code-verified: restores reservedQty, items→CANCELLED, order→CANCELLED).
- [x] COD → AUTO_PROCESSING + `pending_cod` — verified live.
- [x] Mock-mode parity-ready / FR/EN labels — i18n-check PASS (40/40, FR/EN parity); catalogue/category/product bilingual verified.

**Single most important issue:** F1 — `DELETE /cart/promo` is route-shadowed and unreachable, so an applied promo can never be removed and silently leaks into checkout (confirmed live: an order carried an unintended discount).

---

## Fix round 1 — architect verification

**Date:** 2026-06-08 · **Reviewer:** architect (Opus) · **Verdict:** **PASS**
**Tree verified:** `feat/somba-build` @ HEAD `b4db538`. Fix-round commits
`104d53b..541cdd3` (7 contiguous commits, one per unit U1–U7).

### How verified (cheap gate — build note + plan + spot-checked diffs)
- Read the build note (`builds/somba-p2-commerce-core-FIX1.md`), the Fix plan
  round 1 (U1–U7), and the QA findings (F1–F11).
- `git show` on each fix commit for the CRITICAL + MAJOR items; per-commit
  `--stat` to confirm file footprint matches the plan exactly.
- Re-ran the green gate at HEAD: contracts build EXIT 0; `tsc -b` EXIT 0;
  `i18n-check` PASS (**43/43** ErrorCodes, FR/EN parity, +3 new codes); test
  suite **9 suites / 47 tests pass**.

### Finding-by-finding resolution (confirmed in the diff)
| F# | Sev | Resolved? | Evidence |
|----|-----|-----------|----------|
| F1 | CRITICAL | ✅ | `cart.controller.ts` (104d53b): `removeItem`/`@Delete cart/:itemId` moved to LAST, after `applyPromo` + `clearPromo`. Route audit in build note covers all 4 P2 controllers — no other `:param`-before-static collision. |
| F2 | MAJOR | ✅ | `payments.service.ts` (32c1ad5): COD branch now mirrors card/wallet commit — `reservedQty = max(0, reservedQty - qty); stockQty -= qty` before items→AUTO_PROCESSING; payment stays `pending_cod` (no capture). Matches the DEFINITIVE arch §6.3 ruling. |
| F3 | MAJOR | ✅ | `cart.service.ts` adds `getCheckoutLines()` (filtered: active + non-deleted product); `orders.service.ts` (1f58dcb) reservation loop AND order-item loop both iterate the single `lines` set. Raw `cartItemRepo.findByCartId` no longer drives reservation/order items. |
| F4 | MAJOR | ✅ | `orders.service.ts` (7f045bb): `cod_enabled=false` → `CHECKOUT.COD_DISABLED` (422); cap path retains `CHECKOUT.COD_CAP_EXCEEDED` — two distinct gates, both localised FR/EN. |
| F5 | MAJOR | ✅ | New `promo-redemption.repository.interface.ts` + `mock-promo-redemption.repository.ts` + `REPO.PROMO_REDEMPTION` token + DI bind/export (c4c6480). `applyPromo` enforces `perUserLimit` via `countByPromoAndBuyer` → `CART.PROMO_USAGE_EXCEEDED`; checkout writes a redemption row. Source-of-truth split (redemptions = per-user, `usedCount` = global) per plan. |
| F6 | MAJOR | ✅ | Fixtures `usr_seller2`/`sp_seller2`/`prod_003`/`var_004` added (c15e1a5); new `Multi-seller split (F6)` contract test asserts `sellerIds.size === 2` (usr_seller1 + usr_seller2) and 2 items. Test passes (47th test). |
| F8 | MINOR | ✅ | `zone.ts` (1f58dcb): city now `.trim().toLowerCase()` matched (parity with commune); `orders.service.ts` hard-fails `CHECKOUT.ZONE_UNAVAILABLE` before `getDeliveryFee` when `zoneId` null. |
| F10 | NIT | ✅ | Empty-cart checkout → `CHECKOUT.EMPTY_CART` (replaces `VALIDATION.FAILED`); second guard on `lines.length` after `getCheckoutLines`. |
| F11 | NIT | ✅ | `cart.service.ts` guard `scope !== 'all'`; fixture `promo_codes.json` scope `platform`→`all`. Reconciled to schema enum `all|category|seller`. |

### Deferred items (documented, not re-findable against P2)
- **F7** (locale-frozen order titles) — deferred to P5 order-history surface;
  rationale recorded in Fix plan §"Deferred". No code change. ✅ correct.
- **F9** (`stockQty` exposes available) — deferred to catalogue-DTO freeze (P5);
  U7 (541cdd3) adds the documenting comment in `catalogue.service.ts`. ✅ correct.
- **G1/G3** (write-side `transition()`, partial-delivery flag) — pre-recorded,
  carried to P3. Untouched, as intended.

### Scope discipline
- The 7 fix commits (`104d53b..541cdd3`) touch **exactly** the 19 files the plan
  enumerated — no spill into web (`apps/web`, `packages/ui-web`), no P1 auth/
  account files, no unplanned modules. (The wider `df7a2f3..HEAD` stat includes
  intervening P1 fix-round commits; those are not part of this fix round.)
- New `as never` casts follow only the sanctioned repo-update pattern. No new
  hardcoded user-facing strings — all 3 new messages routed through `errors.json`.

### Plan-adherence notes / minor observations (non-blocking)
1. **Build note SHA↔unit table is mislabelled** (cosmetic). The note maps U1→104d53b
   and lists 32c1ad5 under "U2 error codes", but the actual commit content is:
   104d53b = route reorder (U1), 7f045bb = error codes/scope (U2), 32c1ad5 = COD
   stock commit (U3). The *code* is correct and complete in all three; only the
   note's table rows are transposed. No code impact — flagged for the record.
2. Test count landed at 47 (plan estimated 45) because P1 fix rounds added 2 tests
   post-QA-measurement; U6 added exactly 1 as planned. Expected and explained in
   the build note.

### Regression check
- Existing stripe checkout (addr_buyer1a → Gombe fee 3.0 → PAID) still green in
  `commerce.contract.spec`. Full suite 47/47, tsc clean, i18n 43/43. No regression.

### Verdict: PASS → READY_FOR_QA
All eight fixed findings (F1–F6, F8, F10, F11) are resolved in the diff and match
the Fix plan; F7/F9 deferred-and-documented; no scope creep; P2 epic acceptance
criteria intact. **Next action: re-QA** — spawn the QA specialist for the fix-round-1
re-verification pass against the checklist in the Fix plan §"QA re-verification".

---

## Re-QA round 1

**Verdict:** QA_PASS
**Build round reviewed:** fix round 1
**Tree verified:** `feat/somba-build` @ HEAD `b4db538` (clean working tree on this branch; no stray checkout switch this run — I owned port 3000, the other agent on 3001).

**How it was verified:**
- Green gate at HEAD: `npm run build --workspace packages/contracts` EXIT 0; `npm run typecheck` (`tsc -b packages/contracts apps/api`) EXIT 0 (no diagnostics); `node scripts/i18n-check.mjs` PASS — **43/43 ErrorCodes**, FR/EN parity across all namespaces; `npm test --workspace apps/api` = **9 suites / 47 tests pass** (incl. the new `Multi-seller split (F6)` contract test).
- Booted the API in mock mode from a fresh `nest build` (`PORT=3000 node dist/main.js`). Note: found a **stale older build** already squatting port 3000 (uptime 1188s, served only prod_001/prod_002, no prod_003) — killed it and booted my own (uptime 4s, products = prod_003/prod_002/prod_001) to ensure I was testing the canonical fix-round tree. MockStore boot log confirmed fix-round fixtures loaded: products 3, variants 4, seller_profiles 2, promo_redemptions table present, promo_codes scope `all`.
- Live-curled every fixed finding as buyer1 (`aline@example.cd` / `Passw0rd!`), plus a regression sweep of the core happy path, promo branches, RBAC, and idempotency on the changed routes. Source-read the changed files (`cart.service.ts`, `orders.service.ts`, `payments.service.ts`, `zone.ts`, `errors.json`, `constants.ts`, `data-source.module.ts`, contract spec) to confirm code matches behaviour.

### Per-finding resolution (live re-verification)
| F# | Sev | Status | Live evidence |
|----|-----|--------|---------------|
| F1 | CRITICAL | **RESOLVED** | Apply WELCOME10 (discount 5) → `DELETE /cart/promo` → `{ok:true, promoCode:null, discount:0}`, cart item retained. No NOT_FOUND; route shadow gone (Nest route map shows `cart/promo DELETE` mapped before `cart/:itemId DELETE`). |
| F2 | MAJOR | **RESOLVED** | var_003 (stock 50) → checkout COD (available→49, reserved 1) → pay COD → payment `pending_cod`, order+items `AUTO_PROCESSING`, available stays 49. Source confirms COD branch now does `reservedQty=max(0,reserved-qty); stockQty-=qty` — stock committed, no permanent reservation. No capture (correct per arch §6.3). |
| F3 | MAJOR | **RESOLVED** | Every order's `total` == subtotal − discount + deliveryFee, and `items` summed to the order total on all live orders (single-seller, multi-seller, promo, COD, stripe). Source: `getCheckoutLines()` (filter `deletedAt || status!=='active'`) is the single set driving pricing, reservation (line 91), and order-items (line 125). Raw `findByCartId` no longer drives reservation/order creation. |
| F4 | MAJOR | **RESOLVED** | Cap path live: cart 199.96 > 150 + COD → `CHECKOUT.COD_CAP_EXCEEDED`. Source: line 84 = cap → `COD_CAP_EXCEEDED`; line 87 = `cod_enabled=false` → distinct `CHECKOUT.COD_DISABLED`. Both codes localised FR/EN (verified in errors.json). Disabled branch not live-toggleable (no admin settings endpoint in P2) — code-confirmed. |
| F5 | MAJOR | **RESOLVED** | buyer1: apply WELCOME10 → checkout (writes redemption) → new cart → re-apply WELCOME10 → `CART.PROMO_USAGE_EXCEEDED`. perUserLimit enforced via `countByPromoAndBuyer` (cart.service.ts:197-201); redemption row written at checkout (orders.service.ts:151). Branch order correct: invalid→expired→global usage→per-user→min-order→scope. |
| F6 | MAJOR | **RESOLVED** | Cross-seller cart (var_001 seller1 + var_004 seller2) → checkout → `GET /orders/:id` → 2 items, 2 distinct sellerIds {usr_seller1, usr_seller2}, total 62.98. New contract test asserts `sellerIds.size===2` (passes as 47th test). seller2 login also works (fixtures valid). |
| F8 | MINOR | **RESOLVED** | Unknown zone (commune Ngaliema) → checkout → `CHECKOUT.ZONE_UNAVAILABLE` (no silent fee-0). Mixed-case commune `GOMBE` resolves → fee 3.0 (commune is free-text, reachable). `zone.ts` normalizes both city + commune (trim+lowercase). City is enum-constrained at the address DTO (`Kinshasa`/`Lubumbashi`) so lowercase-city can't reach the resolver via API — the city normalization is correct defensive code regardless. |
| F10 | NIT | **RESOLVED** | Empty-cart checkout → `CHECKOUT.EMPTY_CART` (was `VALIDATION.FAILED`). Two guards (cartDto.items + lines.length). |
| F11 | NIT | **RESOLVED** | Fixture scope `all`; code guard `scope !== 'all'`. WELCOME10 applies cleanly (discount 5) — scope branch passes for `all`. |

**Deferred (correctly untouched, not re-found):** F7 (locale-frozen titles → P5), F9 (`stockQty`=available; U7 doc comment present in `catalogue.service.ts`). **Pre-recorded to P3 (not re-found):** G1 (write-side `transition()`), G3 (partial-delivery flag).

### Regression sweep — all green, no new findings
- **Core happy path:** catalogue (bilingual FR `Casque audio sans fil` / EN `Wireless Headphones`) → cart → checkout stripe (Gombe fee 3.0, total 42.98 for var_003×2) → pay stripe → payment `captured` → order+item `PAID` → order read PAID. ✅
- **Promo (valid):** WELCOME10 on 49.99 → discount 5, total 47.99; invalid code `NOPE` → `CART.PROMO_INVALID`. Branch ordering verified in source (all 5 branches reachable). ✅
- **RBAC on changed routes:** no token `/cart` → 401; seller token `/cart` → `RBAC.FORBIDDEN`; catalogue public → 200. ✅
- **Idempotency on `/payments`:** same Idempotency-Key replay → same payment id (`pay_5Um7…`); re-pay PAID order with new key → `CONFLICT`. ✅
- **Build/test gate:** typecheck EXIT 0, i18n 43/43, **47/47 tests pass**. ✅

**New regression findings:** **NONE.**

### Acceptance criteria (epic §"P2 Commerce core") — re-checked
- [x] `GET /products|/categories|/stores|/search|/home-feed` — live, bilingual FR/EN.
- [x] Cart CRUD — add/update/remove + stock guards.
- [x] `/cart/promo` (all branches) — `DELETE /cart/promo` now clears (F1); per-user limit enforced (F5); all 5 branches reachable and correctly ordered.
- [x] `/checkout` reserve + per-zone fee Δ3 — Gombe 3.0; unknown zone hard-fails (F8).
- [x] `/checkout` COD cap Δ2 — cap → `COD_CAP_EXCEEDED`, disabled → distinct `COD_DISABLED` (F4).
- [x] `/payments` stripe/airtel/cod — stripe captured/PAID; COD commits stock + `pending_cod`/AUTO_PROCESSING (F2).
- [x] Order engine multi-seller split — cross-seller cart → 2 fulfilment groups / 2 distinct sellers (F6); contract test asserts it.
- [~] State machine transitions enforced — read-side correct; write-side guarded `transition()` (G1) carried to P3 (not a P2 blocker per epic wording).
- [x] Headline derivation correct — PENDING_PAYMENT→PAID/AUTO_PROCESSING verified.
- [x] Reservation TTL sweep — `@Cron` + `sweepExpiredReservations` wired (code-verified; no expired order to trigger live).
- [x] COD → AUTO_PROCESSING + `pending_cod` — verified live.
- [x] Mock-mode parity-ready / FR/EN labels — i18n-check 43/43 FR/EN parity; catalogue bilingual verified.

### Verdict: QA_PASS
All 8 fix-round findings (F1–F6, F8, F10, F11) are resolved and verified by live curl; F7/F9 correctly deferred-and-documented; G1/G3 correctly carried to P3. No regressions in the core happy path, promo branches, RBAC, or idempotency. Suite 47/47, tsc clean, i18n 43/43. **P2 commerce core is clean — ready to proceed (next phase / merge per the SCRATCH single-PR-at-end policy). Findings (none) go to the architect.**
