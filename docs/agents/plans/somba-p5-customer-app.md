---
slug: somba-p5-customer-app
project: somba
mode: SCRATCH
phase: 5
title: Customer App (Flutter) — all §9 buyer flows against the mock API, bilingual FR/EN, USD+CDF
owner: architect
status: PLANNING            # plan-ahead mode — NO ONE BUILDS YET
qa_cadence: per_module
max_parallel: 1             # single platform (mobile), single subtree mobile/customer_app — serialize; see §Work units
finalize_gate: "finalize after P3 QA_PASS (order-tracking headline contract incl. new PARTIALLY_REFUNDED enum may shift in P3 fix round 2)"
depends_on: [somba-p2-commerce-core, somba-p3-fulfilment]
updated: 2026-06-08
platform: flutter
canonical_branch: feat/somba-build
---

# Phase 5 — Customer App (Flutter)

> **Plan-ahead status.** This plan is drafted now (P3 not yet QA-passed) so the
> mobile track can start the instant P3 closes. **Do not assign any build batch
> until `finalize_gate` is cleared.** The only surface that can shift in P3 fix
> round 2 is the order **tracking/headline** contract (the new
> `PARTIALLY_REFUNDED` enum + `OrderDto.partialDelivery`). Everything else
> (auth, account, catalogue, cart, checkout, payments, returns) is built on the
> already-merged, stable P2 contract and is safe to finalize. When the gate
> clears, the architect re-reads `apps/api/src/domains/orders/orders.service.ts`
> + `OrderDto` (`packages/contracts/src/dto/order.dto.ts`) and confirms §3.7
> (Order model) and §6 (Tracking screen) below match before issuing batch 1.

---

## 0. CRITICAL CONSTRAINT — no Flutter toolchain in this environment

Flutter/Dart SDK is **not** installed here. P5 code is written to spec and
**Waseem compiles/runs it on a Flutter machine**. The developer has **no
analyzer or compiler safety net**. Therefore:

- This plan specifies **every** file, class, provider, model field, import, and
  string literal. The developer types what is written; they invent nothing.
- All package versions below are **pinned exact** (no `^`). The developer copies
  the `pubspec.yaml` block verbatim.
- The developer **must not** run `flutter pub get`, `flutter analyze`, or
  `flutter test` (they will fail — no SDK). They commit code only. A
  `## Build-machine checklist` is included for Waseem at the end.
- Dart null-safety, `freezed`/`json_serializable` codegen, and import paths are
  spelled out so the code is correct without a compiler. **Generated files
  (`*.freezed.dart`, `*.g.dart`) are hand-written in this plan** because
  `build_runner` cannot run here — see §3.1 for the exact generation policy.

---

## 1. Architectural decisions (locked — from arch §2.3, §8, §9; do not deviate)

| Concern | Decision (arch-locked) | Notes |
|---|---|---|
| State management | **Riverpod** (`flutter_riverpod` + `riverpod_annotation` codegen OFF — manual providers) | arch §2.3/§8. `AsyncNotifier` per feature. NO Bloc, NO Provider, NO GetX. |
| HTTP | **dio** with interceptors (auth header, refresh, envelope unwrap, error mapping) | arch §2.3 |
| Routing | **go_router** | arch §2.3. Declarative route tree + redirect guard for auth. |
| i18n | **easy_localization** reading `assets/translations/{fr,en}.json` | arch §2.3/§3.3. Keys mirror web `/locales` (dot-path). |
| Models | **freezed + json_serializable**, mirroring `packages/contracts` DTOs | arch §2.3/§2.4. Hand-written generated parts (§3.1). |
| Secure storage | **flutter_secure_storage** for refresh token | access token kept in memory only (matches arch §8 "access token in memory"). |
| Image caching | **cached_network_image** | arch §1.cross-cutting "image optimisation/lazy-load". |
| Local prefs | **shared_preferences** for locale + first-launch flag | non-secret prefs. |
| Permissions | **permission_handler** + **geolocator** (location) , **image_picker** (camera/photos) | arch §7 mobile permissions. |
| Push | **firebase_messaging** is **OUT of P5** (real FCM is P11). P5 uses an **in-app notifications list** fed by a mock endpoint stub — see §6 Notifications + §10. | arch: integrations are mock until P11. No native Firebase config in P5. |
| Currency | USD primary + CDF secondary via `MoneyFormatter` using `config.fxRate` | arch §3.4, §9.8 CurrencyAmount. |
| Optimistic UI | wishlist toggle only (local); **never** for checkout/payment | arch §8. Wishlist is client-local in P5 (no backend) — see §1.2. |
| Design tokens | reuse existing `lib/core/theme/tokens.dart` (`SombaTokens`) verbatim | already merged; do NOT recreate. Extend `ThemeData` only as specified §4. |

### 1.1 Backend contract reality (READ THIS — it constrains scope)

I read the **merged** P2/P3 controllers. The Customer App may call **only**
these endpoints (they exist and return the shapes in §3):

| Group | Endpoints that EXIST (merged) |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/otp/verify`, `/auth/otp/resend`, `/auth/refresh`, `/auth/logout`, `/auth/password/forgot`, `/auth/password/reset` |
| Account | `GET/PUT /me`, `PUT /me/language`, `GET/POST/PUT/DELETE /me/addresses[/:id]` |
| Catalogue | `GET /products`, `/products/:id`, `/categories`, `/stores/:slug`, `/search`, `/home-feed` |
| Cart | `GET /cart`, `POST /cart`, `PUT /cart/:itemId`, `DELETE /cart/:itemId`, `POST /cart/promo`, `DELETE /cart/promo` |
| Checkout/Pay | `POST /checkout`, `POST /payments` |
| Orders | `GET /orders`, `GET /orders/:id` |
| Returns | `POST /returns`, `GET /returns/:id` |
| System | `GET /config`, `GET /health`, `GET /i18n/:locale/:namespace` |

### 1.2 **Endpoints the epic §9 lists but the backend does NOT yet implement**

This is a cross-product integration gap I am flagging at design time. These
buyer endpoints appear in arch §5.4 but are **absent** from merged P2/P3 code:
`/orders/:id/cancel`, `/orders/:id/reorder`, `/orders/:id/tracking`,
`/reviews`, `/wishlist`, `/stores/:slug/follow`, `/disputes`, and account
deletion (`DELETE /me`).

**Decision (locked): P5 builds the full UI for every §9 flow, wired to the
mock API where it exists, and to a thin client-side `LocalStub` where the
backend endpoint is absent — so the screens are demoable now and become live by
swapping one repository method when the endpoint lands.** Specifically:

| §9 flow | Backend status | P5 approach |
|---|---|---|
| Cancel order | no `/orders/:id/cancel` | Call `GET /orders/:id` to read status; if status ∈ cancellable set (`PENDING_PAYMENT`,`PAID`,`AUTO_PROCESSING`,`AWAITING_SELLER_CONFIRMATION`) show Cancel CTA that calls `OrdersRepository.cancel()` → **stub**: marks order cancelled in a local override map + shows success. Marked `// BACKEND-PENDING: POST /orders/:id/cancel`. |
| Tracking | no `/orders/:id/tracking`; **but** `GET /orders/:id` returns per-item `itemStatus` + headline `status` + `partialDelivery` | Tracking screen is built from `GET /orders/:id` (poll every 10s). No separate tracking endpoint needed for P5. |
| Reorder | no `/orders/:id/reorder` | `OrdersRepository.reorder()` → **stub**: re-adds each order item's variant to cart via existing `POST /cart`. This is functionally correct against the real cart API. Marked `// BACKEND-PENDING: POST /orders/:id/reorder (using POST /cart fallback)`. |
| Review | no `/reviews` | Review compose screen + submit → `ReviewsRepository.submit()` **stub** (returns success, stores locally). Marked `// BACKEND-PENDING: POST /reviews`. |
| Wishlist | no `/wishlist` | Client-local wishlist persisted in `shared_preferences` (set of variantIds). Full UI. Marked `// BACKEND-PENDING: /wishlist`. |
| Follow store | no `/stores/:slug/follow` | Client-local follow set in `shared_preferences`. Marked `// BACKEND-PENDING`. |
| Account deletion | no `DELETE /me` | Deletion screen + confirm → `AccountRepository.deleteAccount()` **stub**: clears local session + shows confirmation. Marked `// BACKEND-PENDING: DELETE /me`. |

**Every stub lives behind a repository method** so the swap to a real endpoint
is a one-method change. **Every stub call site carries the exact
`// BACKEND-PENDING: <METHOD PATH>` comment** so the gap is greppable. The
architect will file these as a backend follow-up scope after P5 QA.

### 1.3 Demo-data badge (mock mode)

`GET /config` returns `{ mode: 'mock'|'live', ... }`. When `mode === 'mock'`,
show a persistent **demo badge**: a copper pill "DONNÉES DE DÉMO" / "DEMO DATA"
(`enums`-adjacent key `common.demoBadge`) pinned top-right under the app bar on
the Home and Account tabs. Hidden when `mode === 'live'`. See §6 Home + §4 widget.

---

## 2. pubspec.yaml — exact replacement (copy verbatim)

Replace the entire contents of `mobile/customer_app/pubspec.yaml` with the
following. **Versions are pinned exact** (no caret) so the build machine
resolves deterministically. Keep the existing `assets/fonts` + `fonts:` block
exactly as it already is (reproduced below).

```yaml
name: customer_app
description: "Somba&Teka Customer App — Flutter (Phase 5)"
publish_to: "none"
version: 0.5.0+5

environment:
  sdk: ">=3.4.0 <4.0.0"
  flutter: ">=3.4.0"

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter

  # State
  flutter_riverpod: 2.5.1

  # Networking
  dio: 5.4.3+1

  # Routing
  go_router: 14.1.4

  # i18n
  easy_localization: 3.0.7

  # Models / serialization (annotations only; generated parts are committed)
  freezed_annotation: 2.4.1
  json_annotation: 4.9.0

  # Storage
  flutter_secure_storage: 9.2.2
  shared_preferences: 2.2.3

  # Media / images
  cached_network_image: 3.3.1
  image_picker: 1.1.2

  # Permissions / location
  permission_handler: 11.3.1
  geolocator: 12.0.0

  # Utils
  intl: 0.19.0
  collection: 1.18.0

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: 4.0.0
  # build_runner / freezed / json_serializable are NOT added: codegen cannot run
  # in the planning env, so generated parts are hand-authored (see plan §3.1).
  # On the build machine these may be added later to regenerate if desired.

flutter:
  uses-material-design: true

  assets:
    - assets/fonts/
    - assets/translations/

  fonts:
    - family: BricolageGrotesque
      fonts:
        - asset: assets/fonts/BricolageGrotesque-SemiBold.ttf
          weight: 600
        - asset: assets/fonts/BricolageGrotesque-Bold.ttf
          weight: 700
        - asset: assets/fonts/BricolageGrotesque-ExtraBold.ttf
          weight: 800

    - family: HankenGrotesk
      fonts:
        - asset: assets/fonts/HankenGrotesk-Regular.ttf
          weight: 400
        - asset: assets/fonts/HankenGrotesk-Medium.ttf
          weight: 500
        - asset: assets/fonts/HankenGrotesk-SemiBold.ttf
          weight: 600
        - asset: assets/fonts/HankenGrotesk-Bold.ttf
          weight: 700
```

> **easy_localization asset path:** `assets/translations/` holds the built
> `fr.json` + `en.json` (§9). The web `/locales/{fr,en}/*.json` are split per
> namespace; the Flutter build flattens them into ONE file per locale with the
> namespace as the top-level key (e.g. `{"common": {...}, "auth": {...}}`).
> The plan §9 lists the full flattened files to write verbatim.

---

## 3. lib/ structure (every file)

```
mobile/customer_app/lib/
  main.dart                                  # U1
  app/
    app.dart                                 # MaterialApp.router root            U1
    router.dart                              # go_router tree + auth redirect     U1
    routes.dart                              # route path + name constants        U1
  core/
    theme/
      tokens.dart                            # EXISTS — do not recreate
      theme_extensions.dart                  # status-chip colour map + density   U1
    config/
      env.dart                               # API base url + build flavor        U1
    api/
      dio_client.dart                        # dio + interceptors                 U2
      auth_interceptor.dart                  # bearer + 401 refresh               U2
      api_exception.dart                     # typed error (code, fields)         U2
      api_result.dart                        # envelope unwrap helpers            U2
      endpoints.dart                         # path constants (mirror api-paths)  U2
    i18n/
      locale_keys.dart                       # const dot-path keys (typo-safe)    U1
      app_localizations.dart                 # easy_localization bootstrap helper U1
    money/
      money_formatter.dart                   # USD + CDF dual-currency            U2
    storage/
      secure_store.dart                      # refresh-token wrapper              U2
      prefs_store.dart                       # locale, first-launch, wishlist set U2
    util/
      result.dart                            # Result<T> sealed (ok/err)          U2
      validators.dart                        # form validators (FR/EN keyed)      U2
  shared/
    models/                                  # freezed models mirroring contracts U3
      public_user.dart (+ .freezed.dart + .g.dart)
      auth_tokens.dart (+ parts)
      register_res.dart (+ parts)
      address.dart (+ parts)
      config_res.dart (+ parts)
      product_list_item.dart (+ parts)
      product_detail.dart (+ parts)
      variant.dart (+ parts)
      category.dart (+ parts)
      storefront.dart (+ parts)
      home_feed.dart (+ parts)
      cart.dart (+ parts)               # CartDto + CartItemDto
      order.dart (+ parts)              # OrderDto + OrderItemDto
      payment.dart (+ parts)
      return_dto.dart (+ parts)
      pagination_meta.dart (+ parts)
      app_notification.dart (+ parts)   # in-app notification (mock)
    providers/
      app_providers.dart                # dioProvider, configProvider, etc.       U3
      session_provider.dart             # SessionNotifier (auth state)            U4
    widgets/                            # design-system widgets                    U5
      somba_button.dart
      somba_text_field.dart
      status_chip.dart
      currency_amount.dart
      price_tag.dart
      empty_state.dart
      error_state.dart
      loading_view.dart
      demo_badge.dart
      language_switcher.dart
      quantity_stepper.dart
      product_card.dart
      section_header.dart
      app_snackbar.dart                 # success/error toast helper
  features/
    auth/         (U6)   login, register, otp, forgot, reset screens + controllers
    home/         (U7)   home feed, demo badge, category strip, featured
    catalogue/    (U8)   product list, product detail, store page
    search/       (U9)   search + filters + no-results
    cart/         (U10)  cart screen, promo
    checkout/     (U11)  address select, payment method, review, place order
    payment/      (U12)  payment processing + retry result
    orders/       (U13)  order list, order detail/tracking, cancel, reorder
    returns/      (U14)  return request, return status
    reviews/      (U15)  review compose (post-delivery)
    wishlist/     (U16)  wishlist screen (client-local)
    account/      (U17)  profile, language switch, addresses, delete account
    notifications/(U18)  in-app notifications list
    shell/        (U7)   bottom-nav scaffold (Home/Search/Cart/Orders/Account)
  test/                                  (U19) widget tests
```

Per-feature internal layout (every feature folder):
```
features/<f>/
  data/<f>_repository.dart            # calls dio_client; returns models
  presentation/
    <f>_controller.dart               # AsyncNotifier / Notifier (Riverpod)
    <screen>_screen.dart              # one file per screen
    widgets/<local widget>.dart       # feature-local composites
```

### 3.1 Generated-file policy (freezed / json_serializable WITHOUT build_runner)

Because `build_runner` cannot run here, **each freezed model is written as
THREE hand-authored files**: the annotated source (`x.dart`), the freezed part
(`x.freezed.dart`), and the json part (`x.g.dart`). To keep this mechanical and
error-free for the developer, **the plan provides a copy-paste TEMPLATE** (§3.2)
and the developer fills the field lists from the model tables in §3.3–§3.9. The
hand-written generated parts follow the exact freezed 2.4.x / json_serializable
4.9.x output shape given in the template.

> **Simplification to remove all codegen risk:** Models are authored as **plain
> immutable Dart classes with `const` constructors, `final` fields,
> `fromJson`/`toJson`, `copyWith`, and `==`/`hashCode`** — NOT freezed macros —
> EXCEPT we still import `freezed_annotation`/`json_annotation` for future
> regeneration. This means **no `.freezed.dart`/`.g.dart` parts are needed at
> all**; each model is a single self-contained file. This is the **locked
> approach** (it is the only one that is guaranteed correct without a compiler).
> Ignore the three-file note above; **use the single-file plain-class template
> in §3.2.** The `(+ parts)` in the tree is therefore vestigial — create ONLY
> the single `.dart` file per model.

### 3.2 Model template (LOCKED — every model in §3.3–§3.9 uses this shape)

```dart
// shared/models/<name>.dart
import 'package:flutter/foundation.dart';

@immutable
class <Name> {
  final <type> <field>;            // one line per field from the table
  // ... all fields ...

  const <Name>({
    required this.<field>,         // required for non-nullable, default for nullable
    this.<nullableField>,
  });

  factory <Name>.fromJson(Map<String, dynamic> json) => <Name>(
        <field>: json['<jsonKey>'] as <type>,
        // numbers from JSON: use (json['x'] as num).toDouble() for double,
        //                    (json['x'] as num).toInt() for int.
        // nested object: <Nested>.fromJson(json['x'] as Map<String, dynamic>),
        // list: (json['x'] as List<dynamic>).map((e) =>
        //          <Elem>.fromJson(e as Map<String, dynamic>)).toList(),
        // map<string,string>: (json['x'] as Map<String, dynamic>)
        //          .map((k, v) => MapEntry(k, v as String)),
      );

  Map<String, dynamic> toJson() => {
        '<jsonKey>': <field>,
        // nested: '<k>': <field>.toJson(),
        // list: '<k>': <field>.map((e) => e.toJson()).toList(),
      };

  <Name> copyWith({ <type>? <field>, ... }) => <Name>(
        <field>: <field> ?? this.<field>,
        ...
      );

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is <Name> &&
          runtimeType == other.runtimeType &&
          <field> == other.<field> && ...;

  @override
  int get hashCode => Object.hash(<field>, ...);  // use Object.hashAll for lists
}
```

> **JSON number rule (critical, no compiler to catch it):** the mock API returns
> money/prices as JSON numbers that may deserialize as `int` OR `double`. ALWAYS
> parse numeric model fields with `(json['x'] as num).toDouble()` (for `double`)
> or `(json['x'] as num).toInt()` (for `int`). Never `as double` / `as int`
> directly. This is non-negotiable for every price/amount field.

### 3.3 Auth + account + system models (mirror contracts exactly)

**`PublicUser`** (mirror `user.dto.ts`): `id String`, `role String`,
`name String`, `email String?`, `phone String?`, `status String`,
`language String`, `emailVerified bool`, `phoneVerified bool`,
`mustSetPassword bool`, `createdAt String`. JSON keys camelCase identical.

**`AuthTokens`** (mirror `auth.dto.ts`): `accessToken String`,
`refreshToken String`, `expiresIn int`.

**`RegisterRes`**: `userId String`, `status String`, `otpRequired bool`,
`devOtp String?`. (`devOtp` is mock-only; surfaced to user in §6 OTP screen as a
dev hint chip — see §6.)

**`ConfigRes`** (mirror `system.dto.ts`): `mode String`, `profile String`,
`version String`, `supportedLocales List<String>`, `currencyDisplay List<String>`,
`fxRate double` (parse via `.toDouble()`).

**`Address`** (mirror `address.dto.ts`): `id String`, `userId String`,
`label String?`, `recipient String`, `phone String`, `city String`,
`commune String`, `street String`, `landmark String?`, `geoLat double`,
`geoLong double`, `zoneId String?`, `isDefault bool`, `createdAt String`,
`deletedAt String?`. (`geoLat`/`geoLong` parse via `.toDouble()`.)

### 3.4 Catalogue models

**`ProductListItem`**: `id String`, `title String`, `basePrice double`,
`compareAtPrice double?`, `image String?`, `sellerId String`,
`sellerName String`, `categoryId String`, `rating double?`, `inStock bool`.

**`Variant`** (mirror `VariantDto`): `id String`, `optionValues Map<String,String>`,
`price double`, `stockQty int`, `sku String?`.

**`ProductDetail`**: `id String`, `title String`, `description String`,
`basePrice double`, `compareAtPrice double?`, `images List<String>`,
`seller SellerRef` (nested: `id String`, `name String`, `slug String?`),
`categoryId String`, `variants List<Variant>`, `tags List<String>`.
Define `SellerRef` as its own model file `shared/models/seller_ref.dart`.

**`Category`**: `id String`, `name String`, `slug String`, `parentId String?`,
`icon String?`.

**`Storefront`**: `slug String`, `businessName String`, `tagline String?`,
`description String?`, `logo String?`, `banner String?`,
`products List<ProductListItem>`.

**`HomeFeed`**: `banners List<HomeBanner>` (nested model `HomeBanner`:
`id String`, `image String`, `title String?`, `linkTarget String?`),
`categories List<Category>`, `featured List<ProductListItem>`.

### 3.5 Cart models

**`CartItem`** (mirror `CartItemDto`): `id String`, `variantId String`,
`productId String`, `title String`, `sellerId String`, `sellerName String`,
`optionValues Map<String,String>`, `qty int`, `unitPrice double`,
`lineTotal double`.

**`Cart`** (mirror `CartDto`): `id String`, `items List<CartItem>`,
`subtotal double`, `discount double`, `promoCode String?`, `total double`.

### 3.6 Payment + return models

**`Payment`** (mirror `PaymentDto`): `id String`, `orderId String`,
`provider String`, `amount double`, `currency String`, `status String`,
`order PaymentOrderRef?` (nested model `PaymentOrderRef`: `id String`,
`status String`).

**`ReturnDto`** (mirror `return.dto.ts`): `id String`, `orderId String`,
`orderItemId String`, `reason String`, `description String?`, `photo String?`,
`status String`, `disposition String?`, `adminReason String?`,
`windowExpiresAt String`, `createdAt String`.

### 3.7 Order models — GATED (re-confirm at finalize)

**`OrderItem`** (mirror `OrderItemDto`): `id String`, `sellerId String`,
`variantId String`, `productTitle String`, `qty int`, `unitPrice double`,
`itemStatus String`.

**`Order`** (mirror `OrderDto`): `id String`, `status String`,
`subtotal double`, `discount double`, `deliveryFee double`, `total double`,
`currency String`, `items List<OrderItem>`,
`addressSnapshot Map<String,dynamic>`, `createdAt String`,
`paymentProvider String?`, `paymentStatus String?`, `partialDelivery bool?`
(parse with `json['partialDelivery'] as bool?`).

> **FINALIZE-GATE CHECK:** confirm `OrderDto` still has exactly these fields and
> `partialDelivery` semantics, and that no new headline status was added beyond
> the 18 in `ORDER_STATUS`, before issuing batch covering U13. If P3 fix round 2
> adds fields, update this table + §6 Tracking + the `status_chip` map use.

### 3.8 List/pagination

**`PaginationMeta`** (mirror `envelope.ts`): `page int`, `limit int`,
`total int`, `totalPages int`.

Generic list result is **not** a model; `dio_client` returns
`(List<dynamic> data, PaginationMeta? meta)` and the repository maps.

### 3.9 In-app notification (mock, no backend endpoint)

**`AppNotification`** (client-local, seeded): `id String`, `type String`,
`titleKey String` (an i18n key), `bodyKey String`, `createdAt String`,
`read bool`. P5 seeds a fixed demo list in `NotificationsRepository` (no
endpoint). Marked `// BACKEND-PENDING: GET /notifications`.

---

## 4. Theme extension + status-chip map (U1)

Create `core/theme/theme_extensions.dart`:

1. **`StatusChipColors` ThemeExtension** is **not** required; instead provide a
   pure function `statusChipColors(String code) -> ({Color fg, Color bg})`
   using `SombaTokens`, mapping EXACTLY per arch §9.6:

| code(s) | fg | bg |
|---|---|---|
| `PENDING_PAYMENT`, `AWAITING_SELLER_CONFIRMATION`, `ON_HOLD` | `colorWarning` | `colorWarningSoft` |
| `PAID`, `AUTO_PROCESSING`, `READY_FOR_PICKUP`, `RIDER_ASSIGNED`, `PICKED_UP`, `AT_WAREHOUSE`, `SORTED`, `RETURN_REQUESTED`, `RETURNED` | `colorInfo` | `colorInfoSoft` |
| `OUT_FOR_DELIVERY` | `colorAccent` | `colorAccentSoft` |
| `DELIVERED` | `colorSuccess` | `colorSuccessSoft` |
| `FAILED_DELIVERY`, `CANCELLED`, `REFUNDED`, `PARTIALLY_REFUNDED` | `colorDanger` | `colorDangerSoft` |
| any other (default) | `colorNeutral` | `colorNeutralSoft` |

2. The existing `SombaTokens.light()` `ThemeData` is reused **as-is**. Add ONE
   line to `main.dart`/`app.dart`: wrap with `EasyLocalization` (see §5). Do not
   change `tokens.dart`.

3. Spacing/radius come from `SombaTokens.space*` / `radius*` — **never** raw
   numbers in feature code. Buttons use `SombaButton` (§5) which sets
   `minimumSize: Size(0, 48)`.

---

## 5. Shared widgets (U5) — exact specs

Each widget is in `shared/widgets/`. All copy comes from `LocaleKeys`
(§9 keys). No raw hex; only `SombaTokens.*`.

- **`SombaButton`** — variants `primary` (bg `colorAccent`, fg `colorOnAccent`),
  `secondary` (transparent bg, `colorPrimary` 1.5px border + text),
  `ghost` (transparent, `colorAccent` text), `danger` (bg `colorDanger`, fg
  white). Props: `label String`, `onPressed VoidCallback?`, `variant`,
  `loading bool` (shows 18px `CircularProgressIndicator` `colorOnAccent`,
  disables press), `expand bool` (full width), `icon IconData?`. Height 48,
  radius `radiusMd`, padding horizontal `space4`, text style `fontBody` w500
  `15sp`. Disabled (`onPressed==null` or `loading`) → opacity 0.5.

- **`SombaTextField`** — props `controller`, `labelKey String`, `hintKey String?`,
  `obscure bool=false`, `keyboardType`, `errorKey String?`,
  `prefixIcon IconData?`, `onChanged`. Uses theme `inputDecorationTheme`. Label
  above field in `fontBody` w500 `13sp` `colorInk2`, gap `space1`. Error text
  `colorDanger` `12sp` below, gap `space1`.

- **`StatusChip`** — props `code String`. Renders pill (`radiusPill`),
  bg/fg from `statusChipColors(code)`, label
  `tr('enums.orderStatus.$code')`, padding h`space3` v`space1`, `fontBody` w500
  `12sp`.

- **`CurrencyAmount`** — props `usd double`, `size` enum
  `{small, base, large}`, `emphasis bool=false`. Renders USD primary
  (`MoneyFormatter.usd(usd)`, tabular figures, `fontBody` w700 if emphasis else
  w600, colour `colorAccent` if emphasis else `colorInk`) and CDF secondary on
  the line below (`MoneyFormatter.cdf(usd, fxRate)`, `fontBody` w400 `12sp`
  `colorMuted`). `fxRate` read from `configProvider`. Sizes: small 13/11, base
  15/12, large 22/13.

- **`PriceTag`** — wraps `CurrencyAmount(emphasis:true)` in a
  `colorAccentSoft` rounded (`radiusSm`) box, padding h`space2` v`space1`.

- **`EmptyState`** — props `icon IconData`, `titleKey String`,
  `messageKey String?`, `actionLabelKey String?`, `onAction`. Centered, icon
  64px `colorMuted`, title `fontDisplay` w600 `18sp`, message `colorInk2`
  `14sp`, optional `SombaButton.primary`. Gaps `space4`.

- **`ErrorState`** — props `messageKey String` (default
  `LocaleKeys.common_state_error`), `onRetry`. Icon `Icons.error_outline`
  `colorDanger`, retry `SombaButton.secondary` label
  `LocaleKeys.common_actions_retry`.

- **`LoadingView`** — centered `CircularProgressIndicator` `colorAccent`.

- **`DemoBadge`** — copper pill, bg `colorAccent`, fg white, text
  `tr(LocaleKeys.common_demoBadge)`, `fontBody` w700 `11sp` uppercase,
  padding h`space2` v`space1`, `radiusPill`. Renders ONLY when
  `configProvider.mode == 'mock'`.

- **`LanguageSwitcher`** — segmented FR / EN control. On tap: calls
  `context.setLocale(Locale(code))`, persists to `PrefsStore`, AND fires
  `AccountRepository.setLanguage(code)` if session authenticated (`PUT
  /me/language`). Active segment bg `colorPrimary` fg white; inactive
  `colorPrimarySoft` fg `colorPrimary`. Labels from
  `LocaleKeys.common_lang_fr` / `_en`.

- **`QuantityStepper`** — props `qty int`, `min int=1`, `max int=99`,
  `onChanged`. `-`/`+` icon buttons (44×44 tap), value centered tabular.
  Disables `-` at min, `+` at max.

- **`ProductCard`** — props `item ProductListItem`, `onTap`, `wishlisted bool`,
  `onWishlistToggle`. Card `radiusLg` `shadow-sm`. `CachedNetworkImage`
  (placeholder `colorPrimarySoft` box, error `Icons.image_not_supported`
  `colorMuted`), aspect 1:1. Title 2-line ellipsis `fontBody` w500 `14sp`.
  `PriceTag` with `compareAtPrice` struck-through `colorMuted` `12sp` when
  present. Heart icon top-right (filled `colorAccent` if wishlisted else
  outline white-on-scrim). Out-of-stock (`!inStock`) → grey overlay + chip
  `tr(LocaleKeys.catalog_outOfStock)`.

- **`SectionHeader`** — props `titleKey String`, `actionLabelKey String?`,
  `onAction`. Title `fontDisplay` w700 `18sp`, optional trailing text button
  `colorAccent`.

- **`AppSnackbar`** — static helpers `success(context, msgKey)` (bg
  `colorSuccess`) and `error(context, msgKey)` (bg `colorDanger`), white text,
  `radiusMd`, floating, 3s.

---

## 6. Screens — file-by-file (every §9 flow)

For each screen: route, controller, data source, states, copy keys, edge cases.
Bottom nav (U7 `shell`) has 5 tabs: **Home, Search, Cart, Orders, Account**.
Wishlist + Notifications are reached from Account/Home app-bar icons. Guest
mode: Home/Search/Catalogue are public; Cart/Orders/Account/Checkout require
auth → `redirect` to Login with `from` query.

### 6.1 Auth (U6)

Routes: `/login`, `/register`, `/otp`, `/forgot`, `/reset`.

- **LoginScreen** (`/login`): fields identifier (email or phone) + password
  (`SombaTextField` obscure). `SombaButton.primary` "Se connecter"/"Sign in"
  → `AuthController.login(identifier, password)` → `POST /auth/login` →
  store tokens, set session, go to `from` or `/home`. Errors map by code:
  `AUTH.INVALID_CREDENTIALS` → `errors.AUTH.INVALID_CREDENTIALS`,
  `AUTH.ACCOUNT_SUSPENDED`/`_BANNED`/`_PENDING_VERIFICATION` → respective keys.
  Links: "Mot de passe oublié ?" → `/forgot`; "Créer un compte" → `/register`.
  `LanguageSwitcher` in app bar.
- **RegisterScreen** (`/register`): role is fixed `buyer` (hidden). Fields:
  name, email (optional), phone (optional, `+243` mask helper text), password,
  confirm-password (client-side equality check → `errors.VALIDATION.FAILED`
  inline). Validators (§ validators.dart): name min 2; at least one of
  email/phone (if both empty → inline error on email field
  `auth.register.contactRequired`); phone regex `^\+243\d{9}$`; password min 8.
  Submit → `POST /auth/register` → if `otpRequired` go `/otp?identifier=...&purpose=verify_phone|verify_email&devOtp=...`
  else go `/login`. `AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN` map to inline errors.
- **OtpScreen** (`/otp`): 6-digit input (6 boxed cells, numeric). Resend button
  (`POST /auth/otp/resend`, 30s cooldown timer, disabled during cooldown).
  Verify → `POST /auth/otp/verify`; on `AuthTokens` response store session →
  `/home`; on `{verified:true}` (no tokens) → `/login` with success snackbar.
  **Dev hint:** if `devOtp` query present (mock), show a copper info chip
  "Code démo : {devOtp}" / "Demo code: {devOtp}" (key
  `auth.otp.devHint`). Errors: `AUTH.OTP_EXPIRED`, `AUTH.OTP_INVALID`,
  `AUTH.OTP_MAX_ATTEMPTS`, `AUTH.OTP_THROTTLED`.
- **ForgotScreen** (`/forgot`): identifier field → `POST /auth/password/forgot`
  → snackbar `auth.forgot.sent` → go `/reset?identifier=...`. Show `devOtp` chip
  if returned.
- **ResetScreen** (`/reset`): code (6 digit) + newPassword + confirm →
  `POST /auth/password/reset` → snackbar `auth.reset.done` → `/login`.
  `AUTH.RESET_TOKEN_INVALID` inline on code.

`AuthController` is a Riverpod `AsyncNotifier<void>` exposing
`login/register/verifyOtp/resendOtp/forgot/reset`; UI watches its `AsyncValue`
for loading/error. Session state lives in `SessionNotifier` (U4).

### 6.2 Home (U7)

Route `/home`. `HomeController` `AsyncNotifier<HomeFeed>` → `GET /home-feed`.
Layout (scroll): app bar (Wordmark via text spans: "Somba" `colorPrimary`,
"&" `colorAccent`, "Teka" `colorInk`, `fontDisplay` w800; trailing
notifications bell → `/notifications`, wishlist heart → `/wishlist`),
**DemoBadge** under app bar, banner carousel (`PageView`, `CachedNetworkImage`,
`radiusLg`, auto-advance `motionSlow`), category strip (horizontal chips →
`/search?categoryId=`), `SectionHeader` "En vedette"/"Featured" + 2-col
`ProductCard` grid → product detail. Loading → `LoadingView`; error →
`ErrorState(onRetry)`; empty featured → `EmptyState`.

### 6.3 Catalogue (U8)

- **ProductListScreen** (`/products?categoryId=&sellerId=`):
  `ProductListController` `AsyncNotifier` paginating `GET /products` (page/limit
  20). Infinite scroll (load next page near bottom). 2-col grid. Empty →
  `EmptyState catalog.empty`.
- **ProductDetailScreen** (`/products/:id`): `GET /products/:id`. Image
  `PageView`; title `fontDisplay` w700; `PriceTag`; variant selector
  (chips per `optionValues`; selecting sets active `Variant`); `QuantityStepper`;
  stock line ("En stock"/"Rupture de stock" from `variant.stockQty`); seller
  row → store page; tags chips; description. Sticky bottom bar:
  `SombaButton.primary` "Ajouter au panier"/"Add to cart" →
  `CartController.add(variantId, qty)` (`POST /cart`) → success snackbar
  `cart.added`; disabled if no variant selected or stock 0. Wishlist heart in
  app bar toggles local wishlist. `CHECKOUT.OUT_OF_STOCK` not applicable here.
- **StoreScreen** (`/stores/:slug`): `GET /stores/:slug` → header (banner, logo,
  businessName, tagline), follow button (client-local, `// BACKEND-PENDING`),
  product grid.

### 6.4 Search (U9)

Route `/search?q=&categoryId=`. `SearchController` `AsyncNotifier` →
`GET /search?q=&page=&limit=`. Debounce 350ms on text input. Filter sheet
(`showModalBottomSheet`, `radiusXl`): category picker (from
`categoriesProvider` → `GET /categories`), price min/max (client-side filter on
returned page), in-stock-only toggle, sort (relevance default; price asc/desc
applied client-side). **No-results state**: `EmptyState` icon
`Icons.search_off`, title `search.noResults.title`, message
`search.noResults.message` (interpolates `{q}`), action "Effacer les
filtres"/"Clear filters". Recent searches stored in `PrefsStore` (max 8),
shown when query empty.

### 6.5 Cart (U10)

Route `/cart` (tab). `CartController` `AsyncNotifier<Cart>` → `GET /cart`.
List of cart items grouped by `sellerName` (multi-seller). Each row:
thumbnail, title, optionValues, `CurrencyAmount(unitPrice)`,
`QuantityStepper` (→ `PUT /cart/:itemId`), delete (→ `DELETE /cart/:itemId`,
confirm dialog). Promo input + apply (`POST /cart/promo`) / clear
(`DELETE /cart/promo`); promo errors map: `CART.PROMO_INVALID`,
`CART.PROMO_MIN_NOT_MET`, `CART.PROMO_EXPIRED`, `CART.PROMO_USAGE_EXCEEDED`,
`CART.PROMO_SCOPE_MISMATCH` → inline under field. Summary: subtotal,
discount (if any), total (`CurrencyAmount large emphasis`). Sticky
`SombaButton.primary` "Passer à la caisse"/"Checkout" → `/checkout` (requires
auth; guest → login redirect). Empty cart → `EmptyState cart.empty` + "Continuer
les achats" → `/home`. **Never optimistic** — await server cart after each
mutation.

### 6.6 Checkout (U11)

Route `/checkout`. `CheckoutController` `AsyncNotifier`. Steps in one scroll:
1. **Address** — `GET /me/addresses`; radio list; default preselected; "Ajouter
   une adresse"/"Add address" → address form (§6.11) returns selection. If no
   addresses → inline prompt to add.
2. **Payment method** — radio: Carte (stripe), Airtel Money (airtel), Paiement à
   la livraison (cod). **COD gating:** read `configProvider`; the cap is not in
   `/config`, so COD option is always shown and the **server enforces**
   `CHECKOUT.COD_CAP_EXCEEDED`/`CHECKOUT.COD_DISABLED` at checkout — map those
   to an inline error on the COD radio (`checkout.codCapExceeded`,
   `checkout.codDisabled`).
3. **Order note** — optional `SombaTextField` (max 500).
4. **Summary** — subtotal, discount, **delivery fee** (computed server-side;
   shown after a "preview" — see below), total.

**Flow:** Checkout fee/total are computed by `POST /checkout` (it creates the
order incl. `deliveryFee`). So the screen calls `POST /checkout` ONLY when the
user taps "Confirmer la commande"/"Place order" (no separate preview endpoint
exists). On success it receives `OrderDto` with `deliveryFee` + `total`, then
immediately proceeds to payment (§6.7) passing `order.id` + selected provider.
Checkout errors: `CHECKOUT.EMPTY_CART`, `CHECKOUT.OUT_OF_STOCK` (show which item
if `fields` present), `CHECKOUT.PRICE_CHANGED` (banner "Les prix ont changé,
vérifiez votre panier" → return to cart), `CHECKOUT.ZONE_UNAVAILABLE`,
`CHECKOUT.COD_CAP_EXCEEDED`, `CHECKOUT.COD_DISABLED`. **Not optimistic.**

### 6.7 Payment + retry (U12)

Route `/payment?orderId=&provider=`. `PaymentController` `AsyncNotifier`.
On enter, immediately `POST /payments { orderId, provider, idempotencyKey }`
where `idempotencyKey` is a freshly generated UUID-like string
(`'idem_' + millisecondsSinceEpoch + '_' + random`) **stored in controller
state and REUSED on retry** (idempotency safety). States:
- processing → `LoadingView` + "Traitement du paiement…"/"Processing payment…".
- success (`PaymentDto.status` ∈ {`captured`,`authorised`,`pending_cod`}) →
  success screen: green check (`emphasis` motion), order id, "Voir ma
  commande"/"View order" → `/orders/:id`, "Continuer mes achats" → `/home`.
  COD shows note `payment.codNote` ("Payez à la livraison").
- failure (`PAYMENT.DECLINED`, `PAYMENT.TIMEOUT`, or status `failed`) →
  `ErrorState` with "Réessayer le paiement"/"Retry payment" (`SombaButton`)
  that re-POSTs with the **same** idempotency key, and "Changer de méthode" →
  back to `/checkout`. **Never** auto-retry; await user.

### 6.8 Orders + Tracking + cancel + reorder (U13) — GATED

- **OrderListScreen** (`/orders`, tab): `GET /orders` paginated. Row: order id
  (short), `createdAt` (via `MoneyFormatter`/`intl` date), item count,
  `CurrencyAmount(total)`, `StatusChip(order.status)`. Tap → detail. Empty →
  `EmptyState orders.empty` + "Découvrir"/"Discover" → `/home`.
- **OrderDetailScreen** (`/orders/:id`): `GET /orders/:id`. **Polls every 10s**
  while `order.status` is non-terminal (terminal set =
  `{DELIVERED, CANCELLED, REFUNDED}`). Layout:
  - Header `StatusChip(order.status)` + if `partialDelivery == true` a small
    info line `orders.partialDelivery` ("Livraison partielle en cours").
  - **Tracking timeline**: vertical stepper of the canonical stage ordinals
    (PENDING_PAYMENT → … → DELIVERED) with the current headline highlighted in
    `colorAccent`; branch states (`CANCELLED`/`FAILED_DELIVERY`/`ON_HOLD`/
    `RETURN_REQUESTED`/`REFUNDED`/`PARTIALLY_REFUNDED`) render as a single
    `StatusChip` callout instead of the linear stepper. Stage labels from
    `enums.orderStatus.*`.
  - **Per-item (multi-seller) list**: each `OrderItem` grouped by `sellerId`,
    showing `productTitle`, qty, `CurrencyAmount(unitPrice)`,
    `StatusChip(item.itemStatus)` — this is how multi-seller split is visualised.
  - Address snapshot (from `addressSnapshot` map — read keys `recipient`,
    `street`, `commune`, `city`, `phone` defensively with `?['k'] as String?`).
  - Totals block (subtotal/discount/deliveryFee/total).
  - **Actions:** Cancel (`SombaButton.danger`, shown only if status ∈
    cancellable set §1.2) → confirm dialog → `OrdersRepository.cancel(id)`
    **stub** (§1.2) → refresh. Reorder (`SombaButton.secondary`, shown if
    terminal) → `OrdersRepository.reorder(order)` → re-adds items via
    `POST /cart` → snackbar + go `/cart`. Request return (shown if
    `DELIVERED` and within window — see §6.9). Leave review (shown if
    `DELIVERED`) → `/reviews/compose?...`.

> **FINALIZE-GATE:** re-read tracking contract; if P3 fix round 2 changes
> headline/`partialDelivery`, update timeline + chip logic here before build.

### 6.9 Returns (U14)

- **ReturnRequestScreen** (`/returns/new?orderItemId=`): reason dropdown
  (`defective`/`wrong_item`/`not_as_described`/`other` → labels
  `returns.reason.*`), description (optional, max 500), photo
  (`image_picker` → camera/gallery; requires camera/photos permission via
  `permission_handler` with rationale; stores local path; **note**: upload not
  wired — pass the path string as `photo` per DTO; `// BACKEND-PENDING: file
  upload`). Submit → `POST /returns` → on success go to status. Error
  `RETURN.WINDOW_EXPIRED` → banner `returns.windowExpired`.
- **ReturnStatusScreen** (`/returns/:id`): `GET /returns/:id` → `StatusChip`,
  reason, description, `windowExpiresAt`, `adminReason` if rejected.

### 6.10 Reviews (U15)

- **ReviewComposeScreen** (`/reviews/compose?orderItemId=&productId=`):
  star rating (1–5, required), title (optional), comment (optional, max ~1000),
  optional photo (`image_picker`). Submit → `ReviewsRepository.submit(...)`
  **stub** (`// BACKEND-PENDING: POST /reviews`) → success snackbar
  `reviews.submitted` → back. Validation: rating required → inline
  `reviews.ratingRequired`.

### 6.11 Account (U17)

Route `/account` (tab). `AccountController` `AsyncNotifier<PublicUser>` →
`GET /me`. Sections:
- Profile header (name, email/phone, role chip).
- **Edit profile** (`/account/edit`): name/email/phone form → `PUT /me`.
  Errors `AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN` inline.
- **Language** (`LanguageSwitcher` inline) → `PUT /me/language` + local.
- **Addresses** (`/account/addresses`): `GET /me/addresses`; list with
  default badge; add/edit (`/account/addresses/new`, `/account/addresses/:id`)
  form fields: label, recipient, phone (`+243` regex), city
  (Kinshasa/Lubumbashi dropdown), commune, street, landmark, isDefault switch,
  geoLat/geoLong. **Location:** "Utiliser ma position"/"Use my location" button
  → `geolocator` (request `ACCESS_FINE_LOCATION` via `permission_handler` with
  rationale dialog `account.address.locationRationale`) → fills geoLat/geoLong;
  on denial show snackbar `account.address.locationDenied` and let user enter
  manually. Save → `POST`/`PUT /me/addresses`. Delete → `DELETE` with confirm.
  Errors `ACCOUNT.MAX_ADDRESSES`, `ACCOUNT.ADDRESS_NOT_FOUND`.
- **Wishlist** entry → `/wishlist`.
- **Notifications** entry → `/notifications`.
- **Sign out** → `SessionNotifier.logout()` (`POST /auth/logout` with refresh
  token, clear secure store) → `/login`.
- **Delete account** (`/account/delete`): warning screen, type-to-confirm
  ("SUPPRIMER"/"DELETE"), `SombaButton.danger` →
  `AccountRepository.deleteAccount()` **stub** (`// BACKEND-PENDING: DELETE
  /me`) → clears session → `/login` + snackbar `account.delete.done`.

### 6.12 Wishlist (U16)

Route `/wishlist`. Reads variantId set from `PrefsStore`; for each, the
wishlist controller fetches product cards. Since there is no batch endpoint,
store `{variantId, productId}` pairs and render via `GET /products/:id`
(cached). Toggle removes from set. Empty → `EmptyState wishlist.empty`.
`// BACKEND-PENDING: /wishlist`.

### 6.13 Notifications (U18)

Route `/notifications`. `NotificationsController` reads the seeded local list
(§3.9). Row: title/body (from i18n keys), relative time, unread dot
(`colorAccent`). Tap marks read (local). Empty → `EmptyState
notifications.empty`. `// BACKEND-PENDING: GET /notifications`.

### 6.14 Session expiry (cross-cutting, U2 + U4)

`auth_interceptor.dart`: on `401` with code `AUTH.REFRESH_INVALID` OR a failed
refresh, the interceptor clears the session and `SessionNotifier` flips to
unauthenticated; the go_router `redirect` sends the user to `/login` and shows a
one-time snackbar `auth.sessionExpired`. On a `401` for an expired access token
(refresh still valid), the interceptor silently calls `POST /auth/refresh`,
stores the new pair, and retries the original request once. **Refresh
single-flight:** guard with a `Completer` so concurrent 401s share one refresh.

---

## 7. Networking layer (U2) — exact behavior

- **`env.dart`:** `const String apiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:3000');`
  (`10.0.2.2` = Android emulator host loopback; iOS sim uses `localhost`, set via
  `--dart-define` on real runs). Document both in `## Build-machine checklist`.
- **`dio_client.dart`:** `Dio` with `baseUrl`, `connectTimeout 15s`,
  `receiveTimeout 15s`, header `Accept-Language` set from current
  `EasyLocalization` locale on each request (interceptor), `Content-Type
  application/json`. Adds `auth_interceptor`. Exposes typed helpers:
  `Future<T> getOne<T>(path, fromJson, {query})`,
  `Future<(List<dynamic>, PaginationMeta?)> getList(path, {query})`,
  `Future<T> post<T>(path, body, fromJson, {headers})`, `put`, `delete`.
  Each helper unwraps the envelope: success → returns `data`; non-`ok` or
  `DioException` → throws `ApiException(code, fields, requestId)` parsed from
  `error`. Network/timeout with no envelope → `ApiException('NETWORK', ...)`.
- **`api_exception.dart`:** `class ApiException implements Exception { final
  String code; final Map<String,String>? fields; final String? requestId; }`
  + `String messageKey => 'errors.$code'` with fallback to
  `'common.state.error'` when the key path is unknown (the UI uses
  `tr(messageKey)` and easy_localization returns the key if missing — acceptable
  fallback; the error namespace below covers all listed codes).
- **`money_formatter.dart`:** `usd(double v)` → `'\$' + v.toStringAsFixed(2)`
  using `NumberFormat` `'#,##0.00'` (en_US grouping) prefixed `$`;
  `cdf(double usd, double fxRate)` → `NumberFormat('#,##0', 'fr_FR').format((usd*fxRate).round()) + ' FC'`.
  Tabular look enforced by `fontFeatures: [FontFeature.tabularFigures()]` in the
  widgets. `date(String iso, Locale l)` → `DateFormat.yMMMd(l.languageCode).add_Hm().format(DateTime.parse(iso).toLocal())`.

---

## 8. Permissions — manifest entries (exact)

The developer creates/edits the native manifests. **Customer App only needs
location (delivery/address), camera + photos (return/review). No background
location, no contacts.**

### 8.1 `mobile/customer_app/android/app/src/main/AndroidManifest.xml`

Add inside `<manifest>` (above `<application>`):
```xml
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>
<uses-permission android:name="android.permission.CAMERA"/>
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES"/>
<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
```
> If the Flutter project's `android/` folder does not exist yet (scaffold is
> lib-only), the developer must FIRST run `flutter create .` on the build
> machine to generate platform folders, THEN apply these edits. This is in the
> `## Build-machine checklist`; the developer in the no-SDK env instead creates
> a `mobile/customer_app/PLATFORM_SETUP.md` documenting the exact lines to add
> (see U-permissions deliverable below).

### 8.2 `mobile/customer_app/ios/Runner/Info.plist`

Add keys (FR text; EN provided via InfoPlist.strings if localised later):
```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Pour estimer la livraison et suivre votre colis.</string>
<key>NSCameraUsageDescription</key>
<string>Pour ajouter des photos à vos retours et avis.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>Pour joindre des photos depuis votre galerie.</string>
```

### 8.3 Runtime requests (in-app)

`permission_handler` requests: **location** on tapping "Use my location" in the
address form (rationale dialog first); **camera/photos** on tapping add-photo in
returns/reviews. **Notifications** (Android 13+) requested once on first app
launch after onboarding with rationale `permissions.notifications.rationale`.
Each rationale + denied state has a copy key (§9 `permissions` namespace) and a
"Ouvrir les paramètres"/"Open settings" action calling `openAppSettings()`.

---

## 9. Localisation — exact files + every key

Mobile uses ONE flattened JSON per locale at
`mobile/customer_app/assets/translations/fr.json` and `.../en.json`, with the
namespace as the top-level object key and **dot-path** sub-keys (matching web
conventions, arch §3.2/§3.3). `easy_localization` is initialised with
`supportedLocales: [Locale('fr'), Locale('en')]`, `path:
'assets/translations'`, `fallbackLocale: Locale('fr')`, `startLocale` =
persisted locale or device locale if supported else `fr`.

**`locale_keys.dart`** holds `abstract class LocaleKeys` with `static const`
strings for every key below (e.g. `static const common_actions_save =
'common.actions.save';`). UI references `LocaleKeys.x.tr()`. The developer
generates this file mechanically from the JSON below (one constant per leaf,
`_`-joining the path).

Below are the **complete** FR and EN files. Reuse the already-merged enum +
common values where they overlap (the developer copies the merged
`locales/{fr,en}/enums.json` `orderStatus`/`role` and `errors.json` codes into
the flattened files under `enums`/`errors`). The NEW P5 keys are listed in full.

### 9.1 `assets/translations/en.json` (P5 keys; merge with copied enums/errors)

```json
{
  "common": {
    "actions": { "save": "Save", "cancel": "Cancel", "confirm": "Confirm", "delete": "Delete", "retry": "Retry", "back": "Back", "add": "Add", "edit": "Edit", "apply": "Apply", "clear": "Clear", "continue": "Continue", "done": "Done", "openSettings": "Open settings" },
    "nav": { "home": "Home", "search": "Search", "cart": "Cart", "orders": "Orders", "account": "Account", "wishlist": "Wishlist", "notifications": "Notifications" },
    "state": { "loading": "Loading…", "empty": "Nothing here yet", "error": "Something went wrong" },
    "currency": { "usd": "USD", "cdf": "CDF" },
    "lang": { "fr": "French", "en": "English" },
    "demoBadge": "Demo data"
  },
  "auth": {
    "login": { "title": "Sign in", "identifier": "Email or phone", "password": "Password", "submit": "Sign in", "forgot": "Forgot password?", "toRegister": "Create an account", "sessionExpired": "Your session expired. Please sign in again." },
    "register": { "title": "Create account", "name": "Full name", "email": "Email (optional)", "phone": "Phone (+243…)", "password": "Password", "confirm": "Confirm password", "submit": "Create account", "toLogin": "I already have an account", "contactRequired": "Enter an email or a phone number", "passwordMismatch": "Passwords do not match" },
    "otp": { "title": "Verify your code", "subtitle": "Enter the 6-digit code we sent you.", "resend": "Resend code", "resendIn": "Resend in {s}s", "verify": "Verify", "devHint": "Demo code: {code}" },
    "forgot": { "title": "Reset password", "submit": "Send code", "sent": "If the account exists, a code was sent." },
    "reset": { "title": "Set a new password", "code": "Code", "newPassword": "New password", "submit": "Reset password", "done": "Password updated. Please sign in." }
  },
  "catalog": {
    "outOfStock": "Out of stock", "inStock": "In stock", "addToCart": "Add to cart", "variants": "Options", "selectVariant": "Select an option", "description": "Description", "seller": "Seller", "empty": "No products here yet", "viewStore": "View store", "follow": "Follow", "following": "Following" },
  "home": { "featured": "Featured", "categories": "Categories", "seeAll": "See all" },
  "search": { "placeholder": "Search products", "filters": "Filters", "priceMin": "Min price", "priceMax": "Max price", "inStockOnly": "In stock only", "sort": "Sort", "sortRelevance": "Relevance", "sortPriceAsc": "Price: low to high", "sortPriceDesc": "Price: high to low", "recent": "Recent searches", "noResults": { "title": "No results", "message": "We found nothing for \"{q}\".", "clear": "Clear filters" } },
  "cart": { "title": "Cart", "empty": "Your cart is empty", "continueShopping": "Continue shopping", "subtotal": "Subtotal", "discount": "Discount", "total": "Total", "promo": "Promo code", "applyPromo": "Apply", "removePromo": "Remove", "checkout": "Checkout", "added": "Added to cart", "removeConfirm": "Remove this item?", "qty": "Qty" },
  "checkout": { "title": "Checkout", "address": "Delivery address", "addAddress": "Add address", "noAddress": "Add a delivery address to continue.", "payment": "Payment method", "providerStripe": "Card", "providerAirtel": "Airtel Money", "providerCod": "Cash on delivery", "note": "Order note (optional)", "deliveryFee": "Delivery fee", "place": "Place order", "codCapExceeded": "Cash on delivery is not available for this amount.", "codDisabled": "Cash on delivery is currently unavailable.", "priceChanged": "Prices changed — please review your cart.", "outOfStock": "An item is out of stock.", "zoneUnavailable": "Delivery is not available for this address." },
  "payment": { "processing": "Processing payment…", "successTitle": "Payment successful", "viewOrder": "View order", "codNote": "Pay in cash when your order arrives.", "failedTitle": "Payment failed", "retry": "Retry payment", "changeMethod": "Change method" },
  "orders": { "title": "Orders", "empty": "No orders yet", "discover": "Discover products", "items": "{n} item(s)", "partialDelivery": "Partial delivery in progress", "tracking": "Tracking", "cancel": "Cancel order", "cancelConfirm": "Cancel this order?", "cancelled": "Order cancelled", "reorder": "Reorder", "reordered": "Items added to your cart", "requestReturn": "Request a return", "leaveReview": "Leave a review", "subtotal": "Subtotal", "discount": "Discount", "deliveryFee": "Delivery fee", "total": "Total", "soldBy": "Sold by {seller}" },
  "returns": { "title": "Return request", "reason": { "label": "Reason", "defective": "Defective", "wrong_item": "Wrong item", "not_as_described": "Not as described", "other": "Other" }, "description": "Description (optional)", "addPhoto": "Add a photo", "submit": "Submit request", "submitted": "Return request submitted", "windowExpired": "The 7-day return window has expired.", "statusTitle": "Return status" },
  "reviews": { "title": "Write a review", "rating": "Your rating", "ratingRequired": "Please select a rating", "reviewTitle": "Title (optional)", "comment": "Your review (optional)", "addPhoto": "Add a photo", "submit": "Submit review", "submitted": "Thanks for your review" },
  "wishlist": { "title": "Wishlist", "empty": "Your wishlist is empty" },
  "account": { "title": "Account", "editProfile": "Edit profile", "name": "Full name", "email": "Email", "phone": "Phone", "language": "Language", "addresses": "Addresses", "wishlist": "Wishlist", "notifications": "Notifications", "signOut": "Sign out", "deleteAccount": "Delete account", "address": { "label": "Label", "recipient": "Recipient", "phone": "Phone", "city": "City", "commune": "Commune", "street": "Street", "landmark": "Landmark (optional)", "default": "Set as default", "useLocation": "Use my location", "locationRationale": "We use your location to set delivery coordinates.", "locationDenied": "Location permission denied. Enter coordinates manually.", "save": "Save address", "deleteConfirm": "Delete this address?", "defaultBadge": "Default", "max": "You have reached the maximum number of addresses." }, "delete": { "title": "Delete account", "warning": "This permanently deletes your account and data. This cannot be undone.", "confirmLabel": "Type DELETE to confirm", "confirmWord": "DELETE", "submit": "Delete my account", "done": "Your account was deleted." } },
  "notifications": { "title": "Notifications", "empty": "No notifications", "seed": { "welcomeTitle": "Welcome to Somba&Teka", "welcomeBody": "Discover products from local sellers.", "orderTitle": "Order update", "orderBody": "Your order is being processed." } },
  "permissions": { "notifications": { "rationale": "Enable notifications to track your orders." }, "camera": { "rationale": "Allow camera access to add photos." } },
  "validation": { "required": "This field is required", "minLength": "Too short", "emailInvalid": "Invalid email", "phoneInvalid": "Use the +243XXXXXXXXX format", "passwordMin": "At least 8 characters" }
}
```

### 9.2 `assets/translations/fr.json` (same key tree, FR text)

```json
{
  "common": {
    "actions": { "save": "Enregistrer", "cancel": "Annuler", "confirm": "Confirmer", "delete": "Supprimer", "retry": "Réessayer", "back": "Retour", "add": "Ajouter", "edit": "Modifier", "apply": "Appliquer", "clear": "Effacer", "continue": "Continuer", "done": "Terminé", "openSettings": "Ouvrir les paramètres" },
    "nav": { "home": "Accueil", "search": "Recherche", "cart": "Panier", "orders": "Commandes", "account": "Compte", "wishlist": "Favoris", "notifications": "Notifications" },
    "state": { "loading": "Chargement…", "empty": "Rien pour l'instant", "error": "Une erreur est survenue" },
    "currency": { "usd": "USD", "cdf": "CDF" },
    "lang": { "fr": "Français", "en": "Anglais" },
    "demoBadge": "Données de démo"
  },
  "auth": {
    "login": { "title": "Se connecter", "identifier": "E-mail ou téléphone", "password": "Mot de passe", "submit": "Se connecter", "forgot": "Mot de passe oublié ?", "toRegister": "Créer un compte", "sessionExpired": "Votre session a expiré. Veuillez vous reconnecter." },
    "register": { "title": "Créer un compte", "name": "Nom complet", "email": "E-mail (facultatif)", "phone": "Téléphone (+243…)", "password": "Mot de passe", "confirm": "Confirmer le mot de passe", "submit": "Créer un compte", "toLogin": "J'ai déjà un compte", "contactRequired": "Saisissez un e-mail ou un téléphone", "passwordMismatch": "Les mots de passe ne correspondent pas" },
    "otp": { "title": "Vérifiez votre code", "subtitle": "Saisissez le code à 6 chiffres reçu.", "resend": "Renvoyer le code", "resendIn": "Renvoyer dans {s}s", "verify": "Vérifier", "devHint": "Code démo : {code}" },
    "forgot": { "title": "Réinitialiser le mot de passe", "submit": "Envoyer le code", "sent": "Si le compte existe, un code a été envoyé." },
    "reset": { "title": "Définir un nouveau mot de passe", "code": "Code", "newPassword": "Nouveau mot de passe", "submit": "Réinitialiser", "done": "Mot de passe mis à jour. Connectez-vous." }
  },
  "catalog": {
    "outOfStock": "Rupture de stock", "inStock": "En stock", "addToCart": "Ajouter au panier", "variants": "Options", "selectVariant": "Choisissez une option", "description": "Description", "seller": "Vendeur", "empty": "Aucun produit ici pour l'instant", "viewStore": "Voir la boutique", "follow": "Suivre", "following": "Suivi" },
  "home": { "featured": "En vedette", "categories": "Catégories", "seeAll": "Tout voir" },
  "search": { "placeholder": "Rechercher des produits", "filters": "Filtres", "priceMin": "Prix min", "priceMax": "Prix max", "inStockOnly": "En stock uniquement", "sort": "Trier", "sortRelevance": "Pertinence", "sortPriceAsc": "Prix : croissant", "sortPriceDesc": "Prix : décroissant", "recent": "Recherches récentes", "noResults": { "title": "Aucun résultat", "message": "Rien trouvé pour « {q} ».", "clear": "Effacer les filtres" } },
  "cart": { "title": "Panier", "empty": "Votre panier est vide", "continueShopping": "Continuer les achats", "subtotal": "Sous-total", "discount": "Remise", "total": "Total", "promo": "Code promo", "applyPromo": "Appliquer", "removePromo": "Retirer", "checkout": "Passer à la caisse", "added": "Ajouté au panier", "removeConfirm": "Retirer cet article ?", "qty": "Qté" },
  "checkout": { "title": "Paiement", "address": "Adresse de livraison", "addAddress": "Ajouter une adresse", "noAddress": "Ajoutez une adresse de livraison pour continuer.", "payment": "Mode de paiement", "providerStripe": "Carte", "providerAirtel": "Airtel Money", "providerCod": "Paiement à la livraison", "note": "Note de commande (facultatif)", "deliveryFee": "Frais de livraison", "place": "Confirmer la commande", "codCapExceeded": "Le paiement à la livraison n'est pas disponible pour ce montant.", "codDisabled": "Le paiement à la livraison est indisponible.", "priceChanged": "Les prix ont changé — vérifiez votre panier.", "outOfStock": "Un article est en rupture de stock.", "zoneUnavailable": "La livraison n'est pas disponible pour cette adresse." },
  "payment": { "processing": "Traitement du paiement…", "successTitle": "Paiement réussi", "viewOrder": "Voir ma commande", "codNote": "Payez en espèces à la livraison.", "failedTitle": "Échec du paiement", "retry": "Réessayer le paiement", "changeMethod": "Changer de méthode" },
  "orders": { "title": "Commandes", "empty": "Aucune commande", "discover": "Découvrir des produits", "items": "{n} article(s)", "partialDelivery": "Livraison partielle en cours", "tracking": "Suivi", "cancel": "Annuler la commande", "cancelConfirm": "Annuler cette commande ?", "cancelled": "Commande annulée", "reorder": "Commander à nouveau", "reordered": "Articles ajoutés à votre panier", "requestReturn": "Demander un retour", "leaveReview": "Laisser un avis", "subtotal": "Sous-total", "discount": "Remise", "deliveryFee": "Frais de livraison", "total": "Total", "soldBy": "Vendu par {seller}" },
  "returns": { "title": "Demande de retour", "reason": { "label": "Motif", "defective": "Défectueux", "wrong_item": "Mauvais article", "not_as_described": "Non conforme", "other": "Autre" }, "description": "Description (facultatif)", "addPhoto": "Ajouter une photo", "submit": "Envoyer la demande", "submitted": "Demande de retour envoyée", "windowExpired": "Le délai de retour de 7 jours est expiré.", "statusTitle": "Statut du retour" },
  "reviews": { "title": "Écrire un avis", "rating": "Votre note", "ratingRequired": "Veuillez choisir une note", "reviewTitle": "Titre (facultatif)", "comment": "Votre avis (facultatif)", "addPhoto": "Ajouter une photo", "submit": "Publier l'avis", "submitted": "Merci pour votre avis" },
  "wishlist": { "title": "Favoris", "empty": "Votre liste de favoris est vide" },
  "account": { "title": "Compte", "editProfile": "Modifier le profil", "name": "Nom complet", "email": "E-mail", "phone": "Téléphone", "language": "Langue", "addresses": "Adresses", "wishlist": "Favoris", "notifications": "Notifications", "signOut": "Se déconnecter", "deleteAccount": "Supprimer le compte", "address": { "label": "Libellé", "recipient": "Destinataire", "phone": "Téléphone", "city": "Ville", "commune": "Commune", "street": "Rue", "landmark": "Point de repère (facultatif)", "default": "Définir par défaut", "useLocation": "Utiliser ma position", "locationRationale": "Nous utilisons votre position pour définir les coordonnées de livraison.", "locationDenied": "Autorisation de localisation refusée. Saisissez les coordonnées manuellement.", "save": "Enregistrer l'adresse", "deleteConfirm": "Supprimer cette adresse ?", "defaultBadge": "Par défaut", "max": "Vous avez atteint le nombre maximal d'adresses." }, "delete": { "title": "Supprimer le compte", "warning": "Cette action supprime définitivement votre compte et vos données. Elle est irréversible.", "confirmLabel": "Tapez SUPPRIMER pour confirmer", "confirmWord": "SUPPRIMER", "submit": "Supprimer mon compte", "done": "Votre compte a été supprimé." } },
  "notifications": { "title": "Notifications", "empty": "Aucune notification", "seed": { "welcomeTitle": "Bienvenue sur Somba&Teka", "welcomeBody": "Découvrez les produits des vendeurs locaux.", "orderTitle": "Mise à jour de commande", "orderBody": "Votre commande est en cours de traitement." } },
  "permissions": { "notifications": { "rationale": "Activez les notifications pour suivre vos commandes." }, "camera": { "rationale": "Autorisez l'accès à la caméra pour ajouter des photos." } },
  "validation": { "required": "Ce champ est obligatoire", "minLength": "Trop court", "emailInvalid": "E-mail invalide", "phoneInvalid": "Utilisez le format +243XXXXXXXXX", "passwordMin": "Au moins 8 caractères" }
}
```

> **`enums` + `errors` namespaces:** the developer adds an `"enums"` top-level
> key by copying the merged `locales/{fr,en}/enums.json` content
> (`orderStatus`, `role`) verbatim, and an `"errors"` key with one entry per
> code in `error-codes.ts` (e.g. `"AUTH.INVALID_CREDENTIALS": "Invalid email or
> password"` / "E-mail ou mot de passe invalide"). **Batch instruction (U6):
> the architect will provide the full errors map in the U6 task assignment** so
> the dev does not invent error strings. (Deferred to assignment to keep this
> draft focused; the merged `locales/{fr,en}/errors.json` is the source — copy
> it and add any P5-only codes listed in §1.1/§6.)

> **`{q}`, `{s}`, `{n}`, `{code}`, `{seller}` interpolation:** use
> easy_localization `tr(key, namedArgs: {'q': value})`. Confirmed supported.

---

## 10. Riverpod provider graph (U3/U4) — exact

- `prefsStoreProvider` → `PrefsStore` (sync after init in `main`).
- `secureStoreProvider` → `SecureStore`.
- `dioProvider` → builds `Dio` with interceptors; depends on `secureStore` +
  `sessionProvider` (for token) — use `ref` to read session access token.
- `configProvider` → `FutureProvider<ConfigRes>` calling `GET /config` once at
  startup (used by `DemoBadge` + `MoneyFormatter` fxRate). Cache `keepAlive`.
- `sessionProvider` → `SessionNotifier extends Notifier<SessionState>` where
  `SessionState = { PublicUser? user; String? accessToken; bool get isAuthed }`.
  Methods: `bootstrap()` (read refresh token from secure store; if present try
  `GET /me` after a refresh; set state), `setFromTokens(AuthTokens, PublicUser)`,
  `refresh()`, `logout()`. Router redirect watches this.
- Per-feature controllers are `AsyncNotifierProvider` / `NotifierProvider`
  declared in each feature file, reading their repository which reads `dio`.
- `wishlistProvider` → `Notifier<Set<String>>` backed by `PrefsStore`.

---

## 11. Test strategy (U19) — flutter_test (cannot run here; write anyway)

Author these widget/unit tests (they compile + run on the build machine).
**Do not run them here.**

- `test/money_formatter_test.dart` — `usd(12.5)=='$12.50'`; `cdf(10, 2700)`
  formats `'27 000 FC'` (fr grouping); date format smoke.
- `test/status_chip_colors_test.dart` — every `ORDER_STATUS` code maps to the
  arch §9.6 token pair (assert fg/bg `Color` equals expected `SombaTokens.*`);
  unknown code → neutral.
- `test/widgets/status_chip_test.dart` — renders label from a stubbed locale
  for `OUT_FOR_DELIVERY` in both `fr` and `en` (golden-free; pump with
  `EasyLocalization` test wrapper).
- `test/widgets/currency_amount_test.dart` — finds USD + CDF text.
- `test/widgets/product_card_test.dart` — out-of-stock overlay shows; wishlist
  toggle callback fires.
- `test/api/api_exception_test.dart` — `messageKey` maps `'AUTH.OTP_EXPIRED'` →
  `'errors.AUTH.OTP_EXPIRED'`.
- `test/cart/cart_controller_test.dart` — with a mocked repository, add/update/
  remove update state; promo error surfaces `ApiException`.

Mocking: hand-write a `FakeDio`/`FakeXxxRepository` implementing the repo
interface and returning canned models (no `mockito` codegen — keep deps lean).

---

## 12. Work units, tiers, dependencies, parallelism

**`max_parallel: 1`.** Single platform, single subtree (`mobile/customer_app`).
All units share `pubspec.yaml`, the provider graph, the router, and the i18n
files — too much shared-file overlap for safe parallelism. **One developer,
sequential, bundled where tight.** The mobile track itself runs independently of
any backend developer (different subtree entirely), so it can run concurrently
with other phases at the PM level — but within P5, serialize.

| Unit | Files (owner) | Tier | Depends on | Bundle |
|---|---|---|---|---|
| **U1** Foundation | `pubspec.yaml`, `main.dart`, `app/*`, `core/theme/theme_extensions.dart`, `core/config/env.dart`, `core/i18n/*`, `PLATFORM_SETUP.md`, the two `assets/translations/*.json` | senior | — | — |
| **U2** Core infra | `core/api/*`, `core/money/*`, `core/storage/*`, `core/util/*` | senior | U1 | — |
| **U3** Models | all `shared/models/*` | senior | U1 | bundle [U3,U4] |
| **U4** Session+providers | `shared/providers/*` | senior | U2,U3 | bundle [U3,U4] |
| **U5** Shared widgets | `shared/widgets/*` | senior | U2,U3,U4 | — |
| **U6** Auth feature | `features/auth/*` + errors locale map | senior | U5 | — |
| **U7** Shell + Home | `features/shell/*`, `features/home/*` | senior | U5,U6 | bundle [U7,U8] |
| **U8** Catalogue | `features/catalogue/*` | senior | U5 | bundle [U7,U8] |
| **U9** Search | `features/search/*` | senior | U8 | — |
| **U10** Cart | `features/cart/*` | senior | U8 | — |
| **U11** Checkout | `features/checkout/*` | senior | U10, U17(address form) | bundle [U11,U12] |
| **U12** Payment | `features/payment/*` | senior | U11 | bundle [U11,U12] |
| **U13** Orders+tracking | `features/orders/*` | senior | U5,U10 | GATED |
| **U14** Returns | `features/returns/*` | senior | U13 | bundle [U14,U15] |
| **U15** Reviews | `features/reviews/*` | senior | U13 | bundle [U14,U15] |
| **U16** Wishlist | `features/wishlist/*` | senior | U8 | bundle [U16,U18] |
| **U17** Account | `features/account/*` | senior | U5,U6 | — |
| **U18** Notifications | `features/notifications/*` | senior | U5 | bundle [U16,U18] |
| **U19** Tests | `test/*` | senior | all | — |

**No `tier: junior` units** — every unit involves models, providers, state,
validation, or new screens. None qualifies as a trivial token/copy/padding tweak.

**Build order (sequential):** U1 → U2 → [U3,U4] → U5 → U6 → [U7,U8] → U9 →
U10 → U17 → [U11,U12] → U13(gated) → [U14,U15] → [U16,U18] → U19.
(U17 moved before U11 because checkout reuses the address form.)

---

## 13. Verification checklist (QA, per_module after each batch group)

- **Auth:** register (buyer) → OTP (devOtp chip in mock) → verify → home; login;
  forgot → reset; session expiry redirect; every auth error code shows correct
  FR/EN string.
- **Catalogue/Home/Search:** home feed renders; product detail variant + qty;
  add to cart; search debounce + no-results state + filters + recent searches.
- **Cart/Checkout/Payment:** cart CRUD; promo all error branches; checkout
  address+method+note; delivery fee shown from server `OrderDto`; COD cap/
  disabled errors; place order → payment success/COD/failure→retry (same
  idempotency key).
- **Orders:** list; detail with multi-seller per-item chips; tracking timeline +
  10s poll; partialDelivery line; cancel (stub) when eligible; reorder → cart.
- **Returns/Reviews:** return request within window; window-expired error;
  review compose rating-required.
- **Account:** edit profile; language switch updates UI + `PUT /me/language`;
  address CRUD incl. "use my location" permission flow + manual fallback;
  delete-account type-to-confirm; wishlist; notifications.
- **Cross-cutting:** demo badge only in mock; USD+CDF on every price; FR↔EN
  switch updates ALL strings (no hardcoded copy); every `// BACKEND-PENDING`
  comment present and greppable; no raw hex/`Color(0x...)` in feature code; no
  raw spacing numbers (only `SombaTokens.*`); every price field parsed via
  `(json['x'] as num).toDouble()`.

---

## 14. Build-machine checklist (for Waseem — NOT executed here)

1. `cd mobile/customer_app && flutter create .` to generate `android/`, `ios/`,
   `web/` platform folders (lib/assets already present — `flutter create` does
   not overwrite them).
2. Apply the manifest edits from `PLATFORM_SETUP.md` (§8.1/§8.2) to the
   generated `AndroidManifest.xml` and `Info.plist`.
3. Drop the seven `.ttf` font files into `assets/fonts/` (names per pubspec).
4. `flutter pub get`.
5. Run: `flutter run --dart-define=API_BASE_URL=http://localhost:3000` (iOS sim)
   or `http://10.0.2.2:3000` (Android emulator), with the API booted in mock
   mode (`DATA_SOURCE_MODE=mock`).
6. `flutter analyze` and `flutter test` to validate.

---

## Task assignment — batch 1  (DO NOT DISPATCH until finalize_gate clears)

**Status of this section:** drafted, **held**. When P3 reaches QA_PASS and the
architect confirms §3.7 + §6.8 against the final `OrderDto`/headline contract,
the architect sets `status: READY_FOR_BUILD` and releases batch 1.

**Batch 1 (when released): U1 — Foundation.** Build `pubspec.yaml` (verbatim
§2), `main.dart` + `app/` (MaterialApp.router wrapped in EasyLocalization +
ProviderScope, theme from `SombaTokens.light()`), `app/router.dart` +
`routes.dart` (full route tree from §6 with the auth `redirect` watching
`sessionProvider`, even though feature screens are placeholders for now —
use temporary `Scaffold` placeholders that U6+ replace), `theme_extensions.dart`
(§4 status-chip map), `env.dart`, the i18n bootstrap + `locale_keys.dart`
generated from §9, the two flattened `assets/translations/{fr,en}.json` (§9.1/
§9.2 + copied enums; errors map will be appended in U6), and `PLATFORM_SETUP.md`
(§8). Commit: `feat(customer-app): U1 foundation — app shell, router, theme,
i18n, tokens wiring`.

**Why first:** every later unit imports the theme, router, i18n keys, and
provider scope from U1. Nothing builds without it.

**Instruction to the developer:** Do NOT run `flutter pub get`/`analyze`/`test`
(no SDK here) — write code only, commit, and return to the architect with the
build note. If anything in this batch is ambiguous, return immediately; do not
improvise (especially: do not invent package versions, locale strings, or
token values — they are all specified above).
