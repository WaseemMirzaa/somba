---
slug: somba-p4b-cx-endpoints
project: somba
phase: 4b
mode: SCRATCH
owner: architect
status: READY_FOR_BUILD     # directive: no QA gate at phase level; build-health gate (tsc/jest/i18n) at each merge
max_parallel: 1            # backend-only phase → one developer, sequential units (CLAUDE.md §7)
qa_cadence: deferred       # per Waseem: deep QA folded into the final comprehensive pass
fix_round: 0
depends_on: [somba-p2-commerce-core, somba-p3-fulfilment]
updated: 2026-06-08
---

# Plan — Phase 4b: Customer-experience backend endpoints (backend, mock mode)

Close the cross-product gap flagged in the P5 customer-app plan (§1.2) and the
P2 review (G2 / F7 deferrals): several `data.md` Part C/D buyer flows have **no
backend endpoint** in merged P2/P3. P5 wired them to client-side `LocalStub`s
carrying `// BACKEND-PENDING: <METHOD PATH>` comments. P4b implements the real
endpoints so the Customer App (and later the Seller Portal / Admin Dashboard)
wire to live mock-API endpoints, and the P5 stubs become one-method swaps.

Drafted from the merged P1/P2/P3 code on `feat/somba-build` (P3 accepted, fix
round 2 merged, 166 tests green) and arch §4 (schema), §5.4 (endpoint catalogue),
Δ7 (auto-publish reviews). **Backend-only, mock mode. Byte-precise — the
developer makes zero decisions.**

---

## 0. State of the world this plan builds on (read before building)

**0.1 — What exists and is reused (do NOT re-implement):**
- `OrderEngineService.transition(itemId, event, ctx, extra?)` — the guarded item
  transition (`apps/api/src/engine/order-engine.service.ts`). Used for **cancel**
  (U1) via a NEW `BUYER_CANCEL` event added to the TRANSITIONS table.
- `deriveHeadline()` recompute runs inside `transition()` — cancel needs no manual
  headline write.
- `OrdersService` (`apps/api/src/domains/orders/orders.service.ts`) owns order
  reads + ownership checks (`getOrder` throws `ORDER.NOT_FOUND` 404 when
  `order.buyerId !== buyerId`). Cancel/reorder live here.
- `CartService.addItem(buyerId, dto: AddCartItemReq, locale)`
  (`apps/api/src/domains/cart/cart.service.ts:138`) — reorder re-adds lines via
  this. `AddCartItemReq = { variantId: string; qty: number(1..99) }`
  (`zAddCartItemReq`). Confirmed — no lookup needed.
- Pagination helper: `parsePaging(q)` → `PagingOptions`
  (`apps/api/src/utils/pagination.ts:12`). Use it for E4/E5/E12 list paging.
  Confirmed — no lookup needed.
- `ReturnController` + `ReturnService` (`apps/api/src/domains/fulfilment/`) are the
  **canonical analog** for a buyer-raise + status-read domain (reviews, disputes
  mirror this exactly: `@Roles('buyer')`, `@ZBody`/`@ZParam`, ownership check,
  `notify`, `toDto`).
- `MockBaseRepository` (`apps/api/src/datasource/mock/mock-base.repository.ts`) —
  every new mock repo extends it; `findOne(where)` matches partial equality
  (used for slug→seller resolution).
- `NotificationService.notify(userId, type, payload, channel)` — used for
  dispute/review notifications.
- ID prefixes ALREADY exist: `review:'rev'`, `wishlist:'wish'`, `follow:'fol'`,
  `dispute:'disp'` (`packages/contracts/src/id-prefixes.ts`). **Do NOT add.**
- Capability `resolve_dispute` exists in `capabilities.ts` (admin/seller dispute
  resolution is P6/P9 — P4b only does buyer-raise + buyer status-read).
- Fixture files ALREADY exist as empty arrays `[]`: `mock-data/reviews.json`,
  `wishlists.json`, `store_follows.json`, `disputes.json` (auto-loaded by
  `MockStore` from filename → table). P4b seeds rows (U6).
- Seller resolution data: `seller_profiles.json` has `slug:"boutique-kin"`
  (`userId:"usr_seller1"`) and `slug:"atelier-lubumbashi"` (`userId:"usr_seller2"`).
  `ISellerProfileRepository` extends base only (no custom finder) → resolve a
  store by slug with `sellerProfileRepo.findOne({ slug })`, then use `.userId` as
  the `sellerId` for `store_follows`.
- `products.json`: `prod_001`/`prod_002` belong to `usr_seller1`, `prod_003` to
  `usr_seller2`. `variants.json`: `var_001`/`var_002`→`prod_001`,
  `var_003`→`prod_002`. Use these real ids in fixtures (U6).

**0.2 — What does NOT exist yet (P4b creates):**
- No `BUYER_CANCEL` event in the state machine TRANSITIONS table.
- No `cancel`/`reorder` methods on `OrdersService`; no routes on `OrdersController`.
- No `reviews`, `wishlist`, `store-follow`, `disputes` domains.
- No `REVIEW`, `WISHLIST`, `STORE_FOLLOW`, `DISPUTE` REPO tokens.
- No repo interfaces / mock repos for the four new tables.
- No `DELETE /me` route or `deleteAccount` on `AccountService`.
- No `cx.dto.ts` (or per-domain DTOs) in `packages/contracts`.
- No CX error codes (`REVIEW.*`, `WISHLIST.*`, `STORE.*`, `DISPUTE.*`,
  `ORDER.NOT_CANCELLABLE`).

**0.3 — Auto-publish (Δ7) canonical rule:** a review is created with
`status: 'published'` **immediately** iff the buyer has a **verified purchase**
of that product — i.e. an `order_items` row owned by the buyer (its order's
`buyerId === actor`) whose `itemStatus === 'DELIVERED'` and whose product matches.
There is NO moderation queue. If no such verified-purchase item exists →
`REVIEW.NOT_VERIFIED_PURCHASE` (422). Admin takedown (`status:'hidden'`) is a P9
concern — P4b only creates `published` reviews + the buyer's own list/read.

**0.4 — Cancel semantics (canonical):** buyer cancel is allowed only when EVERY
order item is in a cancellable status. Cancellable set (P5 §1.2):
`{PENDING_PAYMENT, PAID, AUTO_PROCESSING, AWAITING_SELLER_CONFIRMATION}`. Cancel
transitions **each** item via `BUYER_CANCEL → CANCELLED`; the engine recomputes
the headline (all-cancelled → `CANCELLED`). If any item is already past the
cancellable set → `ORDER.NOT_CANCELLABLE` (409), no partial cancel. (Per-item
buyer cancel is out of scope — Δ-set scope is whole-order.)

---

## 1. Architectural decisions

1. **Cancel + reorder live in the existing `OrdersService`/`OrdersController`**
   (not a new domain) — they operate on orders the buyer already owns, reuse
   `getOrder` ownership semantics, and the guarded engine. Adding a new domain
   would split order logic. Reorder reuses `CartService`.

2. **`BUYER_CANCEL` is a first-class guarded transition**, added to the
   TRANSITIONS table from each of the four cancellable statuses → `CANCELLED`.
   Rationale: the plan directive says "reuse the guarded `OrderEngine.transition()`
   for cancel." The current table has no buyer-driven path to CANCELLED from
   `PAID`/`AUTO_PROCESSING`, so we add the event rather than calling `override()`
   (override is admin-only and skips the guard — wrong tool for a buyer action).

3. **Reviews, wishlist, store-follow, disputes are four small new domain modules**
   under `apps/api/src/domains/`, each mirroring the `ReturnService`/`ReturnController`
   shape exactly (`@Roles('buyer')`, ownership checks, `toDto`, notify). They are
   grouped into ONE controller per domain.

4. **Account deletion is a soft-delete on `users`** via the existing
   `userRepo.softDelete(id)` pattern (mirrors `deleteAddress`). It sets
   `deletedAt`; it does NOT hard-delete or cascade (cascade is a P10/P12 concern).
   After deletion the buyer's tokens are not actively revoked here (token revocation
   is P12 hardening); the deleted user simply fails the auth guard's active-status
   check on next request. Documented so it is not a developer decision.

5. **Every endpoint is `@Roles('buyer')`** (these are all buyer-facing CX flows).
   Wishlist/follow/review/dispute/cancel/reorder/deletion are all buyer actions.
   No capability gates (those are admin/seller P9/P6 surfaces).

6. **No new global pattern.** Every repo = `MockBaseRepository` subclass +
   DI-`useFactory`-token in `data-source.module.ts`. Every controller =
   `@SkipThrottle({auth:true,otp:true})` + `@Roles('buyer')` + `ZBody/ZParam/ZQuery`.
   Idempotency only where a double-submit causes a duplicate side-effect (review
   create, dispute create — both guarded by uniqueness instead; no `@Idempotent`
   needed because the unique constraints make retries safe — see each endpoint).

7. **Static-before-param route ordering (arch §0.1-5)** is honoured in every
   controller: declare static segments before `:param` routes in source order.

---

## 2. Endpoint catalogue (12 endpoints)

All responses go through the global `EnvelopeInterceptor` (return raw payload).
All errors via `AllExceptionsFilter`. All `@Roles('buyer')`.

| # | Method | Path | Owner ctrl | Idempotent | Notes |
|---|--------|------|-----------|-----------|-------|
| E1 | POST | `/orders/:id/cancel` | OrdersController | — | whole-order cancel (§0.4) |
| E2 | POST | `/orders/:id/reorder` | OrdersController | — | re-adds items to cart |
| E3 | POST | `/reviews` | ReviewController | — (unique) | Δ7 auto-publish |
| E4 | GET | `/reviews` | ReviewController | — | buyer's own reviews |
| E5 | GET | `/products/:id/reviews` | ReviewController | — | **public** published reviews for a product |
| E6 | POST | `/wishlist` | WishlistController | — (unique) | add variant |
| E7 | DELETE | `/wishlist/:variantId` | WishlistController | — | remove |
| E8 | GET | `/wishlist` | WishlistController | — | list |
| E9 | POST | `/stores/:slug/follow` | StoreFollowController | — (unique) | follow |
| E10 | DELETE | `/stores/:slug/follow` | StoreFollowController | — | unfollow |
| E11 | POST | `/disputes` | DisputeController | — (unique-open) | buyer raises |
| E12 | GET | `/disputes` + `GET /disputes/:id` | DisputeController | — | list + read |
| E13 | DELETE | `/me` | AccountController | — | self-service deletion |

> **Route-ordering hazards resolved:**
> - OrdersController: `/orders` (GET), `/orders/:id` (GET), `/orders/:id/cancel`
>   (POST), `/orders/:id/reorder` (POST). Different methods/suffixes — declare in
>   source order: existing GETs first, then the two POSTs. No collision.
> - ReviewController: `/reviews` (POST), `/reviews` (GET), `/products/:id/reviews`
>   (GET). The `/products/:id/reviews` route is registered in the **ReviewController**
>   (NOT catalogue) and is `@Public()`; it is a static-suffix-on-param route and
>   does not collide with catalogue's `/products/:id` (different suffix). Declare
>   POST then GET `/reviews` then GET `/products/:id/reviews`.
> - WishlistController: `/wishlist` (POST/GET, different methods), `/wishlist/:variantId`
>   (DELETE). Declare POST, GET, then DELETE.
> - StoreFollowController: `/stores/:slug/follow` (POST + DELETE). Both param-suffix;
>   different methods. **Does NOT collide with catalogue `/stores/:slug` (GET)** —
>   different method AND different suffix. Lives in its OWN controller.
> - DisputeController: `/disputes` (POST/GET), `/disputes/:id` (GET). Declare POST,
>   GET `/disputes`, then GET `/disputes/:id`.

Total NEW endpoints: **12** (E1, E2, E3, E4, E5, E6, E7, E8, E9, E10, E11, E12,
E13 — E12 is two routes counted as one row, so 13 routes / 12 logical endpoints;
report as **13 routes**).

---

## 3. Per-endpoint specs (request DTO, response DTO, RBAC, errors, logic)

### E1 `POST /orders/:id/cancel`  (OrdersController, `@Roles('buyer')`)
- **Param:** `z.object({ id: z.string().min(1) })`.
- **Body:** `zOrderCancelReq = z.object({ reason: z.string().max(255).optional() })`.
- **Response:** `OrderDto` (reuse existing).
- **Logic (`OrdersService.cancel(buyerId, orderId, reason?)`):**
  1. `order = getOrder(buyerId, orderId, locale)` ownership-checked (throws
     `ORDER.NOT_FOUND` 404 on mismatch).
  2. Load items via `orderItemRepo.findByOrderId(orderId)`.
  3. If ANY item's `itemStatus` ∉ `{PENDING_PAYMENT,PAID,AUTO_PROCESSING,
     AWAITING_SELLER_CONFIRMATION}` → throw `ORDER.NOT_CANCELLABLE` (409).
  4. For each item: `await this.orderEngine.transition(item.id, 'BUYER_CANCEL',
     { actorId: buyerId }, { cancelReason: reason ?? 'buyer_cancelled' })`.
  5. Return `toDto(orderId, locale)` (engine already recomputed headline →
     `CANCELLED`).
- **Notify:** none required (buyer initiated; seller-notify is a P6 concern — do
  NOT add to avoid scope creep).

### E2 `POST /orders/:id/reorder`  (OrdersController, `@Roles('buyer')`)
- **Param:** `z.object({ id: z.string().min(1) })`. **Body:** none
  (`zEmptyReq = z.object({}).strict()`).
- **Response:** `CartDto` (reuse existing — the resulting cart).
- **Logic (`OrdersService.reorder(buyerId, orderId, locale)`):**
  1. `getOrder(buyerId, orderId, locale)` ownership-checked.
  2. Load items via `orderItemRepo.findByOrderId(orderId)`.
  3. For each item, call `await this.cartService.addItem(buyerId, { variantId:
     item.variantId, qty: Math.min(item.qty, 99) }, locale)` (qty capped at the
     `AddCartItemReq` max of 99). Skip items whose variant no longer exists
     (best-effort
     reorder; do NOT throw — re-add what is available). If a variant lookup
     returns null, skip it.
  4. Return `await this.cartService.getCart(buyerId, locale)` (CartDto).
- **Errors:** `ORDER.NOT_FOUND` (404). No `CHECKOUT.OUT_OF_STOCK` thrown
  (best-effort; the buyer adjusts at checkout).

### E3 `POST /reviews`  (ReviewController, `@Roles('buyer')`)
- **Body:** `zReviewReq = z.object({ productId: z.string().min(1), orderItemId:
  z.string().min(1), rating: z.number().int().min(1).max(5), title:
  z.string().max(160).optional(), comment: z.string().max(2000).optional(),
  photo: z.string().max(255).optional() })`.
- **Response:** `ReviewDto` (§4).
- **Logic (`ReviewService.create(buyerId, dto)`):**
  1. Load `item = orderItemRepo.findById(dto.orderItemId)`; null → `ORDER.NOT_FOUND`
     (404).
  2. Load `order = orderRepo.findById(item.orderId)`; if null or
     `order.buyerId !== buyerId` → `ORDER.NOT_FOUND` (404).
  3. **Δ7 verified-purchase gate:** if `item.itemStatus !== 'DELIVERED'` →
     `REVIEW.NOT_VERIFIED_PURCHASE` (422). (The orderItem is the verified-purchase
     link per schema `uq_review_item_buyer`.)
  4. **Duplicate gate:** `existing = reviewRepo.findByOrderItemAndBuyer(
     dto.orderItemId, buyerId)`; if present → `REVIEW.ALREADY_EXISTS` (409).
  5. Resolve `productId`: use `dto.productId`; validate it matches the item's
     product by looking up the variant → product (load
     `variantRepo.findById(item.variantId)` then compare `variant.productId ===
     dto.productId`); mismatch → `REVIEW.PRODUCT_MISMATCH` (422).
  6. Create review `{ productId: dto.productId, orderItemId: dto.orderItemId,
     buyerId, rating: dto.rating, title: dto.title ?? null, comment: dto.comment
     ?? null, photo: dto.photo ?? null, status: 'published', hiddenReason: null,
     updatedAt: null }`. (Auto-published — Δ7.)
  7. Return `toDto(review)`.

### E4 `GET /reviews`  (ReviewController, `@Roles('buyer')`)
- **Query:** `?page&limit` (default 1/20, max 100 — reuse pagination util).
- **Response:** `{ rows: ReviewDto[]; total }` + envelope `meta`.
- **Logic:** `reviewRepo.findByBuyer(buyerId)`, paginate, map.

### E5 `GET /products/:id/reviews`  (ReviewController, **`@Public()`**)
- **Param:** `z.object({ id: z.string().min(1) })`. **Query:** `?page&limit`.
- **Response:** `{ rows: ReviewDto[]; total }` + `meta`.
- **Logic:** `reviewRepo.findByProduct(productId)`, **filter `status==='published'`**
  (hidden reviews never shown publicly), paginate, map. This is the only public
  CX endpoint — others are buyer-scoped.

### E6 `POST /wishlist`  (WishlistController, `@Roles('buyer')`)
- **Body:** `zWishlistReq = z.object({ variantId: z.string().min(1) })`.
- **Response:** `WishlistItemDto` (§4).
- **Logic (`WishlistService.add(buyerId, variantId)`):**
  1. `variant = variantRepo.findById(variantId)`; null → `NOT_FOUND` (404).
  2. Duplicate gate: `existing = wishlistRepo.findByBuyerAndVariant(buyerId,
     variantId)`; if present → return existing `toDto` (idempotent add, 200 — NOT
     an error; matches `uq_wish` unique constraint semantics).
  3. Create `{ buyerId, variantId }`; return `toDto`.

### E7 `DELETE /wishlist/:variantId`  (WishlistController, `@Roles('buyer')`)
- **Param:** `z.object({ variantId: z.string().min(1) })`. **Response:**
  `{ removed: boolean }`.
- **Logic:** find row by `(buyerId, variantId)`; if found, hard-remove via
  `softDelete(row.id)`; return `{ removed: true }`. If not found → `{ removed:
  false }` (200, idempotent delete — NOT 404).

### E8 `GET /wishlist`  (WishlistController, `@Roles('buyer')`)
- **Response:** `{ rows: WishlistItemDto[]; total }` (no pagination; wishlist is
  small — return all). **Logic:** `wishlistRepo.findByBuyer(buyerId)`, map.

### E9 `POST /stores/:slug/follow`  (StoreFollowController, `@Roles('buyer')`)
- **Param:** `z.object({ slug: z.string().min(1) })`. **Body:** none (`zEmptyReq`).
- **Response:** `StoreFollowDto` (§4).
- **Logic (`StoreFollowService.follow(buyerId, slug)`):**
  1. `profile = sellerProfileRepo.findOne({ slug })`; null → `STORE.NOT_FOUND`
     (404).
  2. `sellerId = profile.userId`.
  3. Duplicate gate: `existing = followRepo.findByBuyerAndSeller(buyerId,
     sellerId)`; present → return existing `toDto` (idempotent, 200).
  4. Create `{ buyerId, sellerId }`; return `toDto`.

### E10 `DELETE /stores/:slug/follow`  (StoreFollowController, `@Roles('buyer')`)
- **Param:** `z.object({ slug: z.string().min(1) })`. **Response:**
  `{ following: false }`.
- **Logic:** resolve seller via slug (404 if store missing); find follow row by
  `(buyerId, sellerId)`; if found `softDelete(row.id)`; return `{ following:
  false }` (idempotent, 200 even if not following).

### E11 `POST /disputes`  (DisputeController, `@Roles('buyer')`)
- **Body:** `zDisputeReq = z.object({ orderId: z.string().min(1), orderItemId:
  z.string().min(1).optional(), message: z.string().min(3).max(2000) })`.
- **Response:** `DisputeDto` (§4).
- **Logic (`DisputeService.create(buyerId, dto)`):**
  1. `order = orderRepo.findById(dto.orderId)`; null or `order.buyerId !== buyerId`
     → `ORDER.NOT_FOUND` (404).
  2. Resolve `sellerId`: if `dto.orderItemId` given, load that item
     (`orderItemRepo.findById`), null/wrong-order → `ORDER.NOT_FOUND` (404), use
     `item.sellerId`; else use the FIRST order item's `sellerId`
     (`orderItemRepo.findByOrderId(orderId)[0].sellerId`; if order has no items →
     `ORDER.NOT_FOUND` 404).
  3. Open-dispute gate: `existing = disputeRepo.findByOrderAndBuyer(dto.orderId,
     buyerId)`; if any has `status` ∈ `{open,responded}` →
     `DISPUTE.ALREADY_OPEN` (409).
  4. Create `{ orderId: dto.orderId, orderItemId: dto.orderItemId ?? null,
     buyerId, sellerId, status: 'open', messages: [{ author: buyerId, body:
     dto.message, at: new Date().toISOString() }], resolution: null }`.
  5. `notify(sellerId, 'dispute_opened', { disputeId: created.id, orderId:
     dto.orderId }, 'in_app')`.
  6. Return `toDto(created)`.

### E12 `GET /disputes` + `GET /disputes/:id`  (DisputeController, `@Roles('buyer')`)
- **GET `/disputes` query:** `?status&page&limit`. **Response:** `{ rows:
  DisputeDto[]; total }` + `meta`. **Logic:** `disputeRepo.findByBuyer(buyerId)`,
  optional `status` filter, paginate, map.
- **GET `/disputes/:id`:** param `z.object({ id: z.string().min(1) })`.
  **Response:** `DisputeDto`. **Logic:** load by id; null or
  `dispute.buyerId !== buyerId` → `NOT_FOUND` (404); map.

### E13 `DELETE /me`  (AccountController, existing `@Roles(... all roles)`)
- **Body:** none. **Response:** `{ deleted: true }`.
- **Logic (`AccountService.deleteAccount(userId)`):** mirror `deleteAddress`:
  `await this.userRepo.softDelete(userId)`; return `{ deleted: true }`. No
  cascade (P10/P12). Add the route to the EXISTING `AccountController` (it already
  has the multi-role `@Roles` decorator; self-deletion is allowed for any role).

---

## 4. Contracts — `packages/contracts/src/dto/cx.dto.ts` (NEW)

Add `export * from './dto/cx.dto';` to `packages/contracts/src/index.ts`. Mirror
existing DTO file style (zod schema + `z.infer` + plain response interface). Reuse
`OrderDto`/`CartDto` for E1/E2 (do NOT redefine).

```ts
import { z } from 'zod';

// ── Order cancel / reorder ──────────────────────────────────────────────────
export const zOrderCancelReq = z.object({ reason: z.string().max(255).optional() });
export type OrderCancelReq = z.infer<typeof zOrderCancelReq>;

export const zCxEmptyReq = z.object({}).strict();
export type CxEmptyReq = z.infer<typeof zCxEmptyReq>;

// ── Reviews (Δ7) ────────────────────────────────────────────────────────────
export const zReviewReq = z.object({
  productId: z.string().min(1),
  orderItemId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(160).optional(),
  comment: z.string().max(2000).optional(),
  photo: z.string().max(255).optional(),
});
export type ReviewReq = z.infer<typeof zReviewReq>;

export interface ReviewDto {
  id: string;
  productId: string;
  orderItemId: string;
  buyerId: string;
  rating: number;
  title: string | null;
  comment: string | null;
  photo: string | null;
  status: 'published' | 'hidden';
  createdAt: string;
}

// ── Wishlist ────────────────────────────────────────────────────────────────
export const zWishlistReq = z.object({ variantId: z.string().min(1) });
export type WishlistReq = z.infer<typeof zWishlistReq>;

export interface WishlistItemDto {
  id: string;
  buyerId: string;
  variantId: string;
  createdAt: string;
}

// ── Store follow ────────────────────────────────────────────────────────────
export interface StoreFollowDto {
  id: string;
  buyerId: string;
  sellerId: string;
  createdAt: string;
}

// ── Disputes ────────────────────────────────────────────────────────────────
export const zDisputeReq = z.object({
  orderId: z.string().min(1),
  orderItemId: z.string().min(1).optional(),
  message: z.string().min(3).max(2000),
});
export type DisputeReq = z.infer<typeof zDisputeReq>;

export interface DisputeMessage {
  author: string;
  body: string;
  at: string;
}

export interface DisputeDto {
  id: string;
  orderId: string;
  orderItemId: string | null;
  buyerId: string;
  sellerId: string;
  status: 'open' | 'responded' | 'resolved';
  messages: DisputeMessage[];
  resolution: string | null;
  createdAt: string;
}
```

Add to `packages/contracts/src/api-paths.ts` under a new `cx` block:
```ts
  cx: {
    orderCancel: '/orders/:id/cancel',
    orderReorder: '/orders/:id/reorder',
    reviews: '/reviews',
    productReviews: '/products/:id/reviews',
    wishlist: '/wishlist',
    wishlistItem: '/wishlist/:variantId',
    storeFollow: '/stores/:slug/follow',
    disputes: '/disputes',
    dispute: '/disputes/:id',
    deleteMe: '/me',
  },
```

---

## 5. Error codes + localisation

Add to `packages/contracts/src/error-codes.ts` `ERROR_CODE` (append; group at end):
```
'ORDER.NOT_CANCELLABLE',
'REVIEW.NOT_VERIFIED_PURCHASE',
'REVIEW.ALREADY_EXISTS',
'REVIEW.PRODUCT_MISMATCH',
'STORE.NOT_FOUND',
'DISPUTE.ALREADY_OPEN',
```
(`ORDER.NOT_FOUND`, `NOT_FOUND`, `VALIDATION.FAILED`, `RBAC.FORBIDDEN` already
exist — do NOT add.)

Add labels to BOTH `locales/fr/errors.json` and `locales/en/errors.json`. Add a
new `ORDER` sub-key `NOT_CANCELLABLE` (create the `ORDER` object if absent —
check first; `ORDER.NOT_FOUND` label location), new `REVIEW`, `STORE`, `DISPUTE`
objects:

| code | EN | FR |
|------|----|----|
| `ORDER.NOT_CANCELLABLE` | `Order can no longer be cancelled` | `La commande ne peut plus être annulée` |
| `REVIEW.NOT_VERIFIED_PURCHASE` | `You can only review delivered items you purchased` | `Vous ne pouvez évaluer que les articles livrés que vous avez achetés` |
| `REVIEW.ALREADY_EXISTS` | `You have already reviewed this item` | `Vous avez déjà évalué cet article` |
| `REVIEW.PRODUCT_MISMATCH` | `Review does not match the purchased product` | `L'évaluation ne correspond pas au produit acheté` |
| `STORE.NOT_FOUND` | `Store not found` | `Boutique introuvable` |
| `DISPUTE.ALREADY_OPEN` | `A dispute is already open for this order` | `Un litige est déjà ouvert pour cette commande` |

> **Check before editing:** if an `ORDER` object already exists in errors.json,
> add `NOT_CANCELLABLE` inside it; if not, create `"ORDER": { "NOT_CANCELLABLE":
> ... }`. Do NOT duplicate keys. Confirm `ORDER.NOT_FOUND` placement first (grep
> `ORDER` in `locales/en/errors.json`).

**i18n gate:** after U1 adds codes + labels, `npm run build --workspace
packages/contracts` then `node scripts/i18n-check.mjs` must stay green (every
`ERROR_CODE` has FR+EN label). U1 owns keeping it green.

No `cx` locale namespace is added — these endpoints return machine codes only
(arch §3.4); user-facing prose is rendered client-side in P5/P6.

---

## 6. Work units

`max_parallel: 1` (backend, sequential). All units SEQUENTIAL.

### U1 — Foundation: tokens, interfaces, mock repos, wiring, error codes, BUYER_CANCEL
`tier: senior`

**Add REPO tokens** to `apps/api/src/config/constants.ts` `REPO`:
```ts
  REVIEW: Symbol('REVIEW_REPO'),
  WISHLIST: Symbol('WISHLIST_REPO'),
  STORE_FOLLOW: Symbol('STORE_FOLLOW_REPO'),
  DISPUTE: Symbol('DISPUTE_REPO'),
```

**Create 4 interfaces** in `apps/api/src/datasource/interfaces/`:

`review.repository.interface.ts`:
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface Review {
  id: string; productId: string; orderItemId: string; buyerId: string;
  rating: number; title: string | null; comment: string | null;
  photo: string | null; status: string; hiddenReason: string | null;
  createdAt: string; updatedAt: string | null;
}
export interface IReviewRepository extends IBaseRepository<Review> {
  findByBuyer(buyerId: string): Promise<Review[]>;
  findByProduct(productId: string): Promise<Review[]>;
  findByOrderItemAndBuyer(orderItemId: string, buyerId: string): Promise<Review | null>;
}
```

`wishlist.repository.interface.ts`:
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface Wishlist {
  id: string; buyerId: string; variantId: string; createdAt: string;
  deletedAt?: string | null;
}
export interface IWishlistRepository extends IBaseRepository<Wishlist> {
  findByBuyer(buyerId: string): Promise<Wishlist[]>;
  findByBuyerAndVariant(buyerId: string, variantId: string): Promise<Wishlist | null>;
}
```

`store-follow.repository.interface.ts`:
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface StoreFollow {
  id: string; buyerId: string; sellerId: string; createdAt: string;
  deletedAt?: string | null;
}
export interface IStoreFollowRepository extends IBaseRepository<StoreFollow> {
  findByBuyer(buyerId: string): Promise<StoreFollow[]>;
  findByBuyerAndSeller(buyerId: string, sellerId: string): Promise<StoreFollow | null>;
}
```

`dispute.repository.interface.ts`:
```ts
import type { IBaseRepository } from './base.repository.interface';
export interface Dispute {
  id: string; orderId: string; orderItemId: string | null; buyerId: string;
  sellerId: string; status: string;
  messages: Array<{ author: string; body: string; at: string }>;
  resolution: string | null; createdAt: string;
}
export interface IDisputeRepository extends IBaseRepository<Dispute> {
  findByBuyer(buyerId: string): Promise<Dispute[]>;
  findByOrderAndBuyer(orderId: string, buyerId: string): Promise<Dispute[]>;
}
```

**Create 4 mock repos** in `apps/api/src/datasource/mock/`, each mirroring
`mock-return.repository.ts` (extend `MockBaseRepository`, `super(store,
'<table>', ID_PREFIX.<x>)`, filter `!r['deletedAt']`):
- `mock-review.repository.ts` → `super(store,'reviews',ID_PREFIX.review)`;
  `findByBuyer` (buyerId match), `findByProduct` (productId match),
  `findByOrderItemAndBuyer` (both match → `[0] ?? null`).
- `mock-wishlist.repository.ts` → `super(store,'wishlists',ID_PREFIX.wishlist)`;
  `findByBuyer`, `findByBuyerAndVariant` (→ `[0] ?? null`).
- `mock-store-follow.repository.ts` →
  `super(store,'store_follows',ID_PREFIX.follow)`; `findByBuyer`,
  `findByBuyerAndSeller` (→ `[0] ?? null`).
- `mock-dispute.repository.ts` → `super(store,'disputes',ID_PREFIX.dispute)`;
  `findByBuyer`, `findByOrderAndBuyer` (both match).

**Wire 4 providers** in `apps/api/src/datasource/data-source.module.ts` —
mirror the existing block shape exactly (import 4 mock classes; add 4
`{ provide: REPO.X, inject:[ConfigService,MockStore], useFactory: (cfg, store)
=> isMock ? new MockXRepository(store) : new SqlStubRepository('<table>') }`
blocks; add the 4 tokens to the `exports` array). Tables:
`reviews`, `wishlists`, `store_follows`, `disputes`.

**Add `BUYER_CANCEL` to the state machine** (`apps/api/src/engine/state-machine.ts`
TRANSITIONS): add `BUYER_CANCEL: 'CANCELLED'` to each of these four state maps:
`PENDING_PAYMENT`, `PAID`, `AUTO_PROCESSING`, `AWAITING_SELLER_CONFIRMATION`.
(Leave all other states without `BUYER_CANCEL` so the §0.4 guard is enforced by
the engine for out-of-window items via `STATE.ILLEGAL_TRANSITION` — but the
service pre-check at E1 step 3 throws the friendlier `ORDER.NOT_CANCELLABLE`
first.)

**Add error codes** (§5) to `error-codes.ts` + FR/EN labels to both
`locales/{fr,en}/errors.json` (§5 table).

**Add `cx.dto.ts`** (§4) + `export * from './dto/cx.dto'` in `index.ts` + the
`cx` block in `api-paths.ts`.

**Gates:** `npm run build --workspace packages/contracts` →
`node scripts/i18n-check.mjs` (green) → `npm test --workspace apps/api`
(166 baseline green — no behavioural change yet; `BUYER_CANCEL` added but unused).

**Commit:** `feat(api): P4b U1 — CX repos/tokens/interfaces, BUYER_CANCEL transition, cx.dto + error codes`

### U2 — Orders cancel + reorder
`tier: senior`  ·  `bundle: [U2, U3]`

- Edit `apps/api/src/domains/orders/orders.service.ts`: add `cancel()` (E1) and
  `reorder()` (E2) per §3. Inject `CartService` is already present? **Check** —
  `OrdersService` already injects `CartService` (confirmed: constructor line ~38).
  Reorder reuses it. Add `@Inject(REPO.VARIANT)` is already present (line 31).
- Edit `apps/api/src/domains/orders/orders.controller.ts`: add `@Post('orders/:id/cancel')`
  and `@Post('orders/:id/reorder')` AFTER the existing GET routes (source order).
  Use `@HttpCode(200)` on both, `@ZParam`, `@ZBody(zOrderCancelReq)` / `@ZBody(zCxEmptyReq)`,
  `@RequestLocale()`.
- **Commit:** `feat(api): P4b U2 — order cancel (BUYER_CANCEL) + reorder endpoints`

### U3 — Reviews domain (Δ7 auto-publish)
`tier: senior`  ·  bundled with U2

- Create `apps/api/src/domains/reviews/review.service.ts` (E3/E4/E5 per §3);
  inject `REPO.REVIEW`, `REPO.ORDER_ITEM`, `REPO.ORDER`, `REPO.VARIANT`. Add
  private `toDto(r): ReviewDto`. Use pagination util (`apps/api/src/utils/pagination.ts`
  — confirm helper name; mirror catalogue list usage).
- Create `apps/api/src/domains/reviews/review.controller.ts`: routes E3 (POST
  `reviews`, `@Roles('buyer')`, 201), E4 (GET `reviews`, `@Roles('buyer')`), E5
  (GET `products/:id/reviews`, `@Public()`). Static-before-param order per §2.
- Create `apps/api/src/domains/reviews/review.module.ts` (providers
  `[ReviewService]`, controllers `[ReviewController]`).
- Register `ReviewModule` in `apps/api/src/app.module.ts` imports.
- **Commit:** `feat(api): P4b U3 — reviews domain with Δ7 auto-publish + public product reviews`

### U4 — Wishlist + Store-follow domains
`tier: senior`  ·  `bundle: [U4, U5]`

- Create `apps/api/src/domains/wishlist/` (`wishlist.service.ts` E6/E7/E8 per §3,
  inject `REPO.WISHLIST` + `REPO.VARIANT`; `toDto`; `wishlist.controller.ts`
  routes POST/GET/DELETE per §2 order; `wishlist.module.ts`).
- Create `apps/api/src/domains/store-follow/` (`store-follow.service.ts` E9/E10
  per §3, inject `REPO.STORE_FOLLOW` + `REPO.SELLER_PROFILE`; `toDto`;
  `store-follow.controller.ts` routes POST/DELETE `stores/:slug/follow`;
  `store-follow.module.ts`).
- Register both modules in `app.module.ts` imports.
- **Commit:** `feat(api): P4b U4 — wishlist + store-follow domains`

### U5 — Disputes domain + account deletion
`tier: senior`  ·  bundled with U4

- Create `apps/api/src/domains/disputes/` (`dispute.service.ts` E11/E12 per §3,
  inject `REPO.DISPUTE`, `REPO.ORDER`, `REPO.ORDER_ITEM`, `NotificationService`;
  `toDto`; `dispute.controller.ts` routes POST/GET/GET-:id per §2 order;
  `dispute.module.ts` importing `NotificationModule`).
- Register `DisputeModule` in `app.module.ts`.
- Edit `apps/api/src/domains/account/account.service.ts`: add `deleteAccount(userId)`
  per §3 E13 (mirror `deleteAddress`; inject is already `REPO.USER`? confirm — if
  AccountService injects `userRepo`, reuse; else add `@Inject(REPO.USER)`).
- Edit `apps/api/src/domains/account/account.controller.ts`: add
  `@Delete('me') @HttpCode(200) deleteMe(@CurrentUser() user)` →
  `accountService.deleteAccount(user.id)`. Place after existing `me` routes,
  before the `me/addresses/:id` param routes is fine (different suffix; no
  collision — `/me` static vs `/me/addresses/:id` param differ by segment count).
- **Commit:** `feat(api): P4b U5 — disputes domain (buyer raise + status) + DELETE /me account deletion`

### U6 — Fixtures + contract tests
`tier: senior`

**Fixtures** (use real ids from §0.1; orders/order_items are created at runtime by
the contract test chain, so seed only static-id-safe rows):
- `mock-data/reviews.json`: leave `[]` (the contract test creates a delivered
  order at runtime then posts a review — seeding a review needs a real delivered
  orderItemId which only exists at runtime). Do NOT seed.
- `mock-data/wishlists.json`: seed ONE row for demo (buyer `usr_buyer1` =
  `aline@example.cd`, the commerce/CX test login):
  `[{ "id":"wish_demo1", "buyerId":"usr_buyer1", "variantId":"var_001",
  "createdAt":"2026-06-01T08:00:00.000Z" }]`.
- `mock-data/store_follows.json`: seed ONE:
  `[{ "id":"fol_demo1", "buyerId":"usr_buyer1", "sellerId":"usr_seller1",
  "createdAt":"2026-06-01T08:00:00.000Z" }]`.
- `mock-data/disputes.json`: leave `[]` (needs runtime order).

**Contract test** `apps/api/test/contract/cx.contract.spec.ts` (mock-only,
`describe.skip` in live, mirror `fulfilment.contract.spec.ts` header + login
setup). Reuse the fulfilment chain to produce a DELIVERED order item, then:
- **T1 review happy path:** POST `/reviews` for the delivered item → 201,
  `status==='published'` (Δ7). POST again → 409 `REVIEW.ALREADY_EXISTS`.
- **T2 review not-verified:** POST `/reviews` for a non-delivered item → 422
  `REVIEW.NOT_VERIFIED_PURCHASE`.
- **T3 public product reviews:** GET `/products/:id/reviews` (no auth) → 200,
  shows the published review.
- **T4 wishlist:** POST `/wishlist {variantId:'var_001'}` → 200; GET `/wishlist`
  contains it; POST same again → 200 idempotent (no dup); DELETE
  `/wishlist/var_001` → `{removed:true}`; DELETE again → `{removed:false}`.
- **T5 store follow:** POST `/stores/boutique-kin/follow` → 200; DELETE → 200
  `{following:false}`; POST `/stores/nonexistent/follow` → 404 `STORE.NOT_FOUND`.
- **T6 dispute:** POST `/disputes {orderId, message}` → 201 `status==='open'`;
  POST again same order → 409 `DISPUTE.ALREADY_OPEN`; GET `/disputes` lists it;
  GET `/disputes/:id` reads it; GET a non-owned dispute id → 404.
- **T7 cancel:** create a fresh order (PENDING_PAYMENT, before payment), POST
  `/orders/:id/cancel` → 200 `status==='CANCELLED'`; cancel a DELIVERED order →
  409 `ORDER.NOT_CANCELLABLE`.
- **T8 reorder:** POST `/orders/:id/reorder` on a past order → 200 CartDto with
  the re-added items.
- **T9 account deletion:** register a throwaway buyer, login, DELETE `/me` →
  `{deleted:true}`; subsequent authed request with that token → 401/403
  (deleted user fails active check).
- **RBAC:** unauthenticated POST `/reviews` → 401; (public GET
  `/products/:id/reviews` → 200).

**Gates:** `npm run build --workspace packages/contracts` →
`npm test --workspace apps/api` (all green + new) → `node scripts/i18n-check.mjs`.

**Commit:** `test(api): P4b U6 — CX contract suite + wishlist/follow demo fixtures`

---

## 7. Work units summary

| Unit | Title | Tier | Depends | Bundle |
|------|-------|------|---------|--------|
| U1 | Tokens/interfaces/mock repos/wiring + BUYER_CANCEL + cx.dto + error codes | senior | — | — |
| U2 | Orders cancel + reorder | senior | U1 | [U2,U3] |
| U3 | Reviews domain (Δ7) | senior | U1 | [U2,U3] |
| U4 | Wishlist + store-follow | senior | U1 | [U4,U5] |
| U5 | Disputes + DELETE /me | senior | U1 | [U4,U5] |
| U6 | Fixtures + contract tests | senior | U2-U5 | — |

Build order: **U1 → [U2,U3] → [U4,U5] → U6**. All SEQUENTIAL, `max_parallel:1`.

---

## 8. Verification checklist (folded into final comprehensive QA pass)

1. Cancel: whole-order only; cancellable-set guard (409 `ORDER.NOT_CANCELLABLE`
   past window); headline → CANCELLED via engine.
2. Reorder: best-effort re-add to cart; returns CartDto; skips dead variants.
3. Reviews: Δ7 auto-publish on verified (DELIVERED) purchase only; duplicate 409;
   product-mismatch 422; public product list shows published only.
4. Wishlist: idempotent add/remove; buyer-scoped list.
5. Follow: slug→seller resolution; idempotent; STORE.NOT_FOUND 404.
6. Disputes: buyer raise; seller notified; one-open-per-order guard; ownership on
   read.
7. Account deletion: soft-delete; deleted user blocked on next request.
8. RBAC: all CX routes buyer-only except public `/products/:id/reviews`.
9. i18n: i18n-check green (6 new codes FR+EN).
10. No regression: full P1/P2/P3/P4 suite green; BUYER_CANCEL does not affect any
    existing transition.
11. P5 swap-readiness: every P5 `// BACKEND-PENDING` marker now has a real
    endpoint at the exact method+path (cross-check P5 §1.2 table).

---

## 9. Notes carried forward
- **P5** swaps each `LocalStub` repository method to call the real endpoint:
  cancel→E1, reorder→E2, review→E3, wishlist→E6/E7/E8, follow→E9/E10, deletion→E13.
  (Disputes UI is new in P5/§9 — wire to E11/E12.) The `GET /notifications` P5
  stub is NOT in P4b scope (notifications read endpoint is a separate gap; flag
  for a follow-up if P5 QA needs it).
- **P6 Seller Portal / P9 Admin** own the OTHER side of disputes
  (`POST /seller/disputes/:id/respond`, `GET/POST /admin/disputes/:id/resolve`)
  and review takedown (`POST /admin/reviews/:id/takedown`, Δ7 hide). P4b leaves
  `Review.status='hidden'` + `Dispute.status` ∈ {responded,resolved} for them.
- **P10** adds Sql repos for `reviews`/`wishlists`/`store_follows`/`disputes` +
  the new finders; the unique constraints (`uq_review_item_buyer`, `uq_wish`,
  `uq_follow`) become real DB constraints (P4b enforces them in service logic).

---

## Task assignment — batch 1  (ISSUED 2026-06-08)

**Build NOW: U1 only** — foundation: 4 REPO tokens, 4 repo interfaces, 4 mock
repos, 4 data-source providers+exports, the `BUYER_CANCEL` transition (4 states),
`cx.dto.ts` + index + api-paths, 6 error codes + FR/EN labels. See §6 U1 for the
byte-exact spec.

**Why first:** U1 is the only INDEPENDENT unit; U2–U6 all depend on its tokens,
repos, DTOs, error codes, and the `BUYER_CANCEL` transition. It introduces zero
behavioural change (the new transition is unused until U2), so the full 166-test
suite must stay green after it.

**Gates U1 must pass before returning:** `npm run build --workspace
packages/contracts`, then `node scripts/i18n-check.mjs` (green — FR+EN cover all
6 new codes), then `npm test --workspace apps/api` (166 baseline green).

**Then (after U1 verified):** batch 2 = **[U2,U3] bundle** → batch 3 =
**[U4,U5] bundle** → batch 4 = **U6**. All sequential, `max_parallel:1`.

**Dev instruction:** build exactly U1, commit with the §6 U1 message, write
`builds/somba-p4b-cx-endpoints-U1.md`, return to the architect. U1 is fully
specified — every interface, mock-repo finder, provider block, transition edit,
DTO, error code and locale string is byte-exact in §6 U1 / §4 / §5. The cart
add-method (`addItem`) and pagination helper (`parsePaging`) used later in
U2/U3/U6 are already confirmed in §0.1. If anything still contradicts the code,
STUCK immediately — do not improvise.
