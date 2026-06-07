---
project: somba
mode: SCRATCH
status: ARCH_APPROVED     # ARCH_DRAFT | ARCH_APPROVED
owner: architect
updated: 2026-06-07
approved_by: Waseem
approved_on: 2026-06-07
amendments:
  - "A1: Backend framework = NestJS (TypeScript) running on Express (satisfies 'Node.js + Express')."
  - "A2: Design system finalised by architect (definitive tokens, typographic wordmark); client logo ignored."
---

# Somba&Teka — Architecture Specification

Based on the approved requirements at
`docs/agents/requirements/somba.md` and the client master scope at
`/data.md` (v2.0). Where the requirements spec records a delta (Δ1–Δ8) that
conflicts with the master scope, **the delta wins** and is implemented here.

> **Reading note.** This spec is the build-ready contract. It is exhaustive
> by design: the schema, API catalogue, state machine, dual-mode layering,
> i18n, permissions and design tokens are all specified concretely so that
> per-phase plans (written later, one at a time) only need to expand the
> file-by-file detail, never re-decide architecture.

---

## 0. Delta reconciliation (master scope → this build)

The eight client-approved deltas amend `data.md`. This table is the canonical
record of every place the build diverges from the master scope.

| Δ | Master scope says | This build implements |
|---|-------------------|-----------------------|
| **Δ1 KYC removed** | §10.1/§10.2 Flow A/A2, §13.2 Flow A, §16.2, §17 `SellerProfile.kyc_status`, `POST /seller/kyc`, `POST /admin/sellers/:id/request-docs` | No document collection anywhere. `SellerProfile.approval_status (pending/approved/rejected)` + `rejection_reason`. Onboarding = business info → admin approval queue (approve / reject-with-reason / resubmit). Drop all KYC document fields, `POST /seller/kyc`, and the `request-docs` action. Approval endpoints become `approve` / `reject` only. |
| **Δ2 COD added** | §20 lists COD out of scope; §6 only Stripe + Airtel | COD is a third `Payment.provider` value. Admin-configurable `cod_max_order_value` cap gates eligibility at checkout. COD orders **skip `PENDING_PAYMENT` capture** → enter `AUTO_PROCESSING` on placement; `Payment.status = pending_cod`. Rider collects cash at delivery (POD still required). Rider remits cash at warehouse end-of-shift (`CodRemittance`). Warehouse reconciles collected vs expected. COD order amounts accrue to seller payout **only after reconciliation**. COD refunds paid via Airtel Money or admin manual refund. New fields on `Payment` + new `CodRemittance` table. |
| **Δ3 Delivery fee** | §22 open item | Flat fee **per zone**, stored in `PlatformSetting` (`delivery_fee_by_zone`). One delivery fee per order (not per seller). Shown at checkout before payment. |
| **Δ4 Commission & payouts** | §22 open items 3 & 4 | Platform default commission % (`Commission` row with `seller_id = NULL`) + optional per-seller override (`Commission` row with `seller_id` set). Fee deducted at **order completion** (delivery). **Weekly** payout cadence, **48h** clearance after delivery, **$10** minimum payout. Stored in `PlatformSetting`. Payout request → admin approval → paid lifecycle unchanged. |
| **Δ5 Returns** | §22 open item 1 | **7-day** window from delivery. **Platform arranges and pays** return delivery. Refund after warehouse intake confirms condition. **Partial (per-item) returns** allowed. |
| **Δ6 Rider assignment** | §22 open item 8 | **Zone-based auto-assign** of nearest available online rider; **manual override/reassign** by warehouse/admin. Warehouse sequences batches with route suggestion. |
| **Δ7 Reviews** | §22 open item 10 | **Auto-publish** (verified purchase only) + admin **takedown/hide**. No pre-moderation queue. `Review.status (published/hidden)`. |
| **Δ8 FX rate** | §8.5 Flow J `[ASSUMPTION]` | **Manual** admin-entered USD→CDF rate, audit-logged. No automated feed in v1. |

---

## 1. High-level architecture

Somba&Teka is **six products sharing one backend**: two Flutter mobile apps
(Customer, Rider), three React web apps (Seller Portal, Warehouse Console,
Super Admin Dashboard), and one **NestJS (TypeScript, on Express) REST API**
with an order-processing engine. NestJS runs Express as its HTTP adapter, so
the master scope's "Node.js + Express" requirement is satisfied while we gain
NestJS's module/DI/guard/interceptor/pipe primitives (amendment A1). The API
is **dual-mode**: it serves and mutates either JSON fixtures (Mocked Mode) or
MySQL (Live Mode), selected by a single server-side flag
(`DATA_SOURCE_MODE`), with byte-identical response contracts so no client
knows which mode is active. Mode selection is implemented through NestJS DI:
provider tokens resolve to Mock or Sql repositories and Mock or Real
integration adapters at module-init time based on the flag.

```
  Flutter Customer App ┐                                   ┌ Stripe (cards)
  Flutter Rider App    ┤                                   ├ Airtel Money (mobile money)
  React Seller Portal  ┤── HTTPS / REST + JWT ──► NestJS API (Express) ──► Integration ─┤ FCM (push)
  React Warehouse      ┤                          modules / providers /      Factory    ├ Twilio (SMS/OTP)
  React Admin Dash     ┘                          guards / interceptors /                ├ Maps/routing
                                                  pipes + order engine                   └ Email (SMTP)
                                                         │                            ◄── DATA_SOURCE_MODE
                                                  Repository providers (DI token):
                                                    ├─ Mock store (in-memory ← /mock-data/*.json)
                                                    └─ MySQL (Knex, migrations)
                                                  /mock-data seeds BOTH (seed symmetry)
```

- **Client/server boundary:** all clients are thin; **all business logic,
  the order state machine, payments, fulfilment orchestration, payout/
  commission math, and i18n template rendering live in the API.** Clients
  render localized labels from machine-readable codes returned by the API.
- **Deployment surface:** a single Linux VPS (DigitalOcean / Hostinger).
  Stateless API behind nginx (TLS termination, reverse proxy); MySQL on the
  same host (v1) or a managed instance; local/object storage for uploads;
  PM2 (or systemd) process manager; cron/node-scheduler for background jobs
  (reservation TTL sweep, payment reconciliation, payout clearance, aged-parcel
  alerts) implemented with **`@nestjs/schedule`** (in-process cron, no external
  scheduler). Three React apps are static bundles served by nginx from
  subdomains. Mobile apps ship to Play Store / App Store.

### 1.1 Repository layout (monorepo)

**Decision: single git monorepo, npm workspaces** for the JS/TS packages, with
the two Flutter apps as sibling directories (Flutter has its own pub
toolchain). Rationale: the dual-mode contract, the i18n key catalogue, and the
shared TypeScript API types must stay in lock-step across all six products; a
monorepo makes the shared `contracts` package the single source of truth and
prevents drift. Each product still ships its own build artifact and PR.

```
somba/                                  # repo root
  package.json                          # npm workspaces root
  /mock-data/                           # JSON fixtures = mock store + live seed (§2.5)
  /locales/                             # shared UI string catalogues fr/en (§3)
    fr/   en/
  packages/
    contracts/                          # SHARED: TS types, zod schemas, error codes,
                                        #   enums, status codes, i18n key list
    config/                             # shared eslint/tsconfig/prettier base
  apps/
    api/                                # Module 6 — NestJS (Express) + engine
    seller-portal/                      # Module 2 — React (Vite)
    warehouse-console/                  # Module 4 — React (Vite)
    admin-dashboard/                    # Module 5 — React (Vite)
  mobile/
    customer_app/                       # Module 1 — Flutter
    rider_app/                          # Module 3 — Flutter
  packages/ui-web/                      # shared React design-system components + tokens
  docs/agents/                          # pipeline artifacts (existing)
```

---

## 2. Project structure (per product)

### 2.1 Backend API (`apps/api/`) — NestJS (TypeScript, on Express)

> **Decision (amendment A1): backend is NestJS** running its default Express
> HTTP adapter (`@nestjs/platform-express`). This satisfies the master scope's
> "Node.js + Express" (Express is the underlying server) while giving us a
> first-class module/DI system to implement the dual-mode contract cleanly:
> the Repository Factory and Integration Factory become **DI providers** whose
> `useFactory` reads `DATA_SOURCE_MODE` and binds Mock vs Sql repositories /
> Mock vs Real adapters to interface tokens. TypeScript is retained to share
> the `contracts` package types across API + React apps. Cross-cutting
> concerns map to NestJS primitives: **guards** (JWT + RBAC), **interceptors**
> (response envelope, idempotency, audit), **pipes** (validation via
> class-validator + the shared zod schemas), **`@nestjs/config`** (env),
> **`@nestjs/schedule`** (background jobs).

```
apps/api/src/
  main.ts                        # NestFactory.create(AppModule, ExpressAdapter);
                                 #   global pipes/interceptors/filters; helmet; CORS; listen
  app.module.ts                  # root module: imports ConfigModule (global, zod-validated),
                                 #   ScheduleModule.forRoot(), DataSourceModule (global),
                                 #   IntegrationModule (global), all domain modules
  config/
    env.validation.ts            # zod schema for env; ConfigModule validate fn:
                                 #   DATA_SOURCE_MODE, MOCK_PERSIST, MOCK_LATENCY_MS,
                                 #   SEED_FROM, APP_PROFILE, JWT_* secrets, DB creds,
                                 #   integration keys
    constants.ts                 # DI tokens (REPO_*, INTEGRATION_*), app-wide constants
  datasource/                    # the mode-aware DATA layer as a NestJS module
    data-source.module.ts        # @Global() module; for each entity, a provider:
                                 #   { provide: USER_REPO, useFactory: (cfg, store) =>
                                 #       cfg.mode==='mock' ? new MockUserRepo(store)
                                 #                         : new SqlUserRepo(knex), ... }
    mock/
      mock-store.ts              # loads /mock-data/*.json into keyed maps on module init
      mock-base.repository.ts    # generic in-memory CRUD + soft-delete + id/timestamp gen
      mock-order.repository.ts   # + relational resolvers (§2.6 data.md)
      ... (one per §17 entity)
    sql/
      knex.provider.ts           # KNEX token provider (live mode connection)
      sql-base.repository.ts     # generic Knex CRUD + soft-delete
      sql-order.repository.ts
      ... (one per entity)
    interfaces/                  # one IXxxRepository per entity (§4 tables)
      user.repository.interface.ts  order.repository.interface.ts  ...
  integration/                   # the mode-aware INTEGRATION layer as a NestJS module
    integration.module.ts        # @Global(); provider per integration token:
                                 #   { provide: PAYMENT_PROVIDER, useFactory: cfg =>
                                 #       cfg.mode==='mock' ? new MockStripe() : new RealStripe() }
    interfaces/                  # IPaymentProvider, IMobileMoneyProvider, IPushProvider,
                                 #   ISmsProvider, IGeoProvider, IEmailProvider
    mock/                        # Mock* adapters (§2.7 data.md) incl. COD handler
    real/                        # Real* adapters (Stripe/Airtel/FCM/Twilio/Maps/SMTP)
  common/                        # cross-cutting NestJS primitives
    guards/
      jwt-auth.guard.ts          # verifies access JWT, loads actor, account-state gate
      roles.guard.ts             # reads @Roles()/@Capabilities() metadata → RBAC check
      must-set-password.guard.ts # rider/warehouse first-login gate
    decorators/
      roles.decorator.ts  capabilities.decorator.ts  current-user.decorator.ts
      public.decorator.ts  idempotent.decorator.ts
    interceptors/
      envelope.interceptor.ts    # wraps return value → {ok:true,data,meta}
      idempotency.interceptor.ts # Idempotency-Key store + replay (§5.5)
      audit.interceptor.ts       # records sensitive actions (driven by @Audit() metadata)
    pipes/
      zod-validation.pipe.ts     # validates body/query/params against shared zod schema → 422
    filters/
      all-exceptions.filter.ts   # central error → {ok:false,error:{code,fields,requestId}}
    middleware/
      request-context.middleware.ts  # request id, locale resolution, attaches to req
    interfaces/  request-context.ts
  domains/                       # one NestJS module per domain (module + controller + service)
    auth/        auth.module.ts  auth.controller.ts  auth.service.ts
    account/     (me, addresses, language)
    catalogue/   catalogue.service.ts  (products/categories/stores/search/home-feed)
    cart/        cart.service.ts  promo.service.ts
    orders/      orders.service.ts
    seller/      seller.service.ts
    rider/       rider.service.ts
    warehouse/   warehouse.service.ts
    admin/       admin.service.ts
    finance/     payout.service.ts  commission.service.ts  cod-reconciliation.service.ts
    fulfilment/  fulfilment.service.ts  rider-assignment.service.ts  return.service.ts
    payments/    payment.service.ts  (+ webhooks controller)
    notifications/ notification.service.ts
    system/      system.controller.ts  (/config /health /i18n)
  engine/                        # mode-agnostic order engine (injectable providers)
    order-engine.service.ts      # transition(), deriveHeadline() (§6)
    state-machine.ts             # transition table + guards (§6 / §8.2 data.md)
    events.ts                    # domain event names + payload types
    jobs/                        # @Injectable() with @Cron() (@nestjs/schedule)
      reservation-sweep.job.ts   payment-reconciliation.job.ts
      payout-clearance.job.ts    aged-parcel-alert.job.ts  seller-sla-sweep.job.ts
  shared-services/               # mode-agnostic helpers used across domains
    inventory.service.ts  fx.service.ts  analytics.service.ts  audit.service.ts
    i18n.service.ts  dispute.service.ts
  db/
    knexfile.ts                  # Knex config (live mode)
    migrations/                  # one timestamped migration per schema change
    seeds/seed.ts                # reads /mock-data → inserts into MySQL (seed symmetry)
  i18n/
    templates/                   # email/sms/push templates: <name>.fr.hbs / <name>.en.hbs
    codes.ts                     # status/reason code → {fr,en} label maps
  utils/
    money.ts  pagination.ts  ids.ts  logger.ts  errors.ts
  test/
    contract/                    # API contract tests run against BOTH modes (parity)
    unit/  integration/
```

**Cross-cutting → NestJS primitive map (canonical):**
| Concern | NestJS primitive | File |
|---|---|---|
| Env loading + validation | `ConfigModule` (global) + zod validate fn | `config/env.validation.ts` |
| Mode-aware data layer | DI providers via `useFactory` on interface tokens | `datasource/data-source.module.ts` |
| Mode-aware integrations | DI providers via `useFactory` on interface tokens | `integration/integration.module.ts` |
| JWT auth + account-state | Guard | `common/guards/jwt-auth.guard.ts` |
| RBAC capability check | Guard + `@Capabilities()`/`@Roles()` decorators | `common/guards/roles.guard.ts` |
| Response envelope | Global interceptor | `common/interceptors/envelope.interceptor.ts` |
| Idempotency replay | Interceptor + `@Idempotent()` decorator | `common/interceptors/idempotency.interceptor.ts` |
| Audit logging | Interceptor + `@Audit()` decorator | `common/interceptors/audit.interceptor.ts` |
| Request validation | Pipe (zod) | `common/pipes/zod-validation.pipe.ts` |
| Central error → envelope | Exception filter (global) | `common/filters/all-exceptions.filter.ts` |
| Request id + locale | Middleware | `common/middleware/request-context.middleware.ts` |
| Background jobs | `@Injectable()` + `@Cron()` (`@nestjs/schedule`) | `engine/jobs/*.job.ts` |
| Rate limiting | `@nestjs/throttler` (named buckets: auth/otp/payment) | applied via `@Throttle()` per route |

**Naming conventions (backend, NestJS):**
- Files: `kebab-case` with NestJS suffixes — `*.module.ts`, `*.controller.ts`,
  `*.service.ts`, `*.guard.ts`, `*.interceptor.ts`, `*.pipe.ts`, `*.filter.ts`,
  `*.job.ts`, `*.repository.ts`, `*.repository.interface.ts`, `*.dto.ts`.
- Classes: `PascalCase` matching the file role (`OrderEngineService`,
  `JwtAuthGuard`, `MockOrderRepository`, `SqlOrderRepository`).
- Repository interface: `I<Entity>Repository`; implementations
  `Mock<Entity>Repository`, `Sql<Entity>Repository`; injected via a DI token
  constant (`USER_REPO`, `ORDER_REPO`, …) defined in `config/constants.ts`.
- Service: `<Domain>Service`; one public method per use-case verb.
- DB tables: `snake_case`, plural (`order_items`). Columns: `snake_case`.
- Enum values in DB/fixtures/API: exact strings from §6 / §3 here (e.g.
  `OUT_FOR_DELIVERY`, `pending_cod`, `fr`). Never localized at the data layer.
- Env vars: `SCREAMING_SNAKE_CASE`. DI tokens: `SCREAMING_SNAKE_CASE` symbols.

### 2.2 React web apps (`apps/seller-portal`, `apps/warehouse-console`, `apps/admin-dashboard`)

> **Decision: Vite + React + TypeScript** for all three. **TanStack Query** for
> server state, **Zustand** for local/UI state, **react-router** for routing,
> **react-hook-form + zod** (shared schemas from `contracts`) for forms,
> **react-i18next** for i18n (§3.3 data.md). Shared design system in
> `packages/ui-web`.

```
apps/<web-app>/src/
  main.tsx                       # bootstrap, providers (Query, i18n, router, theme)
  app/router.tsx                 # route tree + role-guarded routes
  api/                           # typed API client (uses contracts types)
    client.ts                    # fetch wrapper: base url, auth header, envelope unwrap,
                                 #   error-code → toast, silent refresh on 401
    hooks/                       # one useXxxQuery / useXxxMutation per endpoint group
  features/                      # feature-sliced: each = components + hooks + types
    <feature>/
  components/                    # app-local composites
  i18n/                          # i18next init, namespace loaders → /locales
  stores/                        # zustand slices (auth session, ui prefs, locale)
  styles/                        # token import + tailwind config consuming ui-web tokens
  lib/                           # formatters (money dual-currency, date), guards
```

**Naming conventions (web):** components `PascalCase.tsx`; hooks
`useXxx.ts`; feature folders `kebab-case`; i18n keys `namespace:section.key`
(e.g. `orders:detail.statusLabel`).

### 2.3 Flutter apps (`mobile/customer_app`, `mobile/rider_app`)

> **Decision: Riverpod** for state, **dio** for HTTP (interceptors for auth +
> envelope), **go_router** for routing, **easy_localization** (JSON, mirrors
> web `/locales` keys) for i18n, **freezed + json_serializable** for models
> mirroring `contracts`. Per §3.4 data.md.

```
mobile/<app>/lib/
  main.dart                      # bootstrap, ProviderScope, EasyLocalization
  app/router.dart
  core/
    api/dio_client.dart          # base url, JWT interceptor, refresh, envelope, errors
    api/endpoints.dart
    config/env.dart              # API base url, build flavor
    i18n/                        # easy_localization setup; assets/translations/{fr,en}.json
    theme/                       # token system (§9 here); light theme
    money/                       # dual-currency formatter
  features/<feature>/
    data/   (repositories calling api)
    domain/ (freezed models, mirrors contracts)
    presentation/ (screens, widgets, riverpod providers)
  shared/widgets/                # design-system widgets (buttons, status chip, etc.)
```

**Naming conventions (Flutter):** files `snake_case.dart`; classes
`PascalCase`; providers `xxxProvider`; translation keys identical to web
(`orders.detail.statusLabel`) so a key is translated once conceptually.

### 2.4 Shared `contracts` package (`packages/contracts/`)

Single source of truth consumed by API + 3 React apps (and mirrored by Flutter
freezed models). Contains: every DTO type, every zod request/response schema,
the `ErrorCode` union (§5.4), every status/role/enum constant, the i18n key
list, and the API path constants. **Rule:** no endpoint type is defined twice.

---

## 3. Internationalisation (i18n) strategy

Implements §3 of `data.md` (FR default, EN peer, LTR only, locale-extensible).

### 3.1 Three content tiers (mechanisms)

| Tier | Content | Mechanism | Owner |
|------|---------|-----------|-------|
| 1. UI chrome | buttons, labels, validation, empty states | `/locales/{fr,en}/<namespace>.json` (react-i18next web; easy_localization JSON mobile) | developers |
| 2. System content | category names, status labels, canned reasons, banners/CMS, email/SMS/push templates | DB/fixture **`*_fr` + `*_en` columns**; status/reason **codes** resolved to labels at render | Super Admin / `codes.ts` |
| 3. Seller content | product title/description, store tagline/description | per-field `*_fr` + `*_en`; if one missing, show entered language + "original language" indicator | sellers |

### 3.2 Namespaces (shared key tree, web + mobile)

`common`, `auth`, `catalog`, `cart`, `orders`, `tracking`, `returns`,
`reviews`, `wishlist`, `seller`, `rider`, `warehouse`, `admin`, `finance`,
`notifications`, `errors`, `enums`. Key convention: `namespace:section.key`
(web) / `namespace.section.key` (mobile). **Every plan that adds a string must
add it to both `/locales/fr/<ns>.json` and `/locales/en/<ns>.json` and list
the exact FR + EN text.**

### 3.3 Locale files

```
/locales/
  fr/common.json  fr/auth.json  ... fr/enums.json   # FR (default)
  en/common.json  en/auth.json  ... en/enums.json
```
- Web: `react-i18next`, lazy-load namespace JSON from `/locales` (bundled per
  app via Vite glob import). Language switcher in header (FR / EN); selection
  persisted to `localStorage` **and** `PUT /me/language`.
- Mobile: `easy_localization` reading `assets/translations/{fr,en}.json`
  (built from `/locales` at build time). Initial locale = device locale if
  supported else `fr`; override persisted locally + to profile.
- `enums.json` holds the localized labels for every status/reason **code**, so
  the client renders `t('enums:orderStatus.OUT_FOR_DELIVERY')` from the code
  the API returns. `codes.ts` on the backend holds the same map for server
  comms.

### 3.4 Backend bilingual rendering

- API responses are **language-neutral**: return machine-readable codes
  (`AUTH.OTP_EXPIRED`, `orderStatus.OUT_FOR_DELIVERY`), never localized prose,
  except where prose is unavoidable (resolved via `Accept-Language` / `?lang=`).
- Server comms (email/SMS/push): `NotificationService` loads
  `i18n/templates/<name>.<lang>.hbs` for the **recipient's stored `language`**.
  Every template exists in `fr` and `en` (handlebars; variables documented in
  each per-phase plan).
- Dual currency: `money.ts` formats USD (source) and CDF (= USD × current
  `FxRate.rate`) per locale via `Intl.NumberFormat`. Timezone Africa/Kinshasa.

### 3.5 Translatable data fields

Schema and fixtures carry `*_fr`/`*_en` on: `seller_profiles`
(`description_fr/en`, `tagline_fr/en`), `products` (`title_fr/en`,
`description_fr/en`), `categories` (`name_fr/en`), `promo_codes`
(`label_fr/en`), `banners` (`title_fr/en`), and canned-reason tables. Parity
(§2.7 data.md) is preserved: identical fields in MySQL and JSON.

---

## 4. Database schema (MySQL, Live Mode)

> **Conventions.** Engine InnoDB, charset `utf8mb4`, collation
> `utf8mb4_unicode_ci`. **IDs are string PKs** (`VARCHAR(40)`) carrying a
> typed prefix (`usr_`, `ord_`, `prod_`…) to match the stable fixture IDs in
> `/mock-data` (§2.5 data.md) — the mock store generates the same prefixed
> ids. All tables have `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`;
> soft-deletable tables add `deleted_at DATETIME NULL`. Money is
> `DECIMAL(12,2)`; FX rate `DECIMAL(14,4)`. JSON columns use native `JSON`.
> All enums implemented as `VARCHAR` + CHECK (portable) with the exact code
> values listed. FKs `ON DELETE RESTRICT` unless noted; soft-delete is the
> norm, hard deletes are avoided.

```sql
-- ============ IDENTITY & AUTH ============
CREATE TABLE users (
  id              VARCHAR(40) PRIMARY KEY,
  role            VARCHAR(20) NOT NULL,          -- guest|buyer|seller|rider|warehouse|sub_admin|super_admin
  name            VARCHAR(160) NOT NULL,
  email           VARCHAR(190) NULL UNIQUE,
  phone           VARCHAR(20)  NULL UNIQUE,      -- +243 format
  password_hash   VARCHAR(255) NOT NULL,
  status          VARCHAR(24) NOT NULL DEFAULT 'pending_verification', -- active|pending_verification|suspended|banned
  language        VARCHAR(2)  NOT NULL DEFAULT 'fr',  -- fr|en
  email_verified  TINYINT(1)  NOT NULL DEFAULT 0,
  phone_verified  TINYINT(1)  NOT NULL DEFAULT 0,
  suspension_reason VARCHAR(255) NULL,
  must_set_password TINYINT(1) NOT NULL DEFAULT 0,    -- rider/warehouse first-login
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at      DATETIME NULL,
  INDEX ix_users_role (role), INDEX ix_users_status (status)
);

CREATE TABLE refresh_tokens (
  id           VARCHAR(40) PRIMARY KEY,
  user_id      VARCHAR(40) NOT NULL,
  token_hash   VARCHAR(255) NOT NULL,
  expires_at   DATETIME NOT NULL,
  revoked_at   DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX ix_rt_user (user_id)
);

CREATE TABLE otp_codes (
  id           VARCHAR(40) PRIMARY KEY,
  user_id      VARCHAR(40) NULL,
  identifier   VARCHAR(190) NOT NULL,       -- phone or email
  purpose      VARCHAR(24) NOT NULL,        -- verify_phone|verify_email|password_reset
  code_hash    VARCHAR(255) NOT NULL,
  attempts     INT NOT NULL DEFAULT 0,
  expires_at   DATETIME NOT NULL,
  consumed_at  DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_otp_identifier (identifier, purpose)
);

CREATE TABLE seller_profiles (
  id               VARCHAR(40) PRIMARY KEY,
  user_id          VARCHAR(40) NOT NULL UNIQUE,
  business_name    VARCHAR(190) NOT NULL,
  owner_name       VARCHAR(160) NOT NULL,
  business_type    VARCHAR(60)  NULL,
  contact_phone    VARCHAR(20)  NOT NULL,
  city             VARCHAR(40)  NOT NULL,       -- Kinshasa|Lubumbashi
  address          VARCHAR(255) NOT NULL,
  payout_details   JSON NOT NULL,               -- { method, account, ... }
  slug             VARCHAR(80)  NULL UNIQUE,
  logo             VARCHAR(255) NULL,
  banner           VARCHAR(255) NULL,
  description_fr   TEXT NULL,
  description_en   TEXT NULL,
  tagline_fr       VARCHAR(255) NULL,
  tagline_en       VARCHAR(255) NULL,
  accent_colour    VARCHAR(9)   NULL,           -- hex
  layout           VARCHAR(10)  NOT NULL DEFAULT 'grid', -- grid|list
  social_links     JSON NULL,
  approval_status  VARCHAR(12)  NOT NULL DEFAULT 'pending', -- pending|approved|rejected  (Δ1)
  rejection_reason VARCHAR(255) NULL,           -- Δ1
  published        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX ix_sp_approval (approval_status)
);
-- Δ1: NO kyc_status, NO national_id, NO document file columns.

CREATE TABLE sub_admin_permissions (
  id           VARCHAR(40) PRIMARY KEY,
  user_id      VARCHAR(40) NOT NULL,
  capability   VARCHAR(48) NOT NULL,            -- e.g. approve_seller, resolve_dispute (§5.3)
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sap (user_id, capability),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ============ CATALOGUE ============
CREATE TABLE categories (
  id            VARCHAR(40) PRIMARY KEY,
  parent_id     VARCHAR(40) NULL,
  name_fr       VARCHAR(120) NOT NULL,
  name_en       VARCHAR(120) NOT NULL,
  slug          VARCHAR(120) NOT NULL UNIQUE,
  icon          VARCHAR(255) NULL,
  display_order INT NOT NULL DEFAULT 0,
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES categories(id),
  INDEX ix_cat_parent (parent_id)
);

CREATE TABLE products (
  id               VARCHAR(40) PRIMARY KEY,
  seller_id        VARCHAR(40) NOT NULL,        -- references users(id) where role=seller
  title_fr         VARCHAR(190) NULL,
  title_en         VARCHAR(190) NULL,           -- at least one of fr/en required (app-validated)
  description_fr   TEXT NULL,
  description_en   TEXT NULL,
  category_id      VARCHAR(40) NOT NULL,
  base_price       DECIMAL(12,2) NOT NULL,
  compare_at_price DECIMAL(12,2) NULL,
  sku              VARCHAR(60) NULL,
  barcode          VARCHAR(60) NULL,
  weight           DECIMAL(10,3) NULL,
  images           JSON NULL,                   -- [url, ...]
  tags             JSON NULL,
  status           VARCHAR(10) NOT NULL DEFAULT 'draft', -- active|draft|archived
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at       DATETIME NULL,
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  INDEX ix_prod_seller (seller_id), INDEX ix_prod_cat (category_id),
  INDEX ix_prod_status (status)
);

CREATE TABLE variants (
  id                  VARCHAR(40) PRIMARY KEY,
  product_id          VARCHAR(40) NOT NULL,
  option_values       JSON NOT NULL,            -- {"Size":"M","Colour":"Noir"}
  price               DECIMAL(12,2) NOT NULL,
  sku                 VARCHAR(60) NULL,
  stock_qty           INT NOT NULL DEFAULT 0,
  reserved_qty        INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 0,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  INDEX ix_var_product (product_id)
);

-- ============ CART ============
CREATE TABLE carts (
  id          VARCHAR(40) PRIMARY KEY,
  buyer_id    VARCHAR(40) NOT NULL UNIQUE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (buyer_id) REFERENCES users(id)
);
CREATE TABLE cart_items (
  id             VARCHAR(40) PRIMARY KEY,
  cart_id        VARCHAR(40) NOT NULL,
  variant_id     VARCHAR(40) NOT NULL,
  qty            INT NOT NULL,
  price_snapshot DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (cart_id) REFERENCES carts(id),
  FOREIGN KEY (variant_id) REFERENCES variants(id),
  INDEX ix_ci_cart (cart_id)
);

-- ============ ADDRESSES ============
CREATE TABLE addresses (
  id          VARCHAR(40) PRIMARY KEY,
  user_id     VARCHAR(40) NOT NULL,
  label       VARCHAR(60) NULL,
  recipient   VARCHAR(160) NOT NULL,
  phone       VARCHAR(20) NOT NULL,
  city        VARCHAR(40) NOT NULL,             -- Kinshasa|Lubumbashi
  commune     VARCHAR(80) NOT NULL,
  street      VARCHAR(190) NOT NULL,
  landmark    VARCHAR(190) NULL,
  geo_lat     DECIMAL(10,7) NOT NULL,
  geo_long    DECIMAL(10,7) NOT NULL,
  zone_id     VARCHAR(40) NULL,                 -- resolved at save (Δ3/Δ6)
  is_default  TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at  DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX ix_addr_user (user_id)
);

-- ============ ORDERS ============
CREATE TABLE orders (
  id               VARCHAR(40) PRIMARY KEY,
  buyer_id         VARCHAR(40) NOT NULL,
  status           VARCHAR(28) NOT NULL,        -- derived headline (§6.2); persisted cache
  subtotal         DECIMAL(12,2) NOT NULL,
  discount         DECIMAL(12,2) NOT NULL DEFAULT 0,
  delivery_fee     DECIMAL(12,2) NOT NULL DEFAULT 0,  -- Δ3: per-zone flat, one per order
  total            DECIMAL(12,2) NOT NULL,
  currency         VARCHAR(3) NOT NULL DEFAULT 'USD',
  fx_rate_snapshot DECIMAL(14,4) NULL,          -- USD→CDF at placement
  payment_id       VARCHAR(40) NULL,
  promo_id         VARCHAR(40) NULL,
  delivery_zone_id VARCHAR(40) NULL,
  address_snapshot JSON NOT NULL,               -- frozen copy of the address
  note             VARCHAR(500) NULL,
  reservation_expires_at DATETIME NULL,         -- TTL for PENDING_PAYMENT
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at       DATETIME NULL,
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  INDEX ix_ord_buyer (buyer_id), INDEX ix_ord_status (status),
  INDEX ix_ord_resv (reservation_expires_at)
);

CREATE TABLE order_items (
  id              VARCHAR(40) PRIMARY KEY,
  order_id        VARCHAR(40) NOT NULL,
  seller_id       VARCHAR(40) NOT NULL,
  variant_id      VARCHAR(40) NOT NULL,
  product_title   VARCHAR(190) NOT NULL,        -- snapshot
  option_values   JSON NULL,                    -- snapshot
  qty             INT NOT NULL,
  unit_price      DECIMAL(12,2) NOT NULL,
  item_status     VARCHAR(28) NOT NULL,         -- per-item state (§6.1)
  fulfilment_group VARCHAR(40) NOT NULL,        -- = seller_id (per-seller split)
  cancel_reason   VARCHAR(120) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (variant_id) REFERENCES variants(id),
  INDEX ix_oi_order (order_id), INDEX ix_oi_seller (seller_id),
  INDEX ix_oi_status (item_status)
);

-- ============ PAYMENTS (incl. COD — Δ2) ============
CREATE TABLE payments (
  id                  VARCHAR(40) PRIMARY KEY,
  order_id            VARCHAR(40) NOT NULL,
  provider            VARCHAR(10) NOT NULL,     -- stripe|airtel|cod   (Δ2 adds cod)
  amount              DECIMAL(12,2) NOT NULL,
  currency            VARCHAR(3) NOT NULL DEFAULT 'USD',
  status              VARCHAR(20) NOT NULL,     -- pending|authorised|captured|failed|refunded|partially_refunded|pending_cod  (Δ2)
  txn_ref             VARCHAR(120) NULL,
  idempotency_key     VARCHAR(120) NULL UNIQUE,
  -- Δ2 COD reconciliation fields:
  collected_by_rider_id VARCHAR(40) NULL,
  cod_collected_at    DATETIME NULL,
  cod_reconciled_at   DATETIME NULL,
  cod_remittance_id   VARCHAR(40) NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  INDEX ix_pay_order (order_id), INDEX ix_pay_status (status)
);

CREATE TABLE refunds (
  id            VARCHAR(40) PRIMARY KEY,
  order_id      VARCHAR(40) NOT NULL,
  order_item_id VARCHAR(40) NULL,
  amount        DECIMAL(12,2) NOT NULL,
  reason        VARCHAR(255) NULL,
  method        VARCHAR(12) NOT NULL,           -- stripe|airtel|manual  (COD refunds Δ2)
  status        VARCHAR(16) NOT NULL DEFAULT 'pending', -- pending|processed|failed
  processed_at  DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  INDEX ix_ref_order (order_id)
);

-- Δ2: rider end-of-shift cash remittance
CREATE TABLE cod_remittances (
  id               VARCHAR(40) PRIMARY KEY,
  rider_id         VARCHAR(40) NOT NULL,
  warehouse_id     VARCHAR(40) NOT NULL,
  shift_date       DATE NOT NULL,
  amount_expected  DECIMAL(12,2) NOT NULL,      -- sum of COD payments collected by rider
  amount_received  DECIMAL(12,2) NULL,          -- counted at warehouse
  variance         DECIMAL(12,2) NULL,          -- received - expected
  status           VARCHAR(16) NOT NULL DEFAULT 'pending', -- pending|reconciled|disputed
  reconciled_by    VARCHAR(40) NULL,
  reconciled_at    DATETIME NULL,
  notes            VARCHAR(255) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (rider_id) REFERENCES users(id),
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  INDEX ix_codr_rider (rider_id), INDEX ix_codr_status (status)
);

-- ============ FULFILMENT ============
CREATE TABLE warehouses (
  id      VARCHAR(40) PRIMARY KEY,
  name    VARCHAR(120) NOT NULL,
  city    VARCHAR(40) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE zones (
  id      VARCHAR(40) PRIMARY KEY,
  city    VARCHAR(40) NOT NULL,                 -- Kinshasa|Lubumbashi
  name    VARCHAR(120) NOT NULL,
  bounds  JSON NULL,                            -- polygon for point-in-zone
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_zone_city (city)
);

CREATE TABLE dispatch_batches (
  id            VARCHAR(40) PRIMARY KEY,
  warehouse_id  VARCHAR(40) NOT NULL,
  zone_id       VARCHAR(40) NULL,
  direction     VARCHAR(80) NULL,
  rider_id      VARCHAR(40) NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'building', -- building|dispatched|completed
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dispatched_at DATETIME NULL,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (zone_id) REFERENCES zones(id),
  FOREIGN KEY (rider_id) REFERENCES users(id),
  INDEX ix_batch_status (status)
);

CREATE TABLE delivery_tasks (
  id              VARCHAR(40) PRIMARY KEY,
  type            VARCHAR(10) NOT NULL,         -- pickup|delivery
  order_item_id   VARCHAR(40) NULL,             -- pickup leg (per parcel/item)
  batch_id        VARCHAR(40) NULL,             -- delivery leg
  rider_id        VARCHAR(40) NULL,
  status          VARCHAR(20) NOT NULL,         -- assigned|accepted|collected|at_warehouse|out_for_delivery|delivered|failed
  sequence_no     INT NULL,
  proof           JSON NULL,                    -- {otp|photo|signature, recipient, notes}
  fail_reason     VARCHAR(120) NULL,
  attempts        INT NOT NULL DEFAULT 0,
  assigned_at     DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  FOREIGN KEY (batch_id) REFERENCES dispatch_batches(id),
  FOREIGN KEY (rider_id) REFERENCES users(id),
  INDEX ix_task_rider (rider_id), INDEX ix_task_status (status), INDEX ix_task_type (type)
);

-- ============ FINANCE ============
CREATE TABLE commissions (
  id            VARCHAR(40) PRIMARY KEY,
  seller_id     VARCHAR(40) NULL,               -- NULL = platform default (Δ4)
  rate          DECIMAL(5,2) NOT NULL,          -- percent
  effective_from DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id),
  INDEX ix_comm_seller (seller_id)
);

CREATE TABLE seller_earnings (                  -- accrual ledger (per delivered item)
  id            VARCHAR(40) PRIMARY KEY,
  seller_id     VARCHAR(40) NOT NULL,
  order_item_id VARCHAR(40) NOT NULL,
  gross         DECIMAL(12,2) NOT NULL,
  commission    DECIMAL(12,2) NOT NULL,
  net           DECIMAL(12,2) NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending', -- pending|cleared|paid  (48h clearance Δ4)
  cleared_at    DATETIME NULL,
  payout_id     VARCHAR(40) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  INDEX ix_se_seller (seller_id), INDEX ix_se_status (status)
);

CREATE TABLE payouts (
  id           VARCHAR(40) PRIMARY KEY,
  seller_id    VARCHAR(40) NOT NULL,
  amount       DECIMAL(12,2) NOT NULL,
  fee          DECIMAL(12,2) NOT NULL DEFAULT 0,
  status       VARCHAR(12) NOT NULL DEFAULT 'requested', -- requested|approved|paid|rejected
  method       JSON NULL,
  reject_reason VARCHAR(255) NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_by  VARCHAR(40) NULL,
  paid_at      DATETIME NULL,
  FOREIGN KEY (seller_id) REFERENCES users(id),
  INDEX ix_payout_seller (seller_id), INDEX ix_payout_status (status)
);

CREATE TABLE rider_earnings (
  id        VARCHAR(40) PRIMARY KEY,
  rider_id  VARCHAR(40) NOT NULL,
  task_id   VARCHAR(40) NOT NULL,
  amount    DECIMAL(12,2) NOT NULL,
  status    VARCHAR(16) NOT NULL DEFAULT 'accrued',
  period    VARCHAR(10) NOT NULL,               -- YYYY-MM-DD week key
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (rider_id) REFERENCES users(id),
  FOREIGN KEY (task_id) REFERENCES delivery_tasks(id),
  INDEX ix_re_rider (rider_id)
);

-- ============ PROMO / REVIEWS / WISHLIST ============
CREATE TABLE promo_codes (
  id             VARCHAR(40) PRIMARY KEY,
  code           VARCHAR(40) NOT NULL UNIQUE,
  label_fr       VARCHAR(120) NULL,
  label_en       VARCHAR(120) NULL,
  type           VARCHAR(8) NOT NULL,           -- percent|fixed
  value          DECIMAL(12,2) NOT NULL,
  min_order      DECIMAL(12,2) NULL,
  usage_limit    INT NULL,
  per_user_limit INT NULL,
  used_count     INT NOT NULL DEFAULT 0,
  scope          VARCHAR(10) NOT NULL DEFAULT 'all', -- all|category|seller
  scope_ref      VARCHAR(40) NULL,
  start_at       DATETIME NULL,
  end_at         DATETIME NULL,
  active         TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_promo_code (code)
);
CREATE TABLE promo_redemptions (
  id          VARCHAR(40) PRIMARY KEY,
  promo_id    VARCHAR(40) NOT NULL,
  order_id    VARCHAR(40) NOT NULL,
  buyer_id    VARCHAR(40) NOT NULL,
  redeemed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (promo_id) REFERENCES promo_codes(id),
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  INDEX ix_pr_promo (promo_id), INDEX ix_pr_buyer (buyer_id)
);

CREATE TABLE reviews (
  id            VARCHAR(40) PRIMARY KEY,
  product_id    VARCHAR(40) NOT NULL,
  order_item_id VARCHAR(40) NOT NULL,           -- verified-purchase link
  buyer_id      VARCHAR(40) NOT NULL,
  rating        TINYINT NOT NULL,               -- 1..5
  title         VARCHAR(160) NULL,
  comment       TEXT NULL,
  photo         VARCHAR(255) NULL,
  status        VARCHAR(10) NOT NULL DEFAULT 'published', -- published|hidden  (Δ7)
  hidden_reason VARCHAR(255) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NULL,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  UNIQUE KEY uq_review_item_buyer (order_item_id, buyer_id),
  INDEX ix_rev_product (product_id), INDEX ix_rev_status (status)
);

CREATE TABLE wishlists (
  id          VARCHAR(40) PRIMARY KEY,
  buyer_id    VARCHAR(40) NOT NULL,
  variant_id  VARCHAR(40) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wish (buyer_id, variant_id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  FOREIGN KEY (variant_id) REFERENCES variants(id)
);

CREATE TABLE store_follows (
  id          VARCHAR(40) PRIMARY KEY,
  buyer_id    VARCHAR(40) NOT NULL,
  seller_id   VARCHAR(40) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_follow (buyer_id, seller_id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  FOREIGN KEY (seller_id) REFERENCES users(id)
);

-- ============ RETURNS / DISPUTES ============
CREATE TABLE returns (
  id            VARCHAR(40) PRIMARY KEY,
  order_id      VARCHAR(40) NOT NULL,
  order_item_id VARCHAR(40) NOT NULL,           -- Δ5 per-item
  reason        VARCHAR(40) NOT NULL,           -- defective|wrong_item|not_as_described|other
  description   VARCHAR(500) NULL,
  photo         VARCHAR(255) NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'requested', -- requested|approved|rejected|returned|refunded
  disposition   VARCHAR(20) NULL,               -- re_dispatch|return_to_seller|dispose
  admin_reason  VARCHAR(255) NULL,
  window_expires_at DATETIME NOT NULL,          -- Δ5: delivered_at + 7 days
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  INDEX ix_ret_status (status)
);

CREATE TABLE disputes (
  id            VARCHAR(40) PRIMARY KEY,
  order_id      VARCHAR(40) NOT NULL,
  order_item_id VARCHAR(40) NULL,
  buyer_id      VARCHAR(40) NOT NULL,
  seller_id     VARCHAR(40) NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'open', -- open|responded|resolved
  messages      JSON NULL,                      -- [{author, body, at}]
  resolution    VARCHAR(255) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id),
  FOREIGN KEY (seller_id) REFERENCES users(id),
  INDEX ix_disp_status (status)
);

-- ============ NOTIFICATIONS / CONTENT / SETTINGS / AUDIT ============
CREATE TABLE notifications (
  id          VARCHAR(40) PRIMARY KEY,
  user_id     VARCHAR(40) NOT NULL,
  type        VARCHAR(48) NOT NULL,             -- event code
  payload     JSON NULL,
  channel     VARCHAR(10) NOT NULL,             -- in_app|push|email|sms
  language    VARCHAR(2) NOT NULL,
  read_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX ix_notif_user (user_id, read_at)
);

CREATE TABLE banners (
  id          VARCHAR(40) PRIMARY KEY,
  image       VARCHAR(255) NOT NULL,
  title_fr    VARCHAR(160) NULL,
  title_en    VARCHAR(160) NULL,
  link_target VARCHAR(255) NULL,
  position    INT NOT NULL DEFAULT 0,
  start_at    DATETIME NULL,
  end_at      DATETIME NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE fx_rates (
  id           VARCHAR(40) PRIMARY KEY,
  base         VARCHAR(3) NOT NULL DEFAULT 'USD',
  quote        VARCHAR(3) NOT NULL DEFAULT 'CDF',
  rate         DECIMAL(14,4) NOT NULL,
  effective_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  set_by       VARCHAR(40) NOT NULL,
  FOREIGN KEY (set_by) REFERENCES users(id),
  INDEX ix_fx_effective (effective_at)
);

CREATE TABLE platform_settings (
  id          VARCHAR(40) PRIMARY KEY,
  setting_key VARCHAR(60) NOT NULL UNIQUE,
  value       JSON NOT NULL,
  updated_by  VARCHAR(40) NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Seeded setting_key rows (Δ2/Δ3/Δ4):
--   default_commission_rate        : {"rate": 10.0}
--   delivery_fee_by_zone           : {"<zone_id>": {"usd": 3.00}, ...}      (Δ3)
--   cod_max_order_value            : {"usd": 150.00}                        (Δ2)
--   cod_enabled                    : {"enabled": true}                      (Δ2)
--   payout_schedule                : {"cadence":"weekly","clearance_hours":48,"min_payout_usd":10}  (Δ4)
--   returns_policy                 : {"window_days":7,"platform_pays_return":true}  (Δ5)
--   reservation_ttl_minutes        : {"minutes":30}
--   tax                            : {"rate":0.0}
--   supported_locales              : ["fr","en"]
--   currency_display               : ["USD","CDF"]

CREATE TABLE audit_logs (
  id          VARCHAR(40) PRIMARY KEY,
  actor_id    VARCHAR(40) NULL,
  action      VARCHAR(60) NOT NULL,
  entity      VARCHAR(40) NOT NULL,
  entity_id   VARCHAR(40) NULL,
  before      JSON NULL,
  after       JSON NULL,
  reason      VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_audit_entity (entity, entity_id), INDEX ix_audit_actor (actor_id)
);

CREATE TABLE idempotency_keys (
  id           VARCHAR(40) PRIMARY KEY,
  key_value    VARCHAR(120) NOT NULL UNIQUE,
  endpoint     VARCHAR(120) NOT NULL,
  response_snapshot JSON NULL,
  status_code  INT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_idem_key (key_value)
);
```

**Δ-driven schema changes vs §17 data.md (explicit):**
- `seller_profiles`: dropped `kyc_status` + all document/national-id columns;
  added `approval_status`, `rejection_reason`, `published` (Δ1).
- `payments`: added `cod` provider + `pending_cod` status + four COD
  reconciliation columns (Δ2).
- New `cod_remittances` table (Δ2).
- New `seller_earnings` accrual ledger (supports Δ4 clearance/commission math;
  master scope tracked this implicitly).
- `platform_settings` seeded rows for `cod_max_order_value`, `cod_enabled`,
  `delivery_fee_by_zone`, `payout_schedule`, `returns_policy` (Δ2/3/4/5).
- `reviews`: added `status`, `hidden_reason` (Δ7 auto-publish + takedown).
- `returns`: added `window_expires_at` (Δ5 7-day window), per-item `order_item_id`.
- `store_follows`, `refresh_tokens`, `otp_codes`, `sub_admin_permissions`,
  `idempotency_keys` added as required supporting tables (implicit in scope).

---

## 5. API contracts

### 5.1 Response envelope (every endpoint)

```jsonc
// success
{ "ok": true, "data": <payload>, "meta": { /* pagination when list */ } }
// error
{ "ok": false, "error": { "code": "ORDER.NOT_FOUND", "fields": {"x":"..."}, "requestId": "req_..." } }
```
- Clients render localized text from `error.code` via `errors` namespace
  (§3.4). API never returns localized prose in `error.message`.
- **Implementation:** the success envelope is applied by the global
  `EnvelopeInterceptor` (controllers `return` the raw payload / `{data,meta}`
  tuple); the error envelope by the global `AllExceptionsFilter`. Controllers
  never build the envelope by hand.
- **Pagination (lists):** query `?page=1&limit=20&sort=field:asc&...filters`;
  `meta = { page, limit, total, totalPages }`. Default `limit=20`, max `100`.
- **Idempotency (writes that create money/orders):** header
  `Idempotency-Key`; the `IdempotencyInterceptor` (on routes marked
  `@Idempotent()`) stores + replays via `idempotency_keys`.
- **Locale:** `Accept-Language: fr|en` resolves prose-only responses + sets
  recipient default for any comms triggered (resolved in
  `RequestContextMiddleware`).

### 5.2 Error-code convention

`DOMAIN.REASON`, SCREAMING_SNAKE. Examples (full list lives in
`contracts/errorCodes.ts`): `AUTH.INVALID_CREDENTIALS`, `AUTH.OTP_EXPIRED`,
`AUTH.OTP_THROTTLED`, `AUTH.ACCOUNT_SUSPENDED`, `VALIDATION.FAILED`,
`CART.PROMO_INVALID`, `CART.PROMO_MIN_NOT_MET`, `CART.PROMO_EXPIRED`,
`CART.PROMO_USAGE_EXCEEDED`, `CART.PROMO_SCOPE_MISMATCH`,
`CHECKOUT.OUT_OF_STOCK`, `CHECKOUT.PRICE_CHANGED`, `CHECKOUT.COD_CAP_EXCEEDED`
(Δ2), `PAYMENT.DECLINED`, `PAYMENT.TIMEOUT`, `ORDER.NOT_FOUND`,
`ORDER.CANCEL_NOT_ALLOWED`, `STATE.ILLEGAL_TRANSITION`, `SELLER.NOT_APPROVED`
(Δ1), `RBAC.FORBIDDEN`, `RETURN.WINDOW_EXPIRED` (Δ5), `PAYOUT.BELOW_MINIMUM`
(Δ4), `COD.ALREADY_RECONCILED` (Δ2).

### 5.3 RBAC capability codes (from §4.3 data.md, Δ1-amended)

`browse_catalogue, place_order, manage_own_products, confirm_ready,
fulfil_tasks, warehouse_ops, approve_seller (Δ1: was approve_kyc),
authorise_refund, resolve_dispute, approve_payout, configure_settings,
manage_promos, manage_categories, manage_banners, manual_order_override,
view_audit_log, reconcile_cod (Δ2), takedown_review (Δ7)`. Sub-admin rows in
`sub_admin_permissions` grant the "scoped" capabilities. **Enforcement:**
controllers/handlers declare requirements with the `@Roles(...)` and/or
`@Capabilities(...)` decorators; `RolesGuard` reads that metadata via
`Reflector` and checks the actor's role + `sub_admin_permissions` rows,
throwing `RBAC.FORBIDDEN` (403) on failure. Public routes are marked
`@Public()` so `JwtAuthGuard` (registered globally) skips them.

### 5.4 Endpoint catalogue

Full catalogue mirrors §18 data.md **minus KYC endpoints, plus COD +
remittance/reconciliation**. Auth column = required capability or role.

**Auth & Account**
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/register` | none | buyer/seller self-register |
| POST | `/auth/login` | none | |
| POST | `/auth/otp/verify` | none | |
| POST | `/auth/otp/resend` | none | throttled |
| POST | `/auth/refresh` | refresh token | |
| POST | `/auth/logout` | jwt | revokes refresh |
| POST | `/auth/password/forgot` | none | |
| POST | `/auth/password/reset` | none | invalidates sessions |
| POST | `/auth/first-password` | jwt(must_set_password) | rider/warehouse |
| GET/PUT | `/me` | jwt | |
| PUT | `/me/language` | jwt | |
| GET/POST/PUT/DELETE | `/me/addresses` | buyer | |

**Catalogue (public)** — `GET /products`, `GET /products/:id`,
`GET /categories`, `GET /stores/:slug`, `GET /search`, `GET /home-feed`.

**Cart & Checkout (buyer)** — `GET/POST/PUT/DELETE /cart`,
`POST /cart/promo`, `POST /checkout` (reserve+create order; computes per-zone
delivery fee Δ3; rejects COD over cap Δ2), `POST /payments`
(stripe/airtel/**cod** — COD path returns order in AUTO_PROCESSING with
`pending_cod`), `POST /webhooks/stripe`, `POST /webhooks/airtel`.

**Orders (buyer)** — `GET /orders`, `GET /orders/:id` (per-parcel),
`POST /orders/:id/cancel`, `POST /orders/:id/reorder`,
`GET /orders/:id/tracking`.

**Post-purchase (buyer)** — `POST /returns` (Δ5 window enforced),
`GET /returns/:id`, `POST /reviews` (Δ7 auto-publish, verified-purchase),
`PUT /reviews/:id`, `GET/POST /disputes`, `GET/POST/DELETE /wishlist`,
`POST/DELETE /stores/:slug/follow`.

**Seller** — `POST /seller/register`, `GET/PUT /seller/storefront`,
`POST /seller/storefront/publish`, `GET/POST/PUT/DELETE /seller/products`,
`POST /seller/products/bulk`, `PUT /seller/variants/:id/stock`,
`GET /seller/orders`, `POST /seller/order-items/:id/ready`,
`POST /seller/order-items/:id/flag-unavailable`, `GET /seller/payouts`,
`POST /seller/payouts/request` (Δ4 $10 min enforced), `GET /seller/analytics`,
`POST /seller/disputes/:id/respond`.
*(Δ1: `POST /seller/kyc` removed entirely.)*

**Rider** — `POST /rider/login`, `POST /auth/first-password`,
`PUT /rider/availability`, `GET /rider/tasks`, `GET /rider/tasks/:id`,
`POST /rider/tasks/:id/accept`, `POST /rider/tasks/:id/status`,
`POST /rider/tasks/:id/pod` (COD: captures `cod_collected_at` Δ2),
`POST /rider/tasks/:id/fail`, `GET /rider/earnings`,
`GET /rider/cod/summary` (cash owed at shift end Δ2).

**Warehouse** — `GET /warehouse/inbound`, `POST /warehouse/receive`,
`POST /warehouse/batches`, `POST /warehouse/batches/:id/dispatch`,
`GET /warehouse/returns`, `POST /warehouse/returns/:id/disposition`,
`GET /warehouse/dashboard`, `POST /warehouse/batches/:id/reassign-rider` (Δ6
manual override), `GET /warehouse/cod/remittances` (Δ2),
`POST /warehouse/cod/remittances/:id/reconcile` (Δ2).

**Admin** — `GET /admin/sellers`,
`POST /admin/sellers/:id/approve`, `POST /admin/sellers/:id/reject` (Δ1: no
`request-docs`), `POST /admin/users/:id/suspend`, `POST /admin/users/:id/ban`,
`POST /admin/users/:id/reinstate`, `POST /admin/riders` (provision),
`POST /admin/warehouse-staff` (provision), `POST /admin/sub-admins`,
`GET /admin/orders`, `POST /admin/orders/:id/override`, `GET /admin/returns`,
`POST /admin/returns/:id/resolve`, `GET /admin/disputes`,
`POST /admin/disputes/:id/resolve`, `POST /admin/refunds`,
`GET /admin/payouts`, `POST /admin/payouts/:id/approve`,
`POST /admin/payouts/:id/reject`, `GET/POST/PUT /admin/promos`,
`GET/POST/PUT /admin/categories`, `GET/POST/PUT /admin/banners`,
`GET/PUT /admin/settings`, `PUT /admin/settings/fx` (Δ8 manual, audit-logged),
`POST /admin/reviews/:id/takedown` (Δ7), `GET /admin/cod/remittances` (Δ2),
`GET /admin/analytics`, `GET /admin/audit-log`.

**System** — `GET /config` (`{mode, profile, version}`), `GET /health`,
`GET /i18n/:locale/:namespace`.

---

## 6. Order state machine (implementation design)

Per §8 data.md, with the Δ2 COD path. **State is tracked per `OrderItem`
(`item_status`); the Order's `status` is a derived headline cached on `orders`
and recomputed on every item transition.**

### 6.1 OrderItem states
`PENDING_PAYMENT, PAID, AUTO_PROCESSING, AWAITING_SELLER_CONFIRMATION,
READY_FOR_PICKUP, RIDER_ASSIGNED, PICKED_UP, AT_WAREHOUSE, SORTED,
OUT_FOR_DELIVERY, DELIVERED` (+ branch/terminal: `CANCELLED, ON_HOLD,
FAILED_DELIVERY, RETURN_REQUESTED, RETURNED, REFUNDED, PARTIALLY_REFUNDED`).

### 6.2 Headline derivation (Order.status)
`OrderEngine.deriveHeadline(items)`:
1. all `DELIVERED` → `DELIVERED`.
2. all in {`CANCELLED`,`REFUNDED`} → `CANCELLED`/`REFUNDED`.
3. any `OUT_FOR_DELIVERY` → `OUT_FOR_DELIVERY` (partial flag if mixed).
4. else the **least-advanced** active item's stage (ordinal of §6.1 list).
This is the single function clients depend on; tested in unit + parity suites.

### 6.3 Transition table (engine guards)
Implements §8.2 data.md verbatim, with COD additions. Engine exposes
`OrderEngine.transition(itemId, event, actor, reason?)`; illegal transitions
throw `STATE.ILLEGAL_TRANSITION`; admin override is the only edge bypassing
guards (audit-logged with actor + reason).

| From | Event | To | Side effects |
|---|---|---|---|
| `PENDING_PAYMENT` | payment captured | `PAID` | reservation confirmed; receipt |
| `PENDING_PAYMENT` | failed / TTL expiry | `CANCELLED` | reservation released; stock restored; cart preserved |
| **(COD Δ2)** placement | order placed with provider=cod, ≤ cap | `AUTO_PROCESSING` | payment `pending_cod`; **no capture**; stock committed |
| `PAID` | stock ok | `AUTO_PROCESSING` | inventory committed; **split per seller** |
| `PAID` | item OOS at commit | item `CANCELLED` (rest proceeds) | partial refund |
| `AUTO_PROCESSING` | notify sellers | `AWAITING_SELLER_CONFIRMATION` | per-seller fan-out |
| `AWAITING_SELLER_CONFIRMATION` | seller "Package Ready" | `READY_FOR_PICKUP` | pickup task created |
| `AWAITING_SELLER_CONFIRMATION` | flag unavailable | item `CANCELLED` | refund; stock corrected; logged |
| `AWAITING_SELLER_CONFIRMATION` | SLA no-response | `ON_HOLD` | admin alert; auto-cancel per policy |
| `READY_FOR_PICKUP` | engine auto-assigns rider (Δ6 zone-based) | `RIDER_ASSIGNED` | rider notified |
| `RIDER_ASSIGNED` | rider Collected | `PICKED_UP` | |
| `PICKED_UP` | rider At Warehouse | `AT_WAREHOUSE` | enters pipeline |
| `AT_WAREHOUSE` | operator sorts | `SORTED` | added to batch |
| `SORTED` | operator dispatches batch | `OUT_FOR_DELIVERY` | buyer notified; live tracking |
| `OUT_FOR_DELIVERY` | POD captured | `DELIVERED` | **seller_earnings accrued** (COD: `cod_collected_at` set, accrual gated on reconcile Δ2); review prompt |
| `OUT_FOR_DELIVERY` | attempt fails | `FAILED_DELIVERY` | reason logged; back to warehouse |
| `FAILED_DELIVERY` | reschedule | `SORTED`/`OUT_FOR_DELIVERY` | re-batched; attempts++ |
| `FAILED_DELIVERY` | max attempts | `ON_HOLD` | admin disposition |
| `DELIVERED` | return requested (≤7d Δ5) | `RETURN_REQUESTED` | admin queue; window guard |
| `RETURN_REQUESTED` | admin approve → intake | `RETURNED` → `REFUNDED`/`PARTIALLY_REFUNDED` | platform-paid return logistics Δ5; refund after condition check |
| `RETURN_REQUESTED` | admin reject | `DELIVERED` | reason |
| any | admin override | target | audit-logged |

**COD reconciliation path (Δ2):** on `DELIVERED` for a COD item, payment stays
`pending_cod`, `seller_earnings.status = pending` but **not eligible for
clearance** until `CodReconciliationService.reconcile()` marks the rider's
`cod_remittances` row `reconciled`; only then payment → `captured`, earnings
start the 48h clearance clock (Δ4).

---

## 7. Platform permissions

### Mobile (iOS — `Info.plist`)
- Customer App: `NSLocationWhenInUseUsageDescription` (FR + EN via
  InfoPlist.strings) — "Pour estimer la livraison et suivre votre colis." /
  "To estimate delivery and track your parcel."; `NSCameraUsageDescription` /
  `NSPhotoLibraryUsageDescription` — return/review photos; push via APNs.
- Rider App: `NSLocationWhenInUseUsageDescription` **and**
  `NSLocationAlwaysAndWhenInUseUsageDescription` (live tracking on delivery
  legs); `NSCameraUsageDescription` (POD photo/signature);
  `NSContactsUsageDescription` not needed (tap-to-call uses `tel:` URL, no
  permission).

### Mobile (Android — `AndroidManifest.xml`)
- Customer: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `CAMERA`,
  `READ_MEDIA_IMAGES`, `INTERNET`, `POST_NOTIFICATIONS` (Android 13+).
- Rider: above + `ACCESS_BACKGROUND_LOCATION` (foreground-service location for
  active delivery), `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`,
  `CALL_PHONE` not required (use dialer intent).
- Runtime requests: location (on first tracking/availability), camera (on POD/
  review), notifications (on first launch, Android 13+). Background location
  requested **only** when rider goes online, with rationale dialog.

### Web (3 React apps)
- **CSP:** `default-src 'self'`; `connect-src 'self' https://api.somba.cd
  https://api.stripe.com`; `img-src 'self' data: https://<cdn>`;
  `script-src 'self' https://js.stripe.com`; `frame-src https://js.stripe.com`
  (Stripe Elements); `style-src 'self' 'unsafe-inline'` (token CSS vars).
- **Cookies:** refresh token in `HttpOnly; Secure; SameSite=Strict` cookie;
  access token in memory (Zustand, not persisted). CSRF: double-submit token
  on refresh endpoint.
- **CORS:** allowed origins = the three web app subdomains only
  (`seller.somba.cd`, `warehouse.somba.cd`, `admin.somba.cd`); credentials
  enabled; methods GET/POST/PUT/DELETE; `Idempotency-Key` + `Accept-Language`
  in allowed headers.
- **OAuth scopes:** none (custom JWT auth; no third-party login in v1).

---

## 8. State management & client architecture

- **Web state:** TanStack Query (server cache, retries, optimistic mutations)
  + Zustand (session/access-token, locale, UI). Query keys namespaced per
  domain; mutations invalidate the affected keys.
- **Mobile state:** Riverpod (`AsyncNotifier` per feature) + dio for transport.
- **Caching:** TanStack Query staleTime 30s for lists, 0 for order tracking
  (poll every 10s while order active); Flutter caches catalogue with
  Riverpod + `keepAlive`; tracking screen polls `/orders/:id/tracking`.
- **Optimistic UI policy:** optimistic for low-risk toggles (wishlist,
  read/unread, availability). **Never** optimistic for money/state-machine
  actions (checkout, payment, ready-for-pickup, POD, reconcile) — show
  pending state, await server truth.
- **Offline:** read-only catalogue cache on mobile; all writes require
  connectivity (queued POD retry on transient failure with idempotency key).

---

## 9. Design system — "Malachite & Copper" (definitive)

> **Amendment A2: the architect owns the design system in full.** The client
> logo is ignored; we ship a self-designed typographic wordmark and a
> definitive (no longer "placeholder") token set. These values are final —
> developers implement them verbatim and make **zero** design decisions.
> Tokens still live in one place (`packages/ui-web/tokens.css` web /
> `mobile/*/lib/core/theme/tokens.dart` mobile) so a future re-skin is a
> one-file change, but the values below are the shipping defaults.

### 9.0 Concept

The DRC is the world's malachite-and-copper heartland; Kinshasa and
Lubumbashi trade is loud, warm, and human. The identity is **"Malachite &
Copper": a deep mineral-green foundation with a hot copper accent, set in a
characterful grotesque.** Trustworthy and premium (deep greens read as
stability + money in the local market), with copper as the single "act now"
colour (CTAs, prices, live states). This is deliberately *not* the AI-default
(no Inter, no purple-on-white, no flat pastel). One memorable thing: the
**copper price tag** — every monetary amount and primary CTA carries the
copper accent, so "value" is visually consistent across all five surfaces.

### 9.1 Wordmark (self-designed, no external asset)

- **Wordmark:** `Somba&Teka` set in **Bricolage Grotesque, weight 800**,
  letter-spacing `-0.02em`. The word **"Somba"** in `--color-primary`
  (malachite), the **"&"** in `--color-accent` (copper), **"Teka"** in
  `--color-ink`. ("Somba" = *buy*, "Teka" = *sell* in Lingala — the ampersand
  is the marketplace pivot, hence the accent colour.)
- **Lockup spacing:** no spaces around `&` in the wordmark; cap height aligns
  to the 4-pt baseline grid.
- **App icon / favicon:** a rounded-square tile (`--radius-lg`, 16px) filled
  `--color-primary`, centred copper ampersand `&` in Bricolage Grotesque 800
  at 64% tile height. Provide at 1024² master; export the standard
  iOS/Android/web icon sizes.
- **Monochrome fallback:** all-`--color-ink` wordmark for single-colour
  contexts (invoices, email plain headers).
- **Clear space:** minimum padding around the wordmark = the cap height of the
  "S", on all four sides.

### 9.2 Typography (final)

- **Display / wordmark / headings:** **Bricolage Grotesque** (open-source, SIL
  OFL; full Latin-1 + Latin Extended-A → all FR diacritics é è ê à ç ù ô î ).
  Weights used: 600 (headings), 700 (section titles), 800 (wordmark + hero).
- **Body / UI / data:** **Hanken Grotesk** (open-source, SIL OFL; excellent
  small-size legibility for dense Warehouse/Admin tables; full FR coverage).
  Weights used: 400 (body), 500 (labels/buttons), 600 (emphasis), 700 (table
  headers / KPI numerals).
- **Numerals:** Hanken Grotesk **tabular figures** (`font-feature-settings:
  "tnum" 1`) everywhere money, quantities, or table columns appear.
- **Fallback stack:** `"Bricolage Grotesque", "Hanken Grotesk", ui-sans-serif,
  system-ui, sans-serif`. No Inter, no Roboto, no system-default as primary.
- **Loading (web):** self-host both families as `woff2` (`font-display: swap`),
  served from each app's `/fonts`; preload the two most-used cuts
  (Hanken 400, Hanken 500). **Loading (mobile):** bundle the `ttf` cuts in
  `assets/fonts/` and declare in `pubspec.yaml`.
- **Type scale (`--text-*`, rem; line-height):** `xs 0.75/1.4`, `sm 0.875/1.45`,
  `base 1.0/1.55`, `md 1.125/1.5`, `lg 1.25/1.4`, `xl 1.5/1.3`, `2xl 1.875/1.25`,
  `3xl 2.25/1.2`, `4xl 3.0/1.15`. Headings use Bricolage; everything `md` and
  below uses Hanken.
- **Bilingual length:** FR runs ~15–20% longer than EN — **no fixed-width text
  containers**; buttons and chips size to content with `min-width`, never fixed
  width; tables allow 2-line wrap in header cells.

### 9.3 Colour tokens (final hex)

**Brand & neutrals**
| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#0B5C45` | Malachite — brand, headers, primary surfaces-on-dark |
| `--color-primary-hover` | `#094B38` | Primary hover/pressed |
| `--color-primary-soft` | `#E4F0EB` | Primary tint — selected rows, info banners, chips bg |
| `--color-accent` | `#B5651D` | Copper — CTAs, prices, links, active nav |
| `--color-accent-hover` | `#964F12` | Copper hover/pressed |
| `--color-accent-soft` | `#F7E9DA` | Copper tint — price-tag bg, promo highlight |
| `--color-ink` | `#16201C` | Primary text |
| `--color-ink-2` | `#3D4B45` | Secondary text |
| `--color-muted` | `#6B7B73` | Tertiary text, placeholders, disabled label |
| `--color-line` | `#E3E8E5` | Borders, dividers, table gridlines |
| `--color-surface` | `#FFFFFF` | Cards, inputs, sheets |
| `--color-bg` | `#F6F8F7` | App background (warm-neutral, never pure white) |
| `--color-bg-inverse` | `#0B1714` | Dark headers (Rider map header, splash) |
| `--color-on-primary` | `#FFFFFF` | Text/icon on `--color-primary` |
| `--color-on-accent` | `#FFFFFF` | Text/icon on `--color-accent` |

**Semantic / status (also drives the order state-machine chips, §9.6)**
| Token | Hex | Use |
|---|---|---|
| `--color-success` | `#1E8E5A` | Delivered, paid, reconciled, approved |
| `--color-success-soft` | `#E3F2EA` | Success chip bg |
| `--color-warning` | `#C8881A` | On-hold, awaiting action, pending |
| `--color-warning-soft` | `#FBF0DA` | Warning chip bg |
| `--color-danger` | `#C2401C` | Failed, cancelled, rejected, refunded |
| `--color-danger-soft` | `#F8E4DC` | Danger chip bg |
| `--color-info` | `#1F6F8B` | In-transit, informational |
| `--color-info-soft` | `#E1EFF3` | Info chip bg |
| `--color-neutral` | `#6B7B73` | Draft, archived, closed |
| `--color-neutral-soft` | `#EEF1EF` | Neutral chip bg |

### 9.4 Spacing, radius, shadow, motion (final)

- **`--space-*` (4-pt scale, px):** `0` 0 · `1` 4 · `2` 8 · `3` 12 · `4` 16 ·
  `5` 20 · `6` 24 · `8` 32 · `10` 40 · `12` 48 · `16` 64. Use only these.
- **`--radius-*` (px):** `sm` 6 · `md` 10 · `lg` 16 · `xl` 24 · `pill` 999.
  Cards `lg`; inputs/buttons `md`; chips `pill`; sheets/modals `xl`.
- **`--shadow-*`:**
  `xs` `0 1px 2px rgba(11,23,20,.06)` (inputs);
  `sm` `0 2px 6px rgba(11,23,20,.08)` (cards);
  `md` `0 8px 24px rgba(11,23,20,.12)` (popovers/dropdowns);
  `lg` `0 16px 48px rgba(11,23,20,.18)` (modals/sheets).
  No coloured glows.
- **`--motion-*`:** duration `fast` 120ms · `base` 200ms · `slow` 320ms;
  easing `standard` `cubic-bezier(.2,0,0,1)` · `emphasis`
  `cubic-bezier(.2,0,0,1.2)` (overshoot for success confirmations only).
  Respect `prefers-reduced-motion` → durations collapse to 0.
- **Focus ring (a11y, all interactive):** `0 0 0 3px rgba(181,101,29,.40)`
  (copper at 40%), offset 2px. Minimum tap target 44×44 (web) / 48×48 (mobile).

### 9.5 Per-app surface identity (one token base, per-surface density)

| Surface | Density token | Accent emphasis | Notes |
|---|---|---|---|
| Customer App (Flutter) | `comfortable` (base scale) | Copper-forward: prices + CTAs in copper, malachite header | Warm shopping; hero banners; product cards `--radius-lg`, `--shadow-sm` |
| Rider App (Flutter) | `glanceable` (1.25× type, 56px buttons) | High-contrast: dark `--color-bg-inverse` map header, copper "Navigate/Collected/Delivered" buttons | One-hand, map-forward, minimal text per screen |
| Seller Portal (React) | `comfortable` | Malachite chrome, copper CTAs/KPIs | Clean dashboard; left nav malachite |
| Warehouse Console (React) | `compact` (0.9× row height, `--text-sm` tables) | Status-colour-forward; copper only on primary action | Scan-first, dense tables, 44px tap targets retained |
| Admin Dashboard (React) | `compact` | Status-colour-forward, malachite chrome | Data-dense control room |

A single `data-density="comfortable|compact"` attribute on the app root (web)
/ a `Density` theme extension (mobile) switches row heights and base font; all
other tokens are shared.

### 9.6 StatusChip colour map (order state machine, §6.1)

The shared `StatusChip` maps each `item_status`/headline code to a
status-token pair `{ fg, bg }`. **This table is canonical** — used by web
`StatusChip` and Flutter `StatusChip` identically; labels come from
`enums:orderStatus.<CODE>`.

| Code | fg / bg tokens |
|---|---|
| `PENDING_PAYMENT` | warning / warning-soft |
| `PAID`, `AUTO_PROCESSING` | info / info-soft |
| `AWAITING_SELLER_CONFIRMATION` | warning / warning-soft |
| `READY_FOR_PICKUP`, `RIDER_ASSIGNED`, `PICKED_UP`, `AT_WAREHOUSE`, `SORTED` | info / info-soft |
| `OUT_FOR_DELIVERY` | accent / accent-soft (copper — the "live" state) |
| `DELIVERED` | success / success-soft |
| `ON_HOLD` | warning / warning-soft |
| `FAILED_DELIVERY` | danger / danger-soft |
| `RETURN_REQUESTED`, `RETURNED` | info / info-soft |
| `CANCELLED`, `REFUNDED`, `PARTIALLY_REFUNDED` | danger / danger-soft |

### 9.7 Tokens-to-Tailwind / Flutter binding

- **Web:** `packages/ui-web/tokens.css` defines every `--*` variable on
  `:root`; `tailwind.config` in each app maps theme keys to the variables
  (`colors.primary` → `var(--color-primary)`, etc.) so utilities like
  `bg-primary text-on-primary` resolve to tokens. No raw hex in app code.
- **Mobile:** `mobile/*/lib/core/theme/tokens.dart` exposes a `const`
  `SombaTokens` class (Color/double constants mirroring the table) and a
  `ThemeData` built from it; widgets read `Theme.of(context)` /
  `SombaTokens.*`. No raw `Color(0x...)` in feature code.

### 9.8 Shared components (`packages/ui-web`)

Button (primary=copper, secondary=malachite-outline, ghost, danger), Input /
Select / Textarea (with zod error display), StatusChip (§9.6 map),
DataTable (sortable / paginated, `compact`-aware), Modal, Toast, EmptyState,
Skeleton, CurrencyAmount (USD primary + CDF secondary, tabular figures),
PriceTag (copper, `--color-accent-soft` bg), LanguageSwitcher (FR/EN),
Wordmark (renders §9.1). **Bilingual-ready:** no fixed-width text containers;
all copy from i18n keys; date/number/currency via formatters.

---

## 10. Security baseline

- **Auth:** custom JWT — short-lived access (15 min) + refresh (30 days,
  rotating, hashed in `refresh_tokens`). Forced logout on password change /
  suspension (revoke all refresh tokens). Account states gate login.
- **Passwords:** argon2id (fallback bcrypt cost 12).
- **Input validation:** zod schemas in `contracts`, enforced by the global
  `ZodValidationPipe` on every body/query/param; output encoding; parameterised
  queries (Knex) — no raw SQL interpolation. (class-validator/class-transformer
  remain available for any DTO-shape coercion; zod is the contract authority.)
- **Secrets:** all keys in env, validated at boot by `ConfigModule`'s zod
  validate fn (`config/env.validation.ts`); never in code or fixtures.
- **Rate limiting:** auth/otp/payment buckets via `@nestjs/throttler` named
  throttlers, applied per-route with `@Throttle()`; OTP attempt throttle +
  lockout (`otp_codes.attempts`).
- **Audit logging:** `AuditService.record()` on every sensitive action
  (approvals, payouts, refunds, overrides, suspensions, FX/settings changes,
  COD reconciliation, review takedown) with before/after JSON snapshots.
- **PII / payments:** no card data stored (Stripe Elements/tokens); HTTPS
  everywhere; least-privilege via RBAC; soft-delete + restore.

---

## 11. Testing strategy

- **Unit (Jest + `@nestjs/testing`, backend):** services in isolation using
  NestJS `Test.createTestingModule` with repository/integration tokens stubbed
  — `OrderEngineService` transitions + headline derivation, `CommissionService`,
  `PromoService` validation branches, `CodReconciliationService`, money/FX
  formatters. (Jest is the NestJS default; web/mobile keep Vitest/flutter_test.)
- **Contract / parity suite (the delivery gate, §2.10 data.md):** the SAME
  API-contract test file (Jest + `supertest` against a booted Nest app via
  `Test.createTestingModule(...).createNestApplication()`) runs against
  `DATA_SOURCE_MODE=mock` and `=live` (CI matrix); asserts identical status
  codes + response schemas (zod parse of every response). No endpoint is "done"
  until both pass. This is gate #1.
- **Integration (backend):** route → controller → service → repository against
  a seeded test DB (live) and seeded mock store; webhook reconciliation,
  reservation TTL sweep, payout clearance.
- **Web (Vitest + Testing Library):** component + hook tests; i18n
  completeness test (every key present in both `fr` and `en`).
- **Mobile (flutter_test):** widget tests for critical screens (checkout,
  POD, tracking); golden tests for status chips in both locales.
- **E2E (Playwright, web apps):** seller approval → product → order →
  fulfilment happy path against mock mode.
- **i18n gate (gate #2):** automated check that no namespace key is missing in
  either locale, run in CI for `/locales` and Flutter assets.

---

## 12. CI / CD & deployment

- **Environments:** dev (local, mock by default), staging (VPS, live MySQL +
  seeded), production (VPS, live MySQL).
- **Pipeline (GitHub Actions):** per PR — lint + typecheck + unit + the
  **mock/live parity matrix** + i18n completeness gate; build artifacts.
  On merge to `main` → deploy staging (migrate + optional seed + restart via
  PM2); manual promote to production.
- **Mode switch in ops:** change `DATA_SOURCE_MODE`, run `npm run db:migrate`
  + optional `db:seed`, restart API (§2.8 data.md). No client rebuild.
- **Rollback:** keep previous build artifact + PM2 `reload` to prior release;
  DB migrations are reversible (`down` per migration); nightly MySQL backup.
- **Hosting:** nginx (TLS, reverse proxy, static React bundles per subdomain),
  Node API under PM2, MySQL local/managed, node-cron jobs in-process,
  uploads to local disk (v1) abstracted behind a storage interface for later
  object-storage swap.

---

## 13. Phase breakdown

Each phase is a shippable PR cycle. Phases are sequential; the architect
re-reads shipped code before planning the next. Detailed plans come later, one
at a time. Full list + acceptance criteria live in
`docs/agents/epics/somba.md`.

| # | Phase | Slug | Depends on | Shipping outcome |
|---|-------|------|-----------|------------------|
| 1 | Foundations: monorepo, contracts, dual-mode skeleton, auth, RBAC, i18n base, mock store + integration factory, `/config`/`/health`, seed data | `somba-p1-foundations` | — | API boots in mock mode; auth + RBAC + envelope + parity harness working; `/mock-data` seeded |
| 2 | Catalogue + cart + checkout + order engine + payments (incl. COD Δ2) + reservation/TTL — backend, mock mode | `somba-p2-commerce-core` | P1 | Full purchase + multi-seller split + state machine + COD, demoable via API in mock |
| 3 | Fulfilment: seller-ready → rider assign (Δ6) → warehouse receive/sort/dispatch → delivery/POD → returns (Δ5) → COD reconciliation (Δ2) — backend, mock | `somba-p3-fulfilment` | P2 | End-to-end chain works in mock incl. failed delivery, returns, remittance |
| 4 | Finance: commission (Δ4) + seller_earnings clearance + payout lifecycle + rider earnings + analytics aggregation — backend, mock | `somba-p4-finance` | P3 | Payouts, commission, rider earnings, dashboards data ready |
| 5 | Customer App (Flutter) — all §9 flows against mock API | `somba-p5-customer-app` | P2 (tracking needs P3) | Buyer app feature-complete, bilingual, against mock |
| 6 | Seller Portal (React) — all §10 flows (Δ1 approval) against mock | `somba-p6-seller-portal` | P4 | Seller web feature-complete |
| 7 | Rider App (Flutter) — all §11 flows (POD, COD collect, earnings) against mock | `somba-p7-rider-app` | P3 | Rider app feature-complete |
| 8 | Warehouse Console (React) — all §12 flows (Δ6 reassign, Δ2 reconcile) against mock | `somba-p8-warehouse-console` | P3 | Warehouse web feature-complete |
| 9 | Admin Dashboard (React) — all §13 flows (Δ1/Δ7/Δ8, settings Δ2/3/4/5) against mock | `somba-p9-admin-dashboard` | P4 | Admin web feature-complete |
| 10 | Live MySQL cutover: SQL repositories for every entity, migrations, seeder, parity suite green in live | `somba-p10-live-cutover` | P2–P4 | All endpoints pass parity in both modes (delivery gate #1) |
| 11 | Real integrations: Stripe/Airtel/FCM/Twilio/Maps/SMTP adapters + webhooks + reconciliation jobs | `somba-p11-integrations` | P10 | Production integrations live behind the factory |
| 12 | Hardening & deploy: rate limiting, audit completeness, E2E, i18n gate, VPS deploy + CI/CD | `somba-p12-hardening-deploy` | P5–P11 | Staging deployed, gates green, release-ready |

---

## 14. Approval
**Approved by Waseem on 2026-06-07** with two amendments, both folded into the
sections above:
- **A1 — Backend = NestJS (TypeScript) on Express.** §1, §1.1, §2.1, §5.1,
  §5.3, §10, §11 reworked: NestJS modules per domain; DI `useFactory`
  providers select Mock vs Sql repositories and Mock vs Real integration
  adapters from `DATA_SOURCE_MODE`; guards (JWT + RBAC), interceptors
  (envelope/idempotency/audit), pipes (zod validation), `@nestjs/schedule`
  jobs, `@nestjs/config` env, `@nestjs/throttler` rate limiting. Schema,
  endpoints, state machine, i18n and the dual-mode parity gate are unchanged.
- **A2 — Design system finalised by the architect** (§9): definitive
  "Malachite & Copper" identity, self-designed `Somba&Teka` wordmark, final
  colour/type/spacing/radius/shadow/motion tokens; client logo ignored.

Status: `ARCH_APPROVED`. Phase sequencing confirmed backend-first
(P1–P4 backend in mock mode → P5–P9 frontends → P10–P12 live cutover,
integrations, hardening).
