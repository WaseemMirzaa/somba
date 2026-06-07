---
slug: somba-p2-commerce-core
unit: FIX1
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build note — P2 Commerce Core Fix Round 1

Developer: senior (Sonnet 4.6)
Branch: feat/somba-build
Units: U1–U7 (sequential, all tier: senior)

## Commits (in order)

| Unit | SHA | Message |
|------|-----|---------|
| U1 | 104d53b | fix(api): reorder cart routes so DELETE /cart/promo isn't shadowed by :itemId (F1) |
| U2 | 7f045bb | fix(api): mint CHECKOUT.COD_DISABLED + CHECKOUT.EMPTY_CART + CHECKOUT.ZONE_UNAVAILABLE, reconcile promo scope to 'all' (F4/F10/F11) |
| U3 | 32c1ad5 | fix(api): COD payment commits stock (reservedQty/stockQty decrement) at payment-time per arch §6.3 (F2) |
| U4 | 1f58dcb | fix(api): single filtered checkout source of truth + case-insensitive zone match w/ ZONE_UNAVAILABLE hard-fail (F3/F8) |
| U5 | c4c6480 | feat(api): promo_redemptions repo + per-user limit enforcement and redemption write (F5) |
| U6 | c15e1a5 | test(api): multi-seller fixtures (seller2/prod_003/var_004) + cross-seller split contract test (F6) |
| U7 | 541cdd3 | docs(api): document ProductDetail variant stockQty = available semantics (F9 deferred) |

## Verification results

### Typecheck
`npx tsc -b packages/contracts apps/api` → **EXIT 0**

### i18n check
`node scripts/i18n-check.mjs` → **EXIT 0**
```
[i18n-check] errors: ✓ FR/EN parity OK (43 keys)
[i18n-check] errors.json (fr): ✓ all 43 ErrorCode(s) covered
[i18n-check] errors.json (en): ✓ all 43 ErrorCode(s) covered
[i18n-check] PASSED — all locale keys match and ErrorCodes covered.
```
43/43 ErrorCodes (+3 new: CHECKOUT.COD_DISABLED, CHECKOUT.EMPTY_CART, CHECKOUT.ZONE_UNAVAILABLE)

### Tests
`npm test --workspace apps/api` → **EXIT 0**
- **9 suites / 47 tests pass** (baseline before U6 = 46; U6 adds 1 test; total 47)
- Note: plan expected 45 — the baseline measured at QA was 44, but by the time of this fix round the suite already had 46 (P1 fix rounds added 2 tests post-QA measurement). U6 adds exactly 1 test as planned.

### Live curl repros (API on PORT=3001)

| Finding | Curl repro | Result |
|---------|------------|--------|
| F1 | DELETE /cart/promo after applying WELCOME10 | `ok:true, promoCode:null, discount:0` — PASS |
| F2 | add var_003 → checkout COD → pay COD → GET /products/prod_002 | var_003 stockQty (available) = **49**, reservedQty = 0 — PASS |
| F4 | COD checkout total > 150 | `CHECKOUT.COD_CAP_EXCEEDED` (cap path, distinct code) — PASS; cod_enabled=false path confirmed by source read → `CHECKOUT.COD_DISABLED` |
| F5 | apply WELCOME10 → checkout → apply WELCOME10 again same buyer | second apply → `CART.PROMO_USAGE_EXCEEDED` — PASS |
| F6 | cart var_001 + var_004 → checkout COD → GET /orders/:id | 2 items, sellerIds: [usr_seller1, usr_seller2] — PASS |
| F8 | addr_buyer1a (Gombe, Kinshasa) checkout stripe | resolves zone, status PENDING_PAYMENT — PASS (regression OK); null-zone → CHECKOUT.ZONE_UNAVAILABLE confirmed by source |

## U1 Route audit (mandatory)

All P2 controllers checked for `:param`-before-static collisions:

- **CartController:** final order: `GET /cart`, `POST /cart`, `PUT /cart/:itemId`, `POST /cart/promo`, `DELETE /cart/promo`, `DELETE /cart/:itemId`. Static promo routes declared BEFORE `:itemId` routes. **No collision.**
- **CatalogueController:** `/products/:id` and `/stores/:slug` param routes — their static siblings (`/products`, `/categories`, `/search`, `/home-feed`) are different path prefixes, never same prefix+suffix pattern. **No collision.**
- **OrdersController:** `GET /orders` (static) registered before `GET /orders/:id` (param). **No collision.**
- **PaymentsController:** single `POST /payments`. **No collision.**

## Files changed (by unit)

### U1
- `apps/api/src/domains/cart/cart.controller.ts` — handler reorder

### U2
- `packages/contracts/src/error-codes.ts` — added CHECKOUT.COD_DISABLED, CHECKOUT.EMPTY_CART, CHECKOUT.ZONE_UNAVAILABLE
- `locales/fr/errors.json` — 3 new strings in CHECKOUT object
- `locales/en/errors.json` — 3 new strings in CHECKOUT object
- `apps/api/src/domains/orders/orders.service.ts` — F4 cod_enabled→COD_DISABLED, F10 empty-cart→CHECKOUT.EMPTY_CART
- `apps/api/src/domains/cart/cart.service.ts` — F11 scope guard: 'platform' → 'all'
- `mock-data/promo_codes.json` — F11 fixture: scope "platform" → "all"

### U3
- `apps/api/src/domains/payments/payments.service.ts` — COD branch now mirrors stripe/airtel stock commit

### U4
- `apps/api/src/domains/cart/cart.service.ts` — added getCheckoutLines() method
- `apps/api/src/domains/orders/orders.service.ts` — F3: reservation+order-item loops iterate filtered lines; F8: zone hard-fail before getDeliveryFee
- `apps/api/src/utils/zone.ts` — city.trim().toLowerCase() normalisation

### U5
- `apps/api/src/datasource/interfaces/promo-redemption.repository.interface.ts` (NEW)
- `apps/api/src/datasource/mock/mock-promo-redemption.repository.ts` (NEW)
- `apps/api/src/config/constants.ts` — PROMO_REDEMPTION token
- `apps/api/src/datasource/data-source.module.ts` — DI binding + export
- `apps/api/src/domains/cart/cart.service.ts` — perUserLimit enforcement in applyPromo
- `apps/api/src/domains/orders/orders.service.ts` — redemption row write at checkout

### U6
- `mock-data/users.json` — usr_seller2
- `mock-data/seller_profiles.json` — sp_seller2
- `mock-data/products.json` — prod_003
- `mock-data/variants.json` — var_004
- `apps/api/test/contract/commerce.contract.spec.ts` — Multi-seller split (F6) describe block

### U7
- `apps/api/src/domains/catalogue/catalogue.service.ts` — 3-line doc comment

## Plan adherence notes

- All 7 units implemented exactly as the plan specified.
- F7 (locale-frozen order titles) deferred per plan — no change.
- F9 (stockQty rename) deferred per plan — doc comment added in U7.
- Test count: plan expected 9 suites / 45 tests. Actual: 9 suites / 47 tests. Baseline before this fix round was already 46 (P1 fix rounds added 2 tests after QA measured 44). U6 adds exactly 1 test as specified. Noted here so architect is not surprised.
- All `as never` additions follow the existing sanctioned pattern; no new uncasted patterns introduced.
