# Somba&Teka — Master Scope & Feature Specification (v2.0)

**Multi-Vendor E-Commerce Marketplace with End-to-End Fulfilment**
Prepared by **Codetivelab (Waseem Mirza)** · Client: **Joemoon, Somba&Teka**
Operating regions: **Kinshasa & Lubumbashi, DR Congo**
Platform languages: **French + English (fully bilingual, switchable)** · Currency: **USD / CDF (dual display)**

---

## Table of Contents

**PART 0 — Document Control & System Overview**
- §0 Document Control — purpose, v1→v2 changelog, products, roles, stack
- §1 System Overview — what Somba&Teka is, the six products, the fulfilment chain, the two modes, bilingual, roles

**PART A — Platform Architecture**
- §2 Dual-Mode Architecture — Mocked Mode ↔ Live Mode (the priority requirement)
- §3 Bilingual Architecture — French + English

**PART B — Cross-Cutting Concerns**
- §4 Authentication & Authorisation (incl. RBAC matrix)
- §5 Notifications
- §6 Payments
- §7 Data, Audit & Security
- §8 Order State Machine & Engine (transition table, reservation model, system-level flows)

**PART C — Module Specifications** *(features + complete flow sets)*
- §9 Module 1 — Customer Marketplace (Mobile · Flutter)
- §10 Module 2 — Seller Portal (Web · React)
- §11 Module 3 — Rider / Delivery App (Mobile · Flutter)
- §12 Module 4 — Warehouse & Dispatch Console (Web · React)
- §13 Module 5 — Super Admin Dashboard (Web · React)
- §14 Module 6 — Backend API & Order-Processing Engine (Node + Express + MySQL)

**PART D — Reference & Delivery**
- §15 End-to-End Master Flows (5 flows)
- §16 Field Specifications (per screen / form)
- §17 Core Data Entities (database-level)
- §18 API Endpoint Catalogue
- §19 Non-Functional Requirements & Acceptance Criteria (delivery gates)
- §20 Out of Scope
- §21 Confirmed Scope Decisions
- §22 Open Items / To Confirm with Client
- Appendix A — Sample JSON Fixtures · Appendix B — Glossary

---

# PART 0 — DOCUMENT CONTROL & SYSTEM OVERVIEW

## 0. Document Control

### 0.1 Purpose

This is the **master scope document** for Somba&Teka and the single source of truth from which the SRS, the UI prototypes, the backend build, and the mobile builds are derived. It enumerates every feature, role, screen, field, workflow, and system behaviour across all six products. Anything not listed here is out of scope and is handled as a separately-priced milestone.

### 0.2 What changed in v2.0 (vs v1)

| Area | v1 | v2.0 |
|------|----|------|
| **Language** | French UI, English "later" | **Fully bilingual French + English from launch**, in-app switcher across all six products, bilingual emails/SMS/push, dual-language admin-managed content |
| **Data architecture** | Live MySQL only | **Dual-Mode runtime: Mocked Mode (JSON fixtures, no DB) ↔ Live Mode (MySQL)**, switchable from the backend via a single config flag, with full feature parity in both modes |
| **Flows** | Core happy paths, several incomplete | **Every flow completed** + all previously-missing flows added (guest, auth recovery, multi-seller order splitting, partial fulfilment, payment webhooks, reservation expiry, suspensions, sub-admin scoping, FX update, mode switch, returns dispositions, etc.) |
| **Features** | Baseline | Expanded depth (RBAC permission matrix, full order state-transition table, inventory reservation model, idempotency, payout approval lifecycle, dispute escalation, rider batching/sequencing, warehouse reconciliation, analytics breakdowns) |
| **API** | Described in prose | **Endpoint catalogue** added, organised by domain, with mode behaviour noted |
| **NFRs** | Implicit | Explicit non-functional requirements + per-feature acceptance criteria including **mock-mode parity as a delivery gate** |

> **Author's note on assumptions (v2):** Where v1 left a decision implicit, v2 makes a concrete, build-ready choice and flags it inline as **[ASSUMPTION]**. Items genuinely requiring client sign-off are collected in **§22 — Open Items**. Nothing here changes a previously *confirmed* v1 decision.

### 0.3 The Six Connected Products

All six share **one backend, one database (or one mock store), one set of business rules**.

| # | Product | Platform | Tech | Primary Users |
|---|---------|----------|------|---------------|
| 1 | Customer Marketplace | Mobile (Android & iOS) | Flutter | Buyers |
| 2 | Rider / Delivery App | Mobile (Android & iOS) | Flutter | Delivery riders |
| 3 | Seller Portal | Web | React.js | Sellers / vendors |
| 4 | Warehouse & Dispatch Console | Web | React.js | Warehouse team |
| 5 | Super Admin Dashboard | Web | React.js | Platform admins / sub-admins |
| 6 | Backend API & Order Engine | Server | Node.js + Express + MySQL | All of the above |

### 0.4 The Seven System Roles

1. **Guest** — unauthenticated visitor browsing the marketplace.
2. **Buyer / Customer** — registered shopper.
3. **Seller / Vendor** — store owner managing products and orders.
4. **Rider** — delivery person handling pickups and deliveries.
5. **Warehouse Operator** — receives, sorts, and dispatches parcels.
6. **Super Admin** — full platform control.
7. **Sub-Admin / Staff** — admin staff with scoped permissions.

### 0.5 Technology Stack (confirmed)

- **Web frontends:** React.js (Seller Portal, Warehouse Console, Super Admin Dashboard).
- **Mobile:** Flutter (Customer App + Rider App, Android & iOS).
- **Backend / API:** Node.js + Express.js, REST, role-based access control (RBAC).
- **Database:** MySQL (Live Mode) · JSON fixtures (Mocked Mode) — see **§2**.
- **Payments:** Stripe (bank cards, two-way) + Airtel Money (mobile money).
- **Maps / logistics:** Map & geolocation services for navigation, routing, live tracking.
- **Notifications:** Firebase Cloud Messaging (push) · Twilio (SMS, OTP & critical alerts) · transactional email.
- **i18n:** `react-i18next` (web) · Flutter `intl` / `easy_localization` (mobile) · locale-aware backend templating.
- **Auth & security:** JWT (access + refresh), HTTPS, input validation, RBAC.
- **Hosting:** Linux VPS (DigitalOcean / Hostinger), vertically scalable.

---

## 1. System Overview

### 1.1 What Somba&Teka is

Somba&Teka is a **single, unified multi-vendor marketplace** (Flipkart-style, **not** Shopify-style) where independent sellers operate branded storefronts inside one shared platform. Buyers browse and purchase across **all** stores in **one cart** and **one checkout**. Unlike a pure listings marketplace, Somba&Teka owns the **physical fulfilment chain** end-to-end: every order flows through seller confirmation → rider pickup → central warehouse sorting → consolidated dispatch → final-mile delivery.

The platform launches for **Kinshasa** and **Lubumbashi** (DR Congo), is **bilingual (French + English)** from day one (§3), and runs in two interchangeable data modes — **Mocked** and **Live** (§2).

### 1.2 The six products and how they connect

All six products share **one backend, one database (or one mock store), one set of business rules**. They are not independent apps; they are six windows onto the same order lifecycle.

| # | Product | Platform | Stack | Primary actor |
|---|---------|----------|-------|---------------|
| 1 | Customer Marketplace | Mobile (Android & iOS) | Flutter | Buyer |
| 2 | Rider / Delivery App | Mobile (Android & iOS) | Flutter | Rider |
| 3 | Seller Portal | Web | React.js | Seller |
| 4 | Warehouse & Dispatch Console | Web | React.js | Warehouse operator |
| 5 | Super Admin Dashboard | Web | React.js | Admin / Sub-admin |
| 6 | Backend API & Engine | Server | Node.js + Express + MySQL | (serves all five) |

### 1.3 The fulfilment chain at a glance

The canonical journey (detailed as Master Flow 1 in §15.1) touches every product in sequence:

```
  BUYER                SELLER              RIDER (leg 1)         WAREHOUSE            RIDER (leg 2)         BUYER
 (Customer App)       (Seller Portal)     (Rider App)           (Console)            (Rider App)          (Customer App)
      │                    │                   │                    │                    │                    │
  browse + pay   →   confirm "Ready"  →   pickup → deliver   →   receive + sort   →   dispatch batch  →   live-track + receive
      │                    │              to warehouse             by direction        final mile          + confirm (POD)
      └──────────────────────────── Backend engine drives the Order State Machine (§8) throughout ───────────────────────────┘
```

A single buyer order may contain items from **multiple sellers**; each item is fulfilled on its own seller→rider→warehouse path and the order's headline status is **derived** from its items (multi-seller split fulfilment — see §8.1 and Master Flow 2, §15.2).

### 1.4 Two operating modes (orientation)

Every feature in every product works identically whether the backend is in **Mocked Mode** (no database; JSON fixtures) or **Live Mode** (MySQL). The mode is chosen by a **single backend flag** and requires **no client rebuild**. This is the priority architectural requirement and is fully specified in **§2**.

### 1.5 Bilingual (orientation)

All five front-end products ship in **French (default) and English**, switchable at runtime per user. System-generated content (statuses, emails, SMS, notifications) is localised server-side. Full policy and mechanics are in **§3**.

### 1.6 The seven system roles

1. **Guest** — unauthenticated visitor browsing the marketplace.
2. **Buyer / Customer** — registered shopper.
3. **Seller / Vendor** — store owner managing products and orders.
4. **Rider** — delivery person handling pickup and final-mile legs.
5. **Warehouse Operator** — receives, sorts, and dispatches parcels centrally.
6. **Super Admin** — full platform control.
7. **Sub-Admin / Staff** — admin staff with scoped permissions.

Full permission matrix in **§4.3**.

### 1.7 How to read this document

- **Part 0 (§1)** — this overview.
- **Part A (§2–§3)** — the two system-wide architectures (Dual-Mode, Bilingual).
- **Part B (§4–§8)** — cross-cutting concerns shared by all products (auth, notifications, payments, security, the order state machine + engine).
- **Part C (§9–§14)** — per-product feature lists and **complete** flow sets.
- **Part D (§15–§22 + appendices)** — master flows, field specs, data entities, API catalogue, NFRs/acceptance gates, scope boundaries, open items, and sample JSON fixtures.

Assumptions are flagged inline as **[ASSUMPTION]**; anything needing client sign-off is collected in **§22**.

---

# PART A — PLATFORM ARCHITECTURE

This part specifies the two system-wide capabilities that v2 treats as first-class: the **Dual-Mode data architecture** (§2) and the **Bilingual i18n architecture** (§3). Both apply to all six products and are referenced throughout the module sections.

---

## 2. Dual-Mode Architecture — Mocked Mode ↔ Live Mode

> **This is the priority architectural requirement.** Every feature in every product must function end-to-end in **Mocked Mode** (no database, JSON-backed) and in **Live Mode** (MySQL), switchable from the backend by a single configuration flag, with **identical API behaviour** so that the React and Flutter clients are completely unaware of which mode is active.

### 2.1 Why dual-mode

- **Build & demo before the DB is ready.** The full UX of all six products can be built, clicked through, and demoed to the client using realistic seed data, before any MySQL work is wired up.
- **Deterministic demos & QA.** Mock data resets to a known state, so demos and automated tests are repeatable.
- **Decoupled teams.** Frontend/mobile work proceeds against a stable contract while backend/DB work proceeds in parallel.
- **Safe incremental migration.** Modules can flip from mock → live one at a time without touching client code.

### 2.2 The mode switch (single source of truth)

Mode is controlled **server-side** by environment configuration. Clients never set it.

```
# .env  (backend)
DATA_SOURCE_MODE = mock        # mock | live
MOCK_PERSIST     = false       # mock writes: false = reset on restart, true = persisted to JSON
MOCK_LATENCY_MS  = 0           # optional simulated network latency for realistic demos
SEED_FROM        = mock-data   # directory used to seed BOTH the mock store and the live DB
```

- `DATA_SOURCE_MODE = mock` → the API serves and mutates **JSON fixtures**.
- `DATA_SOURCE_MODE = live` → the API serves and mutates **MySQL**.
- **Per-module override (advanced, optional):** individual domains may be pinned independently to support incremental cutover, e.g. `DATA_SOURCE_PRODUCTS = live` while everything else stays `mock`. If a per-module flag is unset, it inherits `DATA_SOURCE_MODE`.
- Switching is: **change the flag → restart the API.** No code change, no client change, no rebuild of React/Flutter.

### 2.3 Layered architecture (how parity is guaranteed)

The backend is layered so that **only one layer is mode-aware**: the Repository Factory. Business logic never branches on mode.

```
HTTP Route (Express)
  └─ Controller            validates request, shapes response (mode-agnostic)
      └─ Service           business logic, order state machine, rules (mode-agnostic)
          └─ Repository    INTERFACE per entity, e.g. IOrderRepository
              ├─ MockOrderRepository   (reads/writes the in-memory JSON store)
              └─ SqlOrderRepository    (reads/writes MySQL via the ORM/query builder)
                  ▲
                  └─ RepositoryFactory  ← the ONLY place that reads DATA_SOURCE_MODE
```

- Each entity exposes one **repository interface** (e.g. `findById`, `list`, `create`, `update`, `softDelete`, plus entity-specific finders).
- `RepositoryFactory.get('order')` reads the mode flag (global or per-module) and returns the correct implementation.
- Services and controllers depend only on the **interface** — they are byte-for-byte identical in both modes.
- **External integrations** (Stripe, Airtel Money, FCM, Twilio, Maps) follow the same pattern: an interface with a `Mock*` adapter and a `Real*` adapter, selected by the same factory. See **§2.7**.

### 2.4 The mock store

On boot in mock mode:

1. The backend loads every file in `/mock-data/*.json` into an **in-memory store** — one collection (keyed map) per entity.
2. **Reads** query the in-memory collections; relational reads are stitched by mock resolvers (see §2.6).
3. **Writes** mutate the in-memory collections:
   - New records receive a generated ID (UUID or incrementing counter, mirroring the DB's ID strategy) and timestamps.
   - State transitions, stock decrements, payout accruals, etc. all mutate the store exactly as the DB would.
4. **Persistence:**
   - `MOCK_PERSIST = false` (default) → mutations live only in memory and **reset to the seed state on restart** (ideal for repeatable demos and tests).
   - `MOCK_PERSIST = true` → mutations are flushed back to the JSON files (useful for longer manual exploration).
5. `MOCK_LATENCY_MS` optionally adds artificial latency so loading states and skeletons can be demoed realistically.

### 2.5 JSON fixture conventions

- **One file per entity**, mirroring the Live DB schema **field-for-field** (same field names, same types, same enums). The fixture is the contract.
- Files live in `/mock-data/` and are **also the seed source for the live database** (see §2.8) — so mock and live always start from identical data.
- Seed data is **realistic and Congolese**: Kinshasa/Lubumbashi communes & addresses, +243 phone numbers, French primary content with English translations, multiple sellers, a populated catalogue, and **orders deliberately seeded across every state** so that every screen in every product has data to render (e.g. an order `AT_WAREHOUSE`, one `OUT_FOR_DELIVERY`, one `RETURN_REQUESTED`, a `FAILED_DELIVERY`, a pending payout, an open dispute).
- IDs are stable across files so relationships resolve (`order.buyer_id` matches a `users.json` record).

**Fixture file set (mirrors §17 entities):**

```
/mock-data/
  users.json              sellers.json            seller_profiles.json
  categories.json         products.json           variants.json
  carts.json              cart_items.json
  orders.json             order_items.json
  addresses.json          payments.json           refunds.json
  delivery_tasks.json     dispatch_batches.json
  payouts.json            rider_earnings.json      commissions.json
  promo_codes.json        promo_redemptions.json
  reviews.json            wishlists.json
  notifications.json      audit_logs.json
  disputes.json           returns.json
  warehouses.json         zones.json
  fx_rates.json           platform_settings.json
  locales/                (UI string catalogues — see §3)
```

> A representative sample fixture (`products.json` with bilingual fields and a variant relationship) is provided in **Appendix A** to lock the structure.

### 2.6 Mock relational resolvers (the non-trivial part)

MySQL gives joins for free; the mock layer must emulate them. Each mock repository implements resolvers that stitch related collections, e.g.:

- `getOrderDetail(orderId)` → order + its `order_items` + each item's `variant`/`product` + `seller` + `buyer` + `address_snapshot` + `payment` + `delivery_tasks`.
- `getSellerDashboard(sellerId)` → products + orders for that seller + payout ledger + computed revenue.
- `getProductListing(filters)` → filter/sort/paginate `products` joined to `variants` (price/stock) and `reviews` (rating aggregate).

These resolvers live inside the mock repositories so the **service layer asks for the same shaped object** in both modes.

### 2.7 External services in mock mode

"Mock mode" must not require real third-party keys. Each integration has a mock adapter:

| Integration | Mock behaviour |
|-------------|----------------|
| **Stripe** | `MockPaymentProvider` returns success by default; deterministic test triggers simulate failures/timeouts (e.g. amount ending in `.01` → declined; magic card token → 3DS required). Refunds always succeed. |
| **Airtel Money** | `MockMobileMoneyProvider` simulates collection request → pending → confirmed; a magic MSISDN simulates timeout/failure. |
| **FCM (push)** | `MockPushProvider` logs the payload and records an in-app notification; no device token needed. |
| **Twilio (SMS/OTP)** | `MockSmsProvider` does not send; in dev it **returns the OTP in the API response and logs it** so testers can complete OTP flows. |
| **Maps / routing** | `MockGeoProvider` returns canned routes/ETAs and a scripted "moving rider" track for live-tracking demos. |
| **Email** | `MockEmailProvider` writes rendered emails to a local outbox folder instead of sending. |

A convenience env (`APP_PROFILE = demo`) sets sensible mock defaults for **all** integrations at once; granular flags override individually.

### 2.8 Live Mode & the seed symmetry

- Live Mode uses MySQL via an ORM/query builder (e.g. Sequelize or Knex) with migrations defining the schema.
- A **seeder script reads the same `/mock-data/*.json`** and inserts it into MySQL. Therefore a freshly-seeded live database is identical to the mock store — the same demo script works in both modes.
- Switch procedure (documented for the team):
  1. `DATA_SOURCE_MODE = live`
  2. `npm run db:migrate` (create/alter tables)
  3. `npm run db:seed` (load from `/mock-data`) — optional, for staging/demo
  4. Restart API.

### 2.9 Client-side mode awareness (minimal, optional)

Clients stay agnostic, with one optional affordance: a `GET /config` (or `/health`) endpoint reports `{ mode, profile, version }`. When `mode = mock`, the web/mobile shell may show a small **"DEMO DATA"** badge so testers know writes are not persisted. This is the **only** place mode is ever visible to a client, and it is read-only.

### 2.10 Mode-parity as a delivery gate

- **Rule:** no endpoint is "done" until **both** repositories implement it and return the same response shape.
- A **parity test suite** runs the same API-contract tests against `mock` and `live` and asserts identical status codes and response schemas.
- This requirement is restated as an acceptance criterion throughout Part B and consolidated in **§19**.

---

## 3. Bilingual Architecture — French + English

> Somba&Teka ships **fully bilingual (French + English)** across all six products from launch. French is the **default** for the DR Congo market; English is a first-class peer. Every user-facing string, email, SMS, push, error, status label, and admin-managed content item is available in both languages, and the active language is switchable in-app.

### 3.1 Locales

- Supported: **`fr` (default)** and **`en`**.
- Architecture is **locale-extensible**: strings are externalised so a third locale (e.g. Lingala/Swahili) could be added later without code changes — but only `fr` and `en` are in scope for v1.

### 3.2 What is translated, and how (translation policy)

Content is divided into three tiers, each with its own mechanism:

| Tier | Examples | Mechanism | Managed by |
|------|----------|-----------|------------|
| **1. UI chrome** | Buttons, labels, menus, validation text, empty states | Locale string catalogues (`/locales/{fr,en}/*.json`), keyed by i18n key | Developers |
| **2. System content** | Category names, order-status labels, canned return/failure reasons, banner/CMS copy, notification/email/SMS templates | Stored with **both** `*_fr` and `*_en` values (dual columns or a `translations` table) | Super Admin |
| **3. Seller-authored content** | Product titles & descriptions, store tagline/description | Per-field **`_fr` and `_en`** inputs; if one language is missing, fall back to the entered language with a small "original language" indicator | Sellers |

- **[ASSUMPTION]** For v1, seller content supports **optional** dual-language entry (seller may fill one or both). Automatic machine translation of seller content is **out of scope** (flagged in §22 as a possible future add-on).
- Status enums, reasons, and categories are never hard-coded as display strings — they are codes resolved to localized labels at render time.

### 3.3 Frontend (React) i18n

- `react-i18next` with namespaced JSON catalogues per module (`common`, `auth`, `catalog`, `orders`, `finance`, `admin`, …).
- Language switcher in the app header (FR / EN). Selection is persisted to **localStorage** and to the **user profile** (so it follows the user across devices).
- Locale-aware formatting via `Intl` for dates, numbers, and the dual currency.

### 3.4 Mobile (Flutter) i18n

- `flutter_localizations` + `intl` (ARB) or `easy_localization` (JSON), mirroring the same keys as web where shared.
- **Initial language = device locale** if supported, else `fr`; user can override in-app. Override persisted locally and to the profile.
- Right-to-left not required (FR/EN are LTR).

### 3.5 Backend localization (server-sent communications)

- The API returns **machine-readable error codes** (e.g. `AUTH.OTP_EXPIRED`), and clients render the localized message — so API responses are language-neutral.
- For **server-originated comms** (email, SMS, push), the backend renders the template in the **recipient's stored `language`** preference. Every template exists in `fr` and `en`.
- A `?lang=` query / `Accept-Language` header lets a client request a specific localized payload where the server must return prose (rare).

### 3.6 Locale-aware formatting & dual currency

- **Currency:** every price shows **both USD and CDF**. **[ASSUMPTION]** USD is the pricing/source currency and CDF is computed via an admin-managed FX rate (entity `fx_rates`, see §17); an FX-update flow is specified in §8.5 (Flow J). The opposite primary (CDF source) is a one-line config change.
- Dates/times localized per locale and displayed in the platform timezone (Africa/Kinshasa / Africa/Lubumbashi). Number grouping/decimal separators follow locale.

### 3.7 Translatable data in the schema & fixtures

- Translatable entities (Product, Category, Banner, canned reasons, CMS strings) carry `*_fr` / `*_en` fields **in both MySQL and the JSON fixtures**, keeping §2 parity intact.
- UI string catalogues (`/locales/fr`, `/locales/en`) are part of the repo and versioned; in mock mode they ship alongside `/mock-data`.

### 3.8 Bilingual acceptance criteria

- No user-facing string is hard-coded; switching FR↔EN updates the **entire** surface (including dynamically loaded content with both translations present, and dates/currency formatting).
- Emails/SMS/push arrive in the recipient's chosen language.
- Admin can author categories, banners, and promos in both languages from one form.

---

# PART B — CROSS-CUTTING CONCERNS

These behaviours are shared across every product and specified once here. Each is **mode-agnostic** (works identically in mock and live) and **bilingual**.

## 4. Authentication & Authorisation

### 4.1 Identity & sessions
- Registration via **email or phone + password**; **OTP verification for phone** (Twilio in live, returned-in-response in mock).
- **JWT** sessions: short-lived **access token** + longer-lived **refresh token**.
- Token refresh endpoint; **forced logout** (refresh invalidation) on password change or admin suspension.
- Session expiry handled gracefully by clients (silent refresh; re-auth prompt only when the refresh token is dead).
- **Account states:** `active`, `pending_verification`, `suspended`, `banned`. Each state gates login and API access with a clear localized reason.

### 4.2 Credentials issuance by role
- **Buyers & Sellers** self-register.
- **Riders & Warehouse Operators** are **provisioned by an admin** (no self-signup); credentials issued, user completes first-login password set.
- **Sub-Admins** are created by a Super Admin with a scoped permission set.

### 4.3 RBAC permission matrix (summary)

| Capability | Guest | Buyer | Seller | Rider | Warehouse | Sub-Admin* | Super Admin |
|---|---|---|---|---|---|---|---|
| Browse catalogue | ✔ | ✔ | ✔ | – | – | ✔ | ✔ |
| Place order / pay | – | ✔ | – | – | – | – | – |
| Manage own products/stock | – | – | ✔ | – | – | – | – |
| Confirm "Ready for Pickup" | – | – | ✔ | – | – | – | – |
| Pickup/deliver tasks | – | – | – | ✔ | – | – | – |
| Receive/sort/dispatch parcels | – | – | – | – | ✔ | scoped | ✔ |
| Approve seller KYC | – | – | – | – | – | scoped | ✔ |
| Authorise refund / resolve dispute | – | – | – | – | – | scoped | ✔ |
| Approve seller payout | – | – | – | – | – | scoped | ✔ |
| Configure commission / zones / settings | – | – | – | – | – | – | ✔ |
| Manage promos / categories / banners | – | – | – | – | – | scoped | ✔ |
| Manual order override | – | – | – | – | – | scoped | ✔ |
| View audit log | – | – | – | – | – | scoped | ✔ |
| Switch data mode (mock/live) | – | – | – | – | – | – | ✔ (env/devops) |

\* Sub-Admin capabilities are **per-permission toggles** set at creation; "scoped" = grantable.

## 5. Notifications

- **Channels:** Push (FCM), In-app (notification centre per role with read/unread), Email (transactional), SMS (Twilio, OTP + critical delivery alerts).
- **Bilingual:** every template exists in `fr` and `en`; rendered in the recipient's language (§3.5).
- **Event-driven:** the order engine emits domain events; a notification service fans them out to the right channels/recipients (see §8.5 Flow H).
- **Preferences:** users can toggle non-critical channels; OTP and critical delivery alerts are always sent.
- **Mock mode:** push/email/SMS are logged/outboxed and an in-app notification is always written, so notification UX is fully demoable without providers.

## 6. Payments

- **Providers:** Stripe (cards, charge + refund) and Airtel Money (mobile-money collection + refund).
- **Payment states:** `pending → authorised → captured → failed → refunded → partially_refunded`.
- **Idempotency:** every payment-creating request carries an idempotency key; retries never double-charge.
- **Webhooks & reconciliation:** provider webhooks confirm asynchronous outcomes (esp. mobile money); the engine reconciles webhook state against local state (§8.5 Flow G).
- **Dual currency:** charged in the configured settlement currency; displayed in USD + CDF.
- **Mock mode:** deterministic outcomes via test triggers (§2.7); webhook reconciliation is simulated by an internal "confirm payment" dev hook so the async path is demoable.

## 7. Data, Audit & Security

- **Audit log** of sensitive actions (admin changes, payouts, refunds, status overrides, KYC decisions, suspensions, mode/setting changes) with before/after snapshots.
- **Input validation & sanitisation** on every endpoint; output encoding to prevent injection/XSS.
- **HTTPS everywhere**; secrets in environment variables; passwords hashed (bcrypt/argon2).
- **Soft-delete** for recoverable records (orders, users, products) with restore.
- **Rate limiting** on auth, OTP, and payment endpoints; OTP attempt throttling + lockout.
- **PII handling:** card data never stored (Stripe elements/tokens); address pins and phone numbers protected; least-privilege access by role.

## 8. Order State Machine & Engine

### 8.1 States

**Happy path (linear):**
`PENDING_PAYMENT → PAID → AUTO_PROCESSING → AWAITING_SELLER_CONFIRMATION → READY_FOR_PICKUP → RIDER_ASSIGNED → PICKED_UP → AT_WAREHOUSE → SORTED → OUT_FOR_DELIVERY → DELIVERED`

**Branch / terminal states:**
`CANCELLED`, `ON_HOLD`, `FAILED_DELIVERY`, `RETURN_REQUESTED`, `RETURNED`, `REFUNDED`, `PARTIALLY_REFUNDED`.

> **Order vs. OrderItem state.** A buyer-facing **Order** can contain items from multiple sellers. Fulfilment state is tracked **per `OrderItem`** (each item is picked, picked-up, sorted, and delivered on its own seller/rider path). The Order's headline status is **derived** from its items (e.g. all delivered → `DELIVERED`; some delivered, some pending → `OUT_FOR_DELIVERY (partial)`). This is the key addition that makes multi-seller carts work — see §15.2 (Master Flow 2).

### 8.2 Full transition table

| From | Event / Trigger | To | Side effects |
|------|-----------------|----|--------------|
| `PENDING_PAYMENT` | Payment captured/confirmed | `PAID` | Reservation confirmed; receipt sent |
| `PENDING_PAYMENT` | Payment failed / reservation TTL expires | `CANCELLED` | Reservation released; stock restored; buyer notified; cart preserved |
| `PAID` | Engine auto-runs stock check (all items in stock) | `AUTO_PROCESSING` | Inventory committed; **order split per seller** |
| `PAID` | One/more items out of stock at commit | `ON_HOLD` → per-item `CANCELLED` | Partial refund for unavailable items; rest proceeds |
| `AUTO_PROCESSING` | Engine notifies sellers | `AWAITING_SELLER_CONFIRMATION` | Each seller gets the items they must fulfil |
| `AWAITING_SELLER_CONFIRMATION` | Seller taps **"Package Ready"** (per item) | `READY_FOR_PICKUP` | Pickup task created |
| `AWAITING_SELLER_CONFIRMATION` | Seller flags item unavailable | item `CANCELLED` | Refund for that item; stock corrected; incident logged |
| `AWAITING_SELLER_CONFIRMATION` | Seller no-response past SLA | `ON_HOLD` | Admin alerted; auto-cancel per policy |
| `READY_FOR_PICKUP` | Engine assigns rider | `RIDER_ASSIGNED` | Rider notified; seller sees rider |
| `RIDER_ASSIGNED` | Rider marks **Collected** | `PICKED_UP` | Seller sees PICKED_UP |
| `PICKED_UP` | Rider marks **At Warehouse** | `AT_WAREHOUSE` | Enters warehouse pipeline |
| `AT_WAREHOUSE` | Operator confirms receipt | `AT_WAREHOUSE` (confirmed) | Enters sorting queue |
| `AT_WAREHOUSE` | Operator sorts into batch | `SORTED` | Added to a directional dispatch batch |
| `SORTED` | Operator dispatches batch to delivery rider | `OUT_FOR_DELIVERY` | Buyer notified; **live tracking enabled** |
| `OUT_FOR_DELIVERY` | Rider captures POD, marks Delivered | `DELIVERED` | Payout accrues; buyer prompted to review |
| `OUT_FOR_DELIVERY` | Delivery attempt fails | `FAILED_DELIVERY` | Reason logged; parcel returns to warehouse; buyer+admin notified |
| `FAILED_DELIVERY` | Reschedule per policy | `SORTED`/`OUT_FOR_DELIVERY` | Re-batched |
| `FAILED_DELIVERY` | Max attempts reached | `ON_HOLD` → returns flow | Admin decides disposition |
| `DELIVERED` | Buyer requests return (within window) | `RETURN_REQUESTED` | Admin review queue |
| `RETURN_REQUESTED` | Admin approves | `RETURNED` (after intake) → `REFUNDED`/`PARTIALLY_REFUNDED` | Return logistics; refund processed |
| `RETURN_REQUESTED` | Admin rejects | back to `DELIVERED` | Buyer notified with reason |
| any (admin) | Manual override / intervention | target state | Audit-logged with actor + reason |

### 8.3 Inventory reservation model
- On order placement, stock is **reserved** (soft hold) with a **TTL**; capture confirms the reservation; failure/timeout releases it.
- Commitment (hard decrement) happens at `AUTO_PROCESSING` and is **concurrency-safe** (atomic decrement / row lock in live; guarded mutation in mock).
- Low-stock thresholds trigger seller alerts.

### 8.4 Key automated engine behaviours
1. Paid + in stock → auto-advance to processing and **notify sellers** (no manual admin step).
2. Order **split per seller** so each seller fulfils only their items; rider/warehouse legs operate per parcel.
3. Seller confirms ready → **auto-create pickup task** + notify rider.
4. Rider at warehouse → parcel enters warehouse pipeline.
5. Warehouse dispatch → notify buyer "out for delivery", enable live tracking.
6. Delivery confirmed → **release payout accrual**, prompt review.
7. Stock unavailable / payment failed / reservation expired → automatic cancellation/refund path.
8. Delivery SLA breaches / aged parcels → escalation alerts to admin.

### 8.5 System-level flows (previously missing — now specified)

**Flow G — Payment webhook reconciliation**
1. Buyer pays (esp. Airtel Money) → local `Payment` set `pending/authorised`.
2. Provider processes asynchronously → sends webhook.
3. Engine verifies webhook signature → matches `txn_ref` → updates `Payment` to `captured`/`failed` (idempotent).
4. On `captured` → order advances `PAID`; on `failed`/timeout → reservation released, order `CANCELLED`.
5. Reconciliation job re-checks any `pending` payments older than threshold.

**Flow H — Notification fan-out**
1. Engine emits a domain event (e.g. `ORDER_OUT_FOR_DELIVERY`).
2. Notification service resolves recipients + their language + channel preferences.
3. Renders localized templates (fr/en) → dispatches push/in-app/email/SMS as applicable.
4. Records in-app notifications with read/unread; logs delivery.

**Flow I — Inventory reservation expiry / auto-cancel**
1. Order placed → reservation created with TTL.
2. Payment not captured before TTL → scheduler fires.
3. Reservation released; stock restored; order `CANCELLED`; buyer notified; cart preserved.

**Flow J — FX rate update (dual currency)**
1. Admin opens **Platform Settings → Currency**.
2. Updates USD→CDF rate (manual entry; **[ASSUMPTION]** manual in v1, feed-based optional later).
3. New rate stamped with effective timestamp; CDF displays recompute platform-wide.
4. Change audit-logged.

**Flow K — Order splitting fan-out (multi-seller)**
1. Buyer checks out one cart containing items from sellers A, B, C.
2. On `AUTO_PROCESSING`, engine creates one **fulfilment group per seller** under the same Order.
3. Each seller is notified only of their items; each item gets its own pickup → warehouse → dispatch → delivery lifecycle.
4. Buyer sees a **single order** with per-item/per-parcel statuses; the headline status is derived (§8.1).

---

# PART C — MODULE SPECIFICATIONS

Every module below works fully in **Mocked Mode** and **Live Mode** and is **bilingual (FR/EN)**. Flow lists are exhaustive: each module's previously-missing flows are now included and labelled.

## 9. Module 1 — Customer Marketplace (Mobile · Flutter · Android & iOS)

### 9.1 Features

**Discovery & Browsing**
- Home feed: featured stores, promotions/banners, categories, recommended & trending products, recently viewed.
- Browse by category / sub-category (multi-level).
- Browse by store (storefront page: banner, branding, rating, product grid, follow/save store).
- **Search** with autocomplete & suggestions; **filters** (category, price range, store, rating, availability, has-discount); **sorting** (relevance, price asc/desc, newest, popularity, rating).
- No-results state with suggestions; recent searches; clear-filters.
- Product detail: image gallery, variant selectors (size/colour/etc.), USD+CDF price, compare-at price, stock availability, description, specifications, seller info & rating, delivery estimate to selected zone, ratings & reviews (with photos), "more from this seller", related products.

**Cart & Checkout**
- Add to cart across **multiple sellers** in a single cart; per-seller grouping shown.
- Cart management: quantity changes, remove, save-for-later (→ wishlist), per-seller subtotals + grand total (USD+CDF).
- **Promo code** entry with full feedback (valid / invalid / expired / min-order-not-met / usage-limit-reached / scope-mismatch).
- Checkout: choose/enter delivery address (map pin), choose payment (Stripe card / Airtel Money), order note, review summary, place order.
- **Real-time stock re-check** at checkout (order proceeds only if in stock); price-change guard.

**Accounts & Profile**
- Register/login (email or phone + OTP), email verification, **forgot/reset password**.
- Profile: name, contact, avatar, **language preference (FR/EN)**, change password, notification preferences.
- **Address book**: multiple saved addresses with map pin, labels, set default, edit/delete.
- Order history with status & details; **reorder**; download/view receipt.

**Order Tracking**
- Live status per order reflecting the state machine; **per-parcel** statuses for multi-seller orders.
- Map-based live tracking on the final leg (rider location + ETA).
- Push + in-app notifications at each status change.

**Post-Purchase**
- Reviews & ratings (only after delivery) with optional photos; edit own review.
- Return/refund request (item selection, reason, optional photo); refund status tracking.
- Dispute raising and messaging.

**Support & Misc**
- In-app notification centre (read/unread).
- Help / contact / FAQ; dispute channel.
- **Wishlist / saved items** (save, view, move to cart, remove).
- Follow stores; follow-feed of followed stores' new products/promos.
- Language switcher; demo-data badge in mock mode (§2.9).

### 9.2 Customer Flows (complete)

**Flow A — Guest browsing → registration → first purchase**
1. Open app → browse as **guest** (full catalogue, search, product detail, add-to-cart allowed).
2. On checkout (or first protected action) → prompted to register/login.
3. Enter phone (+243) → receive OTP (Twilio live / in-response mock) → verify. *(Email path: verify via link.)*
4. Add delivery address (map pin, commune, city).
5. Checkout → choose payment (Stripe / Airtel Money) → pay.
6. Engine checks stock; if available → `AUTO_PROCESSING`; sellers notified.
7. Confirmation screen + push; guest cart is migrated to the new account.

**Flow B — Browse → multi-seller order → tracking**
1. Search/filter/sort → open products from **different sellers** → add to one cart.
2. Cart shows per-seller groups + combined totals (USD+CDF).
3. Checkout → pay → order confirmed; engine **splits per seller** (§8.5 Flow K).
4. Track a **single order** with **per-parcel** statuses.
5. On "Out for delivery" → live rider map + ETA per parcel.
6. Receive each parcel → parcel `DELIVERED`; when all delivered → order `DELIVERED` → review prompt.

**Flow C — Email verification (NEW)**
1. After email registration → "verify your email" state; verification email sent (both languages available).
2. Buyer taps link → token validated → account `active`.
3. Resend with cooldown; unverified accounts limited until verified.

**Flow D — Forgot / reset password (NEW)**
1. "Forgot password" → enter email or phone.
2. Receive reset link (email) or OTP (SMS).
3. Validate → set new password → all existing sessions invalidated (forced re-login).
4. Confirmation + security notification.

**Flow E — Address book management (NEW)**
1. Profile → Addresses → add new (label, recipient, phone, city, commune, street, landmark, **map pin**, set default).
2. Edit/delete existing; default used pre-selected at checkout.
3. Validation: city ∈ {Kinshasa, Lubumbashi}; pin required.

**Flow F — Search, filter & no-results (NEW, detailed)**
1. Tap search → autocomplete suggestions + recent searches.
2. Submit query → results with filter/sort controls.
3. Apply filters (category/price/store/rating/availability/discount) → results update; active filters shown as chips.
4. **No results** → friendly empty state + suggestions + "clear filters".

**Flow G — Wishlist (NEW)**
1. On product/detail → "Add to wishlist".
2. Wishlist screen → view saved items (with current price/stock).
3. "Move to cart" (respects stock) or remove.

**Flow H — Promo code at checkout (NEW, all branches)**
1. Enter code in cart/checkout.
2. Engine validates: active window, usage & per-user limits, min-order, scope (all/category/seller).
3. **Valid** → discount applied, totals update (USD+CDF). **Invalid/expired/limit/min/scope** → specific localized message; order total unchanged.
4. Code recorded against the order on placement; redemption counted.

**Flow I — Payment failure / retry (expanded)**
1. Checkout → payment fails (declined card / Airtel timeout).
2. Order held `PENDING_PAYMENT`; **stock reserved but not committed**.
3. Retry same/alternate method; on success → proceeds.
4. On abandonment → reservation TTL expires (§8.5 Flow I) → `CANCELLED`, cart preserved.

**Flow J — Buyer-initiated cancellation (NEW)**
1. Buyer opens an order **before pickup** (`PAID`/`AUTO_PROCESSING`/`AWAITING_SELLER_CONFIRMATION`).
2. Requests cancellation (whole order or specific seller's items where allowed).
3. Engine cancels eligible items → refund initiated → stock restored → seller notified.
4. After pickup, cancellation is not allowed; buyer is directed to the **returns** flow.

**Flow K — Return / refund request (expanded)**
1. Open delivered order → "Request return" (within the returns window; rules per §21/§22).
2. Select item(s), reason (defective/wrong item/not as described/other), optional photo, description.
3. Submit → `RETURN_REQUESTED`; admin review queue.
4. Admin approves → return logistics arranged → parcel returns to warehouse → `RETURNED`.
5. Refund processed (Stripe reversal / Airtel refund) → `REFUNDED`/`PARTIALLY_REFUNDED`; buyer notified.
6. Admin rejects → reason shown; order returns to `DELIVERED`.

**Flow L — Partial delivery experience (NEW)**
1. Multi-seller order; seller A's parcel delivered, seller B's still out, seller C's item was cancelled (out of stock).
2. Buyer sees: A `DELIVERED`, B `OUT_FOR_DELIVERY`, C `CANCELLED + refunded`.
3. Review prompt appears per delivered parcel; refund status visible for C.

**Flow M — Reorder (NEW)**
1. Order history → "Reorder".
2. Items re-added to cart (stock/price re-validated; unavailable items flagged).
3. Proceed to normal checkout.

**Flow N — Review submit & edit (NEW)**
1. After delivery → prompted to review delivered item(s).
2. Rating (1–5), title, comment, optional photo → submit.
3. Edit own review later; reviews feed product rating aggregate.

**Flow O — Notification centre interaction (NEW)**
1. Receive push/in-app on status changes, promos, payout-of-refund, dispute updates.
2. Open notification centre → read/unread → deep-link to the relevant order/product.

**Flow P — Language switch (NEW)**
1. Profile (or onboarding) → choose FR/EN.
2. Entire app surface re-renders in the chosen language; dates/currency reformat.
3. Preference saved locally + to profile (follows the user to other devices).

**Flow Q — Session expiry / re-auth (NEW)**
1. Access token expires → client silently refreshes.
2. If refresh token is invalid/expired (or admin suspended the account) → graceful re-login prompt with reason.

**Flow R — Account deletion / data request (NEW, privacy)**
1. Profile → "Delete my account / request my data".
2. Confirmation → account soft-deleted (recoverable per policy) or data export prepared.
3. Open orders block deletion until resolved; confirmation sent.

---

## 10. Module 2 — Seller Portal (Web · React.js)

### 10.1 Features

**Onboarding & Storefront**
- Seller registration & **KYC** submission (business name, owner, contact, business type, National ID / RCCM, ID & business documents, payout details).
- **Pending-approval** state until admin verifies; **rejection with reason + resubmission**.
- Storefront customisation: store name, slug/handle, logo, banner, tagline, **bilingual description (FR/EN)**, theme accent, product layout, social links. *(No custom domains — storefronts live under the Somba&Teka marketplace.)*
- **Store preview** (as customers see it) → **publish** to go live.

**Product & Inventory Management**
- Create / edit / archive products; **bilingual** title & description (FR/EN, optional second language per §3.2).
- Attributes: category/sub-category, images (gallery), base price, compare-at price, SKU, barcode, tags, weight, status (active/draft/archived).
- **Variants**: option names + values (Size/Colour), per-variant price/stock/SKU.
- Stock management per product/variant; **low-stock threshold + alerts**.
- **Bulk actions** (activate/deactivate, price update) and **bulk CSV import** with validation preview & error report.

**Order Management**
- Incoming orders queue (only this seller's items), filters by status.
- Order detail: items + variants, quantity, **buyer delivery zone** (not full PII beyond what's needed), status.
- **Confirm "Package Ready for Pickup"** — the key action triggering rider assignment (per item).
- **Partial handling**: confirm available items, **flag unavailable** item(s) with reason → refund path for those.
- Order history & per-order timeline (seller-visible portion).

**Finance & Analytics**
- Sales dashboard: revenue, orders, units, top products, conversion (where available), trend by period.
- **Payout ledger**: available vs pending balance, platform fee deducted, payout status.
- **Payout request** → admin approval → paid (full lifecycle, §10.2 Flow F).
- Period-based reports (export).

**Account & Notifications**
- Seller profile & settings; **language preference (FR/EN)**.
- Notification centre (new orders, payouts, admin messages, low-stock).
- Support / dispute channel with admin; **dispute response**.

### 10.2 Seller Flows (complete)

**Flow A — Onboarding & KYC (expanded)**
1. Register as seller → submit business details & documents.
2. Account `PENDING` → admin reviews.
3. **Approved** → access portal → set up storefront (branding, bilingual description) → **preview** → **publish**.
4. **Rejected** → reason shown → **resubmit** corrected documents (Flow A2).
5. Add first products with stock → store live.

**Flow A2 — KYC resubmission (NEW)**
1. Seller sees rejection reason.
2. Updates/uploads corrected documents.
3. Re-enters approval queue → admin re-reviews.

**Flow B — Order fulfilment (core loop, expanded)**
1. Order arrives → seller notified (push + in-app).
2. Open order → verify items & stock.
3. Pick/pack physically.
4. Tap **"Package Ready for Pickup"** (per item) → item `READY_FOR_PICKUP`.
5. Engine queues a **pickup task**; seller sees assigned rider + status.
6. Rider collects → seller sees `PICKED_UP`.

**Flow C — Partial order: some available, some not (NEW)**
1. Multi-item order; one item is genuinely unavailable.
2. Seller **confirms** the available items (→ ready) and **flags** the unavailable one with reason.
3. Flagged item → `CANCELLED` → buyer refunded for it; stock corrected; incident logged.
4. The rest proceeds through fulfilment normally.

**Flow D — Inventory update / restock (expanded)**
1. Seller edits product/variant stock (restock or correction).
2. Availability updates across marketplace in real time.
3. Low-stock threshold breach → seller alerted (in-app + optional push/email).

**Flow E — Bulk CSV import (NEW, with errors)**
1. Seller uploads CSV → **column mapping** step.
2. System validates rows → **preview** with per-row errors (missing fields, bad category, invalid price).
3. Seller fixes & re-uploads, or imports valid rows only.
4. Imported products created (draft by default) for review before activating.

**Flow F — Payout lifecycle (NEW, full)**
1. Completed deliveries accrue earnings → **available balance** after any clearance period.
2. Platform fee/commission deducted automatically (per seller's rate).
3. Seller **requests payout** (amount ≤ available, valid payout method).
4. Request enters admin **payout approval** queue (§13 Flow E).
5. Admin approves → payout processed → status `paid`; seller notified. (Reject → reason, funds remain available.)

**Flow G — Dispute response (NEW)**
1. Buyer raises a dispute on a seller's item → seller notified.
2. Seller opens dispute → reviews details → responds with explanation/evidence.
3. Admin arbitrates (§13 Flow B) → outcome applied (refund/partial/reject) → seller notified.

**Flow H — Bilingual product authoring (NEW)**
1. Add/edit product → enter title & description in **FR** and/or **EN**.
2. If only one language entered → marketplace shows it with an "original language" indicator in the other locale.
3. Categories/tags are selected from admin-managed bilingual lists (auto-localized).

**Flow I — Storefront preview & publish (NEW)**
1. Seller customises branding (logo, banner, bilingual description, accent, layout).
2. **Preview** renders the storefront as buyers will see it (in both languages).
3. **Publish** → storefront live; subsequent edits can be previewed before re-publishing.

---

## 11. Module 3 — Rider / Delivery App (Mobile · Flutter · Android & iOS)

Handles **two leg types**: (a) **pickup** seller → warehouse, and (b) **delivery** warehouse → customer.

### 11.1 Features

**Account & Availability**
- Rider **first login** with admin-issued credentials → set password.
- **Online/offline** (available/unavailable) toggle.
- Profile: vehicle type, plate, contact, assigned zone; **language preference (FR/EN)**.

**Task & Assignment**
- Assigned tasks list (pickups & deliveries), grouped/sequenced.
- Task detail: addresses, contact, parcel info, sequence number, type (pickup/delivery).
- **Accept / acknowledge** assignment; decline-with-reason (per policy).

**Navigation & Execution**
- In-app **map navigation** to seller (pickup) → warehouse (drop), then warehouse → each customer.
- Step-by-step status updates: `Collected → At warehouse → Out for delivery → Delivered`.
- **Proof of delivery**: OTP confirmation (preferred) / photo / signature; recipient name & notes.
- **Failed-delivery handling**: mark attempt, reason, optional photo, reschedule.

**Communication & Notifications**
- Push for new assignments and changes.
- **Tap-to-call** buyer/seller.
- In-app notification centre.

**History & Performance**
- Completed tasks history.
- Daily/period delivery summary.
- **Earnings/commission**: per-delivery earnings, daily/period totals, payout status.

### 11.2 Rider Flows (complete)

**Flow A — First login & provisioning (NEW)**
1. Admin creates rider (zone, vehicle) → credentials issued.
2. Rider logs in → sets password → completes profile.
3. Becomes eligible for assignments once **online**.

**Flow B — Availability management (expanded)**
1. Toggle **online** at shift start → eligible for tasks.
2. Toggle **offline** at shift end → no new tasks assigned (in-flight tasks must be completed).

**Flow C — Pickup leg (Seller → Warehouse) (expanded)**
1. Seller confirms package ready → engine assigns pickup → rider notified.
2. Open task → **accept** → navigate to seller.
3. Collect parcel → mark **"Collected"** (`PICKED_UP`).
4. Navigate to central warehouse.
5. Hand over → mark **"At Warehouse"** (`AT_WAREHOUSE`).

**Flow D — Delivery leg (Warehouse → Customer) (expanded)**
1. Warehouse dispatches a **sorted batch** by direction → delivery rider assigned.
2. Rider sees **route/sequence** of stops (ordered).
3. Navigate to each customer in sequence.
4. On arrival → capture **proof of delivery** (OTP/photo/signature).
5. Mark **"Delivered"** (`DELIVERED`) → buyer notified; advance to next stop.

**Flow E — Batch acceptance & sequencing (NEW)**
1. Rider receives a delivery batch (multiple parcels, one direction).
2. App presents an ordered stop list (sequence assigned by warehouse/route logic).
3. Rider works the sequence; completing each stop advances the list; remaining stops re-estimate ETAs.

**Flow F — Failed delivery + reschedule (expanded)**
1. Customer unavailable / wrong address / refused.
2. Rider marks attempt **failed** + reason (+ optional photo).
3. Per policy: parcel returns to warehouse or is rescheduled → order `FAILED_DELIVERY` (or re-batched).
4. Buyer + admin notified; attempts counter increments; max attempts → returns flow.

**Flow G — Communication (NEW)**
1. From a task, **tap-to-call** the buyer (delivery) or seller (pickup).
2. In-app notifications for changes (re-route, cancellation, address update).

**Flow H — Earnings view (NEW)**
1. Rider opens **Earnings** → today's total, period total, per-delivery breakdown.
2. Payout status per period; history retained.

---

## 12. Module 4 — Warehouse & Dispatch Console (Web · React.js)

Central workspace where parcels are received, sorted by destination, and dispatched.

### 12.1 Features

**Inbound Receiving**
- Incoming parcels list (en route from pickup riders).
- **Scan/confirm** parcel received; match parcel ↔ order.
- **Exception handling**: damaged, mismatched, missing → logged & routed.

**Sorting & Consolidation**
- Group parcels by **destination / direction / zone**.
- Create **dispatch batches** per direction.
- View parcels awaiting dispatch; per-order location in the pipeline.

**Dispatch & Rider Assignment**
- Assign a dispatch batch to a **delivery rider**; set/auto-suggest **stop sequence**.
- Confirm hand-off (`OUT_FOR_DELIVERY`); track which batch is with which rider.

**Monitoring & Returns**
- Warehouse flow dashboard: received / sorted / dispatched / pending counts.
- **Returns intake** (failed deliveries / customer returns) with disposition.
- **Aged/stuck parcel** alerts; reconciliation (expected vs received).

**Notifications**
- Alerts for incoming parcels, stuck/aged parcels, returns.
- **Language preference (FR/EN)** for operators.

### 12.2 Warehouse Operator Flows (complete)

**Flow A — Receive inbound parcel (expanded, with exceptions)**
1. Pickup rider arrives with parcel(s).
2. Operator **scans/confirms** receipt → `AT_WAREHOUSE` confirmed → enters sorting queue.
3. **Exception branches:** *Damaged* → log condition + photo → route to admin/returns; *Mismatch* (parcel ≠ order) → flag → hold for resolution; *Missing* (expected but not arrived) → flag → notify admin + pickup rider.

**Flow B — Sort & dispatch (expanded)**
1. Group received parcels by **destination/direction**.
2. Build a **dispatch batch** for a direction.
3. Assign batch to an available **delivery rider**; set stop **sequence**.
4. Confirm hand-off → parcels `OUT_FOR_DELIVERY`.
5. Rider departs with the batch; buyers notified + live tracking enabled.

**Flow C — Returns intake & disposition (expanded)**
1. Failed-delivery or customer-return parcels arrive back.
2. Operator **logs** them into returns (link to order + reason).
3. Choose **disposition**: re-dispatch / return-to-seller / dispose (per admin policy).
4. Status updated; relevant parties notified.

**Flow D — Aged/stuck parcel handling (NEW)**
1. Dashboard flags parcels exceeding dwell-time thresholds at any pipeline stage.
2. Operator investigates → re-sorts, re-assigns, or escalates to admin.
3. Resolution recorded.

**Flow E — Reconciliation (NEW)**
1. Operator reviews **expected vs received** for inbound (from pickups) and dispatched vs delivered for outbound.
2. Discrepancies flagged and escalated; counts reconciled per shift.

**Flow F — Shift monitoring (NEW)**
1. Operator monitors live counts (received/sorted/dispatched/pending/returns).
2. Drills into any order's warehouse-pipeline position.

---

## 13. Module 5 — Super Admin Dashboard (Web · React.js)

The control centre for the whole platform (Super Admin + scoped Sub-Admins).

### 13.1 Features

**User & Role Management**
- **Sellers**: view, approve/reject/request-more-docs (KYC), suspend, ban, set commission override.
- **Buyers**: view, suspend, ban, view order history.
- **Riders**: create/approve accounts, assign zones, suspend.
- **Warehouse staff & Sub-Admins**: create with **scoped permissions** (per-capability toggles).

**Order & Fulfilment Oversight**
- Global order list (all sellers) with filters & search.
- Full order **timeline** (state machine, per-item where split).
- **Manual status override / intervention** (audit-logged).
- Platform-wide warehouse flow & rider activity monitoring.

**Returns & Disputes**
- Returns queue: review, approve/reject/partial, track resolution.
- Dispute management between buyers & sellers (arbitration).
- **Refund authorisation** (Stripe / Airtel Money).

**Payments & Finance**
- Payment overview (Stripe + Airtel Money) + reconciliation.
- **Seller payout approval** & management.
- Platform **fee/commission** configuration (default + per-seller override).
- Financial reports.

**Catalogue & Platform Controls**
- **Category management** (create/edit categories & sub-categories; bilingual names; icon; order).
- **Promo/discount management** (create/edit/deactivate; type, value, min-order, usage & per-user limits, validity window, scope; bilingual labels).
- **Content/banner management** (bilingual; scheduling; positions).
- **Platform settings**: fees, **delivery zones**, languages, **currency display (USD+CDF)**, **FX rate**, payout schedule, tax.

**Analytics**
- Platform KPIs: GMV, orders, active sellers/buyers/riders, delivery performance, returns rate, AOV.
- Trend reports by period and **by city (Kinshasa / Lubumbashi)**.

**Audit, Security & Ops**
- Audit log of sensitive actions (with before/after).
- Role/permission configuration.
- **Data-mode visibility**: dashboard surfaces current mode (mock/live) via `/config`; mode change is an env/devops action (§13.2 Flow G).

### 13.2 Super Admin Flows (complete)

**Flow A — Seller approval (expanded)**
1. New seller KYC → appears in approval queue.
2. Admin reviews documents.
3. **Approve** → seller activated; **Reject** → reason (seller can resubmit, Flow A2 in §10); **Request more docs** → seller notified to supply specifics.
4. Optional commission override set at approval.

**Flow B — Dispute / return resolution (expanded)**
1. Buyer return/dispute lands in queue.
2. Admin reviews order timeline, evidence, both parties' inputs.
3. Decision: **approve return + refund**, **reject**, or **partial**.
4. Refund **authorised** (Stripe/Airtel) → `REFUNDED`/`PARTIALLY_REFUNDED` → parties notified.

**Flow C — Rider & warehouse-staff provisioning (expanded)**
1. Admin creates rider/warehouse-staff account.
2. Assigns role, **zone**, permissions.
3. Credentials issued → user first-login (sets password).

**Flow D — Sub-Admin creation & permission scoping (NEW)**
1. Super Admin creates a Sub-Admin.
2. Toggles **per-capability permissions** (e.g. may approve KYC + resolve disputes, but not configure settings).
3. Sub-Admin logs in with exactly the granted scope; actions audit-logged.

**Flow E — Seller payout approval (NEW)**
1. Seller payout request appears in finance queue.
2. Admin reviews seller balance, fees, payout method.
3. **Approve** → payout processed → `paid`; **Reject** → reason; either way seller notified; action audit-logged.

**Flow F — Suspension / ban (NEW)**
1. Admin selects a buyer/seller/rider.
2. Chooses **suspend** (temporary, reversible) or **ban** (per policy).
3. Account state updated; sessions invalidated; affected listings/tasks handled (e.g. seller's products hidden); user notified with reason; audit-logged.

**Flow G — Data-mode switch (NEW, ops)**
1. Mode is controlled by backend config (`DATA_SOURCE_MODE`, §2.2).
2. Ops/Super-Admin changes the flag (and runs migrations/seed for live) → restart API.
3. `/config` reflects the new mode; clients show/hide the demo badge accordingly. *(No client rebuild; clients are unaware beyond the badge.)*

**Flow H — Promo code lifecycle (NEW)**
1. Admin creates a promo (code, type %/fixed, value, min-order, usage & per-user limits, window, scope, bilingual label, active toggle).
2. Edit or **deactivate** anytime; redemptions tracked.
3. Buyers redeem at checkout (§9.2 Flow H); limits enforced server-side.

**Flow I — Category / banner / content management (NEW)**
1. Admin creates/edits categories (bilingual name, parent, icon, order) and banners (bilingual, link target, position, schedule, active).
2. Changes propagate to the marketplace; audit-logged.

**Flow J — Platform configuration & commission (NEW)**
1. Admin sets default commission %, per-seller overrides, delivery zones, languages, currency display, FX rate (§8.5 Flow J), payout schedule, tax.
2. Changes propagate platform-wide; audit-logged.

**Flow K — Manual order intervention / override (NEW)**
1. Admin opens any order → views full timeline.
2. Applies a manual state override or correction (e.g. force-cancel a stuck order, re-trigger a notification, re-issue a refund).
3. Reason recorded; action audit-logged.

**Flow L — Analytics & audit review (NEW)**
1. Admin reviews KPI dashboards filtered by period/city.
2. Reviews audit log; filters by actor/action/entity; inspects before/after snapshots.

---

## 14. Module 6 — Backend API & Order-Processing Engine (Node.js + Express + MySQL)

The shared server powering all five front-end products. **Dual-mode** (§2) and **bilingual-aware** (§3) by design.

### 14.1 Responsibilities
- **REST API** with RBAC for all roles; consistent response/error envelope; idempotency keys; pagination/filtering/sorting conventions.
- **Order-processing engine**: on payment success, auto-verify stock, **split per seller**, advance through the state machine; atomic inventory commit; reservation TTL handling.
- **Fulfilment orchestration**: drive the state machine, create pickup tasks on seller confirmation, route to warehouse, manage dispatch batches & delivery.
- **Payment service**: Stripe + Airtel Money, webhooks, refunds, reconciliation, idempotency.
- **Inventory service**: real-time stock; concurrency-safe reservation & commit.
- **Notification service**: FCM push, email, in-app, SMS; **bilingual templates**; event fan-out.
- **Geolocation/routing service**: rider navigation, ETA, live tracking; stop sequencing.
- **Auth service**: JWT issuance/refresh, RBAC, OTP, password reset, account states.
- **Payout/commission engine**: compute seller earnings & fees; payout request → approval → paid lifecycle; rider earnings accrual.
- **i18n service**: serves localized content (categories/banners/CMS), renders localized comms, resolves status/reason codes → labels.
- **Reporting/analytics aggregation** for all dashboards (by period, by city).
- **Audit logging** with before/after snapshots.
- **Config/health**: `/config` reports `{ mode, profile, version }` (§2.9).

### 14.2 Mode-aware architecture (restated)
- **Repository Factory** is the only mode-aware layer (§2.3). Services/controllers are identical in both modes.
- **Integration Factory** selects Mock vs Real adapters for Stripe/Airtel/FCM/Twilio/Maps/Email (§2.7).
- **Seed symmetry**: `/mock-data` seeds both the mock store and MySQL (§2.8).
- **Parity gate**: every endpoint implements both repositories; a parity suite asserts identical contracts (§2.10, §19).

### 14.3 Key automated behaviours (engine)
(See §8.4 and §8.5 for the canonical list and system flows.) Summary: auto-process on paid+in-stock; per-seller split; auto-create pickup task on "ready"; warehouse pipeline on "at warehouse"; live tracking on dispatch; payout accrual on delivery; auto-cancel/refund on stock/payment/TTL failures; SLA/aged-parcel escalations.

---

# PART D — REFERENCE & DELIVERY

## 15. End-to-End Master Flows

### 15.1 Master Flow 1 — Canonical single-seller order (the full chain)
1. **Buyer** (Customer App) browses, adds an item, checks out, pays via **Stripe/Airtel Money**.
2. **Engine** confirms payment → checks stock → if available, **auto-processes** and **notifies the seller** (no manual admin step).
3. **Seller** (Portal) picks/packs → taps **"Package Ready for Pickup."**
4. **Engine** assigns a **pickup rider** → rider notified.
5. **Rider** (App) navigates to seller → **Collected** → navigates to **central warehouse** → **At Warehouse**.
6. **Warehouse operator** (Console) receives → **sorts by destination** → builds dispatch batch → assigns a **delivery rider** + sequence.
7. **Delivery rider** takes the batch → navigates to buyer → **buyer tracks live on map**.
8. Rider captures **proof of delivery** → **Delivered**.
9. **Engine** finalises: buyer prompted to review, **seller payout** accrues, **admin** sees completion in analytics.
10. Any failure (stock/payment/delivery) → branch into **cancellation / return / refund**, overseen by **Super Admin**.

### 15.2 Master Flow 2 — Multi-seller order with split fulfilment (NEW, detailed)
1. Buyer's single cart contains items from **Seller A, B, C**; one checkout, one payment.
2. Engine captures payment → `PAID` → commits stock → **splits the order into per-seller fulfilment groups** under one Order ID (§8.5 Flow K).
3. **Seller A** confirms ready quickly; **Seller B** confirms later; **Seller C** flags item **unavailable**.
4. Seller C's item → `CANCELLED` → **partial refund** to buyer; A's and B's items proceed independently.
5. Each item runs its **own** pickup → warehouse → sort → dispatch → delivery cycle (possibly different riders, different batches).
6. Buyer sees **one order** with **per-parcel** statuses; headline status derived (§8.1). Reviews/refund visible per parcel.
7. Payout accrues to A and B per delivered item; C accrues nothing.

### 15.3 Master Flow 3 — Failed delivery → reschedule → success (NEW)
1. Parcel `OUT_FOR_DELIVERY`; customer unavailable → rider marks **failed** + reason.
2. Parcel returns to warehouse → `FAILED_DELIVERY`; buyer + admin notified.
3. Warehouse re-intakes → **re-dispatch** in a later batch (attempts counter increments).
4. Second attempt succeeds → POD captured → `DELIVERED` → payout accrues.
5. If max attempts reached → `ON_HOLD` → admin decides disposition (return-to-seller / refund).

### 15.4 Master Flow 4 — Return → refund (NEW)
1. Delivered order → buyer requests return within window → `RETURN_REQUESTED`.
2. Admin reviews evidence → **approves** (full or partial).
3. Return logistics arranged → parcel back at warehouse → `RETURNED`.
4. Refund authorised (Stripe/Airtel) → `REFUNDED`/`PARTIALLY_REFUNDED`; seller payout adjusted; parties notified.

### 15.5 Master Flow 5 — Payment failure → reservation expiry → cart preserved (NEW)
1. Checkout → payment fails/abandoned → order `PENDING_PAYMENT`, stock **reserved** not committed.
2. Reservation TTL expires (§8.5 Flow I) → stock released → order `CANCELLED`.
3. Buyer's cart preserved for a later retry.

---

## 16. Field Specifications (per screen / form)

**Field types:** `text`, `email`, `tel`, `password`, `number`, `decimal`, `select`, `multiselect`, `toggle`, `date`, `datetime`, `file`, `image`, `geo` (lat/long pin), `rich-text`, `enum`, `currency`, `readonly`, `action`.
**Validation conventions:** required vs optional marked per field; phone `+243` format; email RFC-valid; currency ≥ 0 with 2 decimals; image type/size limits; all labels & errors **bilingual** (FR/EN); enums stored as codes, displayed as localized labels.

### 16.1 Customer Marketplace (Mobile)

**Register / Login** — Full name `text` (req), Phone `tel` +243 (req), Email `email` (opt), Password `password` (req, strength rule), Confirm password `password` (req), Referral code `text` (opt), Accept terms `toggle` (req).
**OTP Verification** — OTP `number` 6-digit (req), Resend timer `readonly`, Phone `readonly`.
**Forgot/Reset Password** — Identifier `email`/`tel` (req), Reset token/OTP `text`/`number` (req), New password `password` (req), Confirm `password` (req).
**Profile** — Avatar `image`, Full name `text`, Phone `tel`, Email `email`, **Preferred language `select` (Français default / English)**, Notification prefs `toggle`s, Change password (current/new/confirm) `password`.
**Address (book entry)** — Label `text` (Maison/Bureau/…), Recipient `text` (req), Phone `tel` (req), City `select` (Kinshasa/Lubumbashi, req), Commune/Quartier `text` (req), Street/Avenue `text` (req), Landmark `text` (opt), **Map pin `geo` (req)**, Set default `toggle`.
**Product Detail** — Title `readonly`, Gallery `readonly`, Price USD/CDF `readonly`, Compare-at `readonly`, Variant Size `select`, Variant Colour `select`, Quantity `number` (≥1, ≤stock), Stock status `readonly`, Delivery estimate `readonly`, Seller `readonly`, Rating `readonly`, Reviews `readonly`, Add to cart / Buy now / Add to wishlist `action`.
**Cart** — per item: Product/Variant/Unit price `readonly`, Quantity `number`, Line total `readonly`, Remove/Save-for-later `action`. Cart: Subtotal `readonly`, **Promo code `text`**, Discount `readonly`, Delivery fee `readonly`, Grand total USD/CDF `readonly`.
**Checkout** — Delivery address `select`/add-new, Payment method `enum` (Stripe card / Airtel Money), Card number/expiry/CVC `text` (Stripe element — not stored), Airtel Money number `tel`, Promo `text`, Order note `text` (opt), Summary `readonly`, Place order `action`.
**Order Tracking** — Order ID `readonly`, **Per-parcel status timeline `readonly`** (enum), Rider name+phone `readonly`, Live map `geo`, ETA `readonly`, Items `readonly`, Address `readonly`.
**Return Request** — Order `readonly`, Item(s) `multiselect`, Reason `select` (defective/wrong item/not as described/other), Description `text`, Photo `image` (opt), Refund method `readonly`, Submit `action`.
**Review** — Rating `number` (1–5), Title `text`, Comment `text`, Photo `image` (opt), Edit `action`.
**Wishlist** — Items `readonly`, Move to cart / Remove `action`.

### 16.2 Seller Portal (Web)

**Seller Registration / KYC** — Business name `text` (req), Owner `text` (req), Email `email` (req), Phone `tel` (req), Password `password` (req), Business type `select` (req), National ID/RCCM `text` (req), ID document `file` (req), Business document `file` (req), City `select` (req), Address `text` (req), Payout details `text` (req), Accept terms `toggle` (req).
**Storefront** — Store name `text` (req), Slug `text` (req, unique), Logo `image`, Banner `image`, Tagline `text`, **Description `rich-text` (FR) + Description `rich-text` (EN)**, Accent colour `text`, Layout `select` (grid/list), Social links `text`.
**Add/Edit Product** — **Title FR `text` + Title EN `text`** (≥1 req), Category `select` (req), Sub-category `select`, **Description FR `rich-text` + Description EN `rich-text`**, Images `multiselect/image` (≥1 req), Base price `currency` (req), Compare-at `currency` (opt), SKU `text`, Barcode `text` (opt), Variants — option name `text` + values `multiselect` + per-variant price/stock/SKU, Stock `number` (req), Low-stock threshold `number`, Weight `decimal`, Status `enum` (active/draft/archived), Tags `multiselect`.
**Bulk Upload** — CSV `file` (req), Column mapping `select` per column, Validation preview `readonly`, Import `action`.
**Order Detail (Seller)** — Order ID `readonly`, Buyer zone `readonly`, Items+variants `readonly`, Quantity `readonly`, Status `enum`, **Confirm "Package Ready" `action`**, Flag unavailable + reason `select`, Assigned rider `readonly`.
**Payout/Finance** — Available `readonly`, Pending `readonly`, Platform fee `readonly`, Payout method `select`, Request amount `currency`, Payout history `readonly`.

### 16.3 Rider App (Mobile)

**Login** — Phone/ID `text` (req), Password `password` (req).
**Availability/Profile** — Online `toggle`, Vehicle type `select`, Plate `text`, Zone `select`, Phone `tel`, **Language `select` (FR/EN)**.
**Task Detail** — Task ID `readonly`, Type `enum` (pickup/delivery), Seller/Customer name+phone `readonly`, Address `readonly`+map `geo`, Parcel info `readonly`, Sequence # `readonly`, Accept/Acknowledge `action`, Status update `enum` (collected/at-warehouse/out-for-delivery/delivered), Navigate `action`, Call `action`.
**Proof of Delivery** — Delivery OTP `number`, Photo `image`, Signature `image`, Recipient `text`, Notes `text`.
**Failed Delivery** — Reason `select` (customer unavailable/wrong address/refused/other), Notes `text`, Photo `image` (opt), Reschedule `toggle`.
**Earnings** — Today `readonly`, Period total `readonly`, Per-delivery breakdown `readonly`, Payout status `readonly`.

### 16.4 Warehouse Console (Web)

**Inbound Receiving** — Parcel/Order ID `text` (scan), Rider `readonly`, Seller `readonly`, Condition `select` (ok/damaged/mismatch/missing), Photo `image` (opt), Receive `action`.
**Sorting & Dispatch** — Destination/direction `select`, Zone `select`, Parcels in batch `multiselect`, Assign rider `select`, Stop sequence `readonly`/editable, Confirm dispatch `action`.
**Returns Intake** — Order ID `text`, Return reason `readonly`, Disposition `select` (re-dispatch/return-to-seller/dispose), Notes `text`.

### 16.5 Super Admin Dashboard (Web)

**Seller Approval** — Business details `readonly`, Documents `readonly`, Decision `enum` (approve/reject/request-docs), Reason `text`, Commission override `decimal` (opt).
**User Management** — Name `readonly`, Contact `readonly`, Status `enum` (active/suspended/banned), Role `select`, Zone `select` (riders), Action `enum`.
**Sub-Admin** — Name `text`, Email `email`, **Permission toggles `multiselect`** (per capability), Active `toggle`.
**Order Oversight** — Order ID `readonly`, Seller `readonly`, Buyer `readonly`, Status `enum`, Timeline `readonly`, Manual override `enum`, Reason `text`.
**Returns/Disputes** — Case ID `readonly`, Parties `readonly`, Evidence `readonly`, Decision `enum` (approve/reject/partial), Refund amount `currency`, Notes `text`.
**Payout Approval** — Seller `readonly`, Amount `currency`, Available `readonly`, Method `readonly`, Decision `enum` (approve/reject), Notes `text`.
**Promo Code** — Code `text`, **Label FR `text` + Label EN `text`**, Type `select` (percent/fixed), Value `number`, Min order `currency`, Usage limit `number`, Per-user limit `number`, Start `datetime`, End `datetime`, Scope `select` (all/category/seller), Active `toggle`.
**Category** — **Name FR `text` + Name EN `text`**, Parent `select`, Icon/image `image`, Slug `text`, Display order `number`, Active `toggle`.
**Banner/Content** — Image `image`, **Title FR `text` + Title EN `text`**, Link target `select`, Position `number`, Start/End `datetime`, Active `toggle`.
**Platform Settings** — Default commission % `decimal`, Delivery zones `multiselect`, Languages `multiselect` (FR/EN), Currency display `multiselect` (USD/CDF), **FX rate USD→CDF `decimal`**, Tax `decimal`, Payout schedule `select`.

---

## 17. Core Data Entities (database-level)

Each entity exists identically in **MySQL** (Live) and in a **JSON fixture** (Mock) — same field names, types, and enums (§2.5). Translatable entities carry `*_fr` / `*_en` fields (§3.7).

- **User** — id, role, name, email, phone, password_hash, status(active/pending_verification/suspended/banned), language(fr/en), email_verified, created_at, deleted_at.
- **SellerProfile** — id, user_id, business_name, slug, logo, banner, description_fr, description_en, tagline, accent_colour, layout, kyc_status, commission_rate, payout_details, created_at.
- **Product** — id, seller_id, title_fr, title_en, description_fr, description_en, category_id, base_price, compare_at_price, sku, barcode, weight, tags(json), status(active/draft/archived), created_at, deleted_at.
- **Variant** — id, product_id, option_values(json), price, sku, stock_qty, reserved_qty, low_stock_threshold.
- **Cart / CartItem** — id, buyer_id, items[variant_id, qty, price_snapshot].
- **Order** — id, buyer_id, status(enum, derived), subtotal, discount, delivery_fee, total, currency, payment_id, promo_id, address_snapshot(json), created_at, deleted_at.
- **OrderItem** — id, order_id, seller_id, variant_id, qty, unit_price, **item_status(enum)**, fulfilment_group, created_at.
- **Address** — id, user_id, label, recipient, phone, city, commune, street, landmark, geo_lat, geo_long, is_default.
- **Payment** — id, order_id, provider(stripe/airtel), amount, currency, status(enum), txn_ref, idempotency_key, created_at.
- **Refund** — id, order_id, order_item_id(nullable), amount, reason, status, processed_at.
- **DeliveryTask** — id, order_item_id/batch_id, rider_id, type(pickup/delivery), status, sequence_no, proof(json), attempts, created_at.
- **DispatchBatch** — id, warehouse_id, direction/zone, rider_id, parcel_ids[], status, created_at.
- **Payout** — id, seller_id, amount, fee, status(requested/approved/paid/rejected), requested_at, approved_by, paid_at.
- **RiderEarning** — id, rider_id, task_id, amount, status, period.
- **Commission** — id, seller_id(nullable=default), rate, effective_from.
- **PromoCode** — id, code, label_fr, label_en, type(percent/fixed), value, min_order, usage_limit, per_user_limit, used_count, scope(all/category/seller), scope_ref, start, end, active.
- **PromoRedemption** — id, promo_id, order_id, buyer_id, redeemed_at.
- **Category** — id, parent_id, name_fr, name_en, slug, icon, display_order, active.
- **Review** — id, product_id, order_item_id, buyer_id, rating, title, comment, photo, created_at, updated_at.
- **Wishlist** — id, buyer_id, variant_ids[].
- **Notification** — id, user_id, type, payload(json), channel, language, read, created_at.
- **Dispute** — id, order_id, order_item_id, buyer_id, seller_id, status, messages(json), resolution, created_at.
- **Return** — id, order_id, order_item_id, reason, disposition, status, created_at.
- **Warehouse** — id, name, city, zones[].
- **Zone** — id, city, name, polygon/bounds(json).
- **FxRate** — id, base(USD), quote(CDF), rate, effective_at, set_by.
- **PlatformSetting** — id, key, value(json), updated_by, updated_at.
- **AuditLog** — id, actor_id, action, entity, entity_id, before(json), after(json), created_at.

---

## 18. API Endpoint Catalogue (representative)

REST, JWT-guarded by role, consistent envelope, idempotency on writes, pagination/filter/sort on lists. **Behaviour is identical in mock and live** (§2.10). Localized prose only where unavoidable (`Accept-Language`).

**Auth & Account** — `POST /auth/register` · `POST /auth/login` · `POST /auth/otp/verify` · `POST /auth/otp/resend` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/password/forgot` · `POST /auth/password/reset` · `GET/PUT /me` · `PUT /me/language` · `GET/POST/PUT/DELETE /me/addresses`.

**Catalogue (public/buyer)** — `GET /products` (filter/sort/paginate) · `GET /products/:id` · `GET /categories` · `GET /stores/:slug` · `GET /search` · `GET /home-feed`.

**Cart & Checkout (buyer)** — `GET/POST/PUT/DELETE /cart` · `POST /cart/promo` (validate/apply) · `POST /checkout` (reserve+create order) · `POST /payments` (Stripe/Airtel, idempotent) · `POST /webhooks/stripe` · `POST /webhooks/airtel`.

**Orders (buyer)** — `GET /orders` · `GET /orders/:id` (per-parcel) · `POST /orders/:id/cancel` · `POST /orders/:id/reorder` · `GET /orders/:id/tracking`.

**Post-purchase (buyer)** — `POST /returns` · `GET /returns/:id` · `POST /reviews` · `PUT /reviews/:id` · `GET/POST /disputes` · `GET/POST /wishlist`.

**Seller** — `POST /seller/register` · `POST /seller/kyc` (submit/resubmit) · `GET/PUT /seller/storefront` · `POST /seller/storefront/publish` · `GET/POST/PUT/DELETE /seller/products` · `POST /seller/products/bulk` · `PUT /seller/variants/:id/stock` · `GET /seller/orders` · `POST /seller/order-items/:id/ready` · `POST /seller/order-items/:id/flag-unavailable` · `GET /seller/payouts` · `POST /seller/payouts/request` · `GET /seller/analytics`.

**Rider** — `POST /rider/login` · `PUT /rider/availability` · `GET /rider/tasks` · `GET /rider/tasks/:id` · `POST /rider/tasks/:id/accept` · `POST /rider/tasks/:id/status` (collected/at-warehouse/out-for-delivery/delivered) · `POST /rider/tasks/:id/pod` · `POST /rider/tasks/:id/fail` · `GET /rider/earnings`.

**Warehouse** — `GET /warehouse/inbound` · `POST /warehouse/receive` · `POST /warehouse/batches` · `POST /warehouse/batches/:id/dispatch` · `GET /warehouse/returns` · `POST /warehouse/returns/:id/disposition` · `GET /warehouse/dashboard`.

**Admin** — `GET /admin/sellers` · `POST /admin/sellers/:id/approve|reject|request-docs` · `GET/POST /admin/users/:id/suspend|ban` · `POST /admin/sub-admins` · `GET /admin/orders` · `POST /admin/orders/:id/override` · `GET /admin/returns` · `POST /admin/returns/:id/resolve` · `GET /admin/disputes` · `POST /admin/disputes/:id/resolve` · `POST /admin/refunds` · `GET /admin/payouts` · `POST /admin/payouts/:id/approve|reject` · `GET/POST/PUT /admin/promos` · `GET/POST/PUT /admin/categories` · `GET/POST/PUT /admin/banners` · `GET/PUT /admin/settings` · `PUT /admin/settings/fx` · `GET /admin/analytics` · `GET /admin/audit-log`.

**System** — `GET /config` ({mode, profile, version}) · `GET /health` · `GET /i18n/:locale/:namespace` (UI string catalogues, optional server-served).

---

## 19. Non-Functional Requirements & Acceptance Criteria

### 19.1 Non-functional requirements
- **Performance:** product listing & search responsive under typical load; paginated lists; image optimisation/lazy-loading on mobile and web.
- **Scalability:** vertically scalable on a Linux VPS; stateless API (JWT) to allow horizontal scaling later; DB indexing on hot paths (orders by status, products by category/seller).
- **Reliability:** idempotent payments; webhook reconciliation; reservation TTLs; retry/backoff on external calls; graceful degradation when an integration is down.
- **Security:** HTTPS; hashed passwords; RBAC on every endpoint; input validation/sanitisation; rate limiting on auth/OTP/payments; no card data stored; audit logging.
- **Availability & data:** soft-delete + restore for recoverable records; DB backups (live); seedable demo data (mock & live).
- **Accessibility & UX:** responsive web (desktop/tablet); mobile apps follow platform UX norms; clear loading/empty/error states; bilingual throughout.
- **Observability:** structured logs; `/health` & `/config`; basic metrics for orders/payments/deliveries.
- **Localization:** complete FR/EN parity; locale-aware dates/numbers/currency; bilingual comms.

### 19.2 Global acceptance criteria (delivery gates)
1. **Dual-mode parity:** every feature works end-to-end in **mock** and **live**; the parity suite passes (identical contracts); switching is config-only + restart (no client change). *(Priority gate.)*
2. **Bilingual completeness:** switching FR↔EN updates the entire surface; comms arrive in the recipient's language; admin authors system content in both languages.
3. **State-machine integrity:** orders only move along defined transitions; multi-seller orders split and derive headline status correctly; all branch/terminal states reachable and handled.
4. **Payments:** Stripe + Airtel happy paths, failures, timeouts, refunds, and webhook reconciliation all behave per §6 & §8.5.
5. **Fulfilment chain:** seller→pickup→warehouse→sort→dispatch→delivery works with POD; failed-delivery, reschedule, and returns handled.
6. **Finance:** seller payout request→approval→paid; commission applied; rider earnings accrue on delivery.
7. **RBAC:** each role sees and can do exactly what §4.3 allows; sub-admin scoping enforced; audit log captures sensitive actions.

### 19.3 Per-feature acceptance note
Each feature in Part C is "done" only when it satisfies (a) its functional behaviour, (b) **mock-mode parity**, and (c) **FR/EN** coverage. These three conditions are the standing definition of done for this engagement.

---

## 20. Out of Scope (this engagement)
- Custom domains per seller (unified marketplace only).
- Native standalone **web** version of the customer marketplace (customer experience is the mobile app; a web customer storefront is a separate milestone).
- **Automatic machine translation** of seller-authored content (sellers enter FR/EN manually; auto-translation is a future add-on — §22).
- Cash on Delivery (COD) as a payment method (v1 is Stripe + Airtel Money only — COD raised as an open question in §22).
- Third-party service fees (Stripe/Airtel fees, Twilio SMS, FCM, hosting, domains, app-store accounts, map API usage) — billed directly by providers.
- Any feature not listed in this document — handled as a separate, separately-priced milestone.

---

## 21. Confirmed Scope Decisions (carried + extended)

All previously open v1 items remain confirmed, now extended with the v2 additions:

1. **Wishlist / saved items** — included (save, view, move to cart).
2. **Promo codes / discounts** — included; buyer-applied at checkout with full validation; admin-managed (type, value, limits, validity, scope; **bilingual labels**).
3. **Rider earnings / commission tracking** — included in the Rider App (per-delivery, daily/period totals, payout status).
4. **SMS gateway** — **Twilio**, included at launch (OTP + critical delivery updates).
5. **Bulk product upload/import** — included for sellers (CSV with validation & error report) at launch.
6. **Returns** — included (request → admin review → logistics → refund). **Business rules** (who pays return delivery; return time window) to be finalised with client and recorded in the SRS before M4 — see §22.
7. **Multi-currency display** — both **USD and CDF** shown across the platform; **FX rate** admin-managed (§8.5 Flow J).
8. **Bilingual (FR + EN)** — confirmed for v1 across all six products (NEW in v2).
9. **Dual-Mode runtime (mock/live)** — confirmed as a core architectural requirement and delivery gate (NEW in v2).
10. **Multi-seller cart with split fulfilment** — confirmed; order splits per seller, tracked per item/parcel (NEW, made explicit in v2).

---

## 22. Open Items / To Confirm with Client

These require client sign-off and will be recorded in the SRS before the milestone that depends on them:

1. **Returns business rules** — exact return window (days), who bears return-delivery cost, restocking conditions, partial-return handling. *(Needed before M4.)*
2. **Delivery fee model** — flat / per-zone / per-seller / weight-based; who sets it (platform vs seller); shown how at checkout.
3. **Commission model** — single default % vs per-category/per-seller tiers; whether fees are deducted at order or at payout.
4. **Payout schedule & clearance** — cadence (weekly/biweekly), minimum payout, hold/clearance period after delivery.
5. **FX source** — manual admin rate (assumed) vs automated feed; update cadence; rounding rules for CDF display.
6. **COD** — is Cash on Delivery desired for the DR Congo market (common locally) in addition to Stripe + Airtel Money? *(Currently out of scope.)*
7. **Seller content translation** — keep manual FR/EN entry (assumed) or add assisted/auto-translation later.
8. **Rider assignment logic** — nearest-available / zone-based / manual dispatch; batch sizing & sequencing rules.
9. **Branding assets** — final logo, palette, typography for all six products (client to provide).
10. **Review moderation** — auto-publish vs admin moderation queue; profanity filtering.
11. **Data retention & privacy** — account deletion/data-export policy specifics for the region.

---

## Appendix A — Sample JSON Fixtures (structure lock)

Illustrative fixtures showing bilingual fields, relationships, and per-item order status. Real fixtures live in `/mock-data/` and double as the live DB seed (§2.5, §2.8).

**`/mock-data/products.json`**
```json
[
  {
    "id": "prod_001",
    "seller_id": "seller_001",
    "title_fr": "Casque audio sans fil",
    "title_en": "Wireless Headphones",
    "description_fr": "Casque Bluetooth avec réduction de bruit.",
    "description_en": "Bluetooth headphones with noise cancellation.",
    "category_id": "cat_electronics",
    "base_price": 49.99,
    "compare_at_price": 64.99,
    "status": "active",
    "tags": ["audio", "bluetooth"],
    "created_at": "2026-05-20T09:00:00Z"
  }
]
```

**`/mock-data/variants.json`**
```json
[
  { "id": "var_001", "product_id": "prod_001", "option_values": {"Colour": "Noir"}, "price": 49.99, "sku": "WH-BLK", "stock_qty": 25, "reserved_qty": 0, "low_stock_threshold": 5 },
  { "id": "var_002", "product_id": "prod_001", "option_values": {"Colour": "Blanc"}, "price": 49.99, "sku": "WH-WHT", "stock_qty": 3,  "reserved_qty": 0, "low_stock_threshold": 5 }
]
```

**`/mock-data/orders.json`** (multi-seller, per-item status — see §8.1)
```json
[
  {
    "id": "ord_1001",
    "buyer_id": "buyer_001",
    "status": "OUT_FOR_DELIVERY",
    "subtotal": 79.98, "discount": 5.00, "delivery_fee": 3.00, "total": 77.98,
    "currency": "USD",
    "payment_id": "pay_5001",
    "promo_id": "promo_welcome",
    "address_snapshot": { "city": "Kinshasa", "commune": "Gombe", "street": "Av. du Commerce", "geo_lat": -4.3217, "geo_long": 15.3125 },
    "created_at": "2026-06-05T14:10:00Z"
  }
]
```

**`/mock-data/order_items.json`**
```json
[
  { "id": "oi_1", "order_id": "ord_1001", "seller_id": "seller_001", "variant_id": "var_001", "qty": 1, "unit_price": 49.99, "item_status": "DELIVERED",        "fulfilment_group": "seller_001" },
  { "id": "oi_2", "order_id": "ord_1001", "seller_id": "seller_002", "variant_id": "var_050", "qty": 1, "unit_price": 29.99, "item_status": "OUT_FOR_DELIVERY", "fulfilment_group": "seller_002" }
]
```

**`/mock-data/fx_rates.json`**
```json
[
  { "id": "fx_001", "base": "USD", "quote": "CDF", "rate": 2750.0, "effective_at": "2026-06-01T00:00:00Z", "set_by": "admin_001" }
]
```

> **Convention:** every entity in §17 has a matching file; IDs are stable across files so mock relational resolvers (§2.6) can stitch joins exactly as MySQL would in Live Mode.

---

## Appendix B — Glossary

- **Mocked Mode / Live Mode** — the two runtime data sources (JSON fixtures vs MySQL), switched by a single backend flag (§2).
- **Fulfilment group** — the per-seller slice of a multi-seller order (§8.1, §15.2).
- **POD** — Proof of Delivery (OTP/photo/signature).
- **Headline status** — an Order's overall status, derived from its OrderItem statuses.
- **Parity gate** — the rule that a feature is only "done" when it works identically in mock and live (§2.10, §19).
- **TTL** — Time-to-live for an inventory reservation before auto-release (§2.10, §8.3).

*End of document.*
