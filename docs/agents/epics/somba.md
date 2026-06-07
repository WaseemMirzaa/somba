---
epic: somba
project: somba
mode: SCRATCH
status: APPROVED          # DRAFT | APPROVED | IN_PROGRESS | DONE
owner: project-manager
updated: 2026-06-07
approved_by: Waseem
approved_on: 2026-06-07
---

# Somba&Teka — Build Epic

## Goal
Deliver the Somba&Teka multi-vendor marketplace with end-to-end owned
fulfilment for Kinshasa & Lubumbashi: six products (Customer App + Rider App
in Flutter, Seller Portal + Warehouse Console + Admin Dashboard in React, and
a NestJS (TypeScript, on Express) + MySQL API + order engine) sharing one
backend. The build is
**dual-mode** (mock JSON ↔ live MySQL, config-switchable — priority gate),
**bilingual FR/EN** (gate #2), USD+CDF dual currency, and implements the eight
client deltas (Δ1 KYC→approval, Δ2 COD, Δ3 per-zone fee, Δ4 commission/payouts,
Δ5 7-day platform-paid returns, Δ6 zone auto-assign, Δ7 auto-publish reviews,
Δ8 manual FX). Architecture: `docs/agents/architecture/somba.md`.

## Scope summary
- **In scope:** all features/flows/screens/entities/endpoints in `data.md`
  Parts C & D, as amended by Δ1–Δ8; dual-mode runtime with parity suite;
  full FR/EN i18n; mock + real integration adapters; VPS deploy + CI/CD.
- **Out of scope:** custom seller domains; customer web storefront; machine
  translation of seller content; third-party provider fees; anything not in
  `data.md`/the architecture spec (separately-priced milestone).

## Phases
Each phase is a shippable slice with its own scope → plan → build → review → PR
cycle. Phases run sequentially; the architect re-reads shipped code before
planning the next. Phases 1–4 build the backend in **mock mode** first
(decoupling clients from the DB per `data.md` §2.1); 5–9 build each frontend
against the stable mock contract; 10–12 cut over to live MySQL, wire real
integrations, and harden/deploy.

| #  | Phase | Status | Slug | Depends on | Notes |
|----|-------|--------|------|-----------|-------|
| 1  | Foundations | ACTIVE | `somba-phase1-foundations` | — | NestJS monorepo, contracts, dual-mode DI skeleton, auth/RBAC guards, i18n base, mock store + integration factory, `/config`+`/health`, seed `/mock-data` |
| 2  | Commerce core (backend, mock) | PLANNED | `somba-p2-commerce-core` | P1 | catalogue, cart, checkout, order engine + state machine, payments incl. COD (Δ2), reservation TTL, per-zone fee (Δ3) |
| 3  | Fulfilment (backend, mock) | PLANNED | `somba-p3-fulfilment` | P2 | seller-ready → rider auto-assign (Δ6) → warehouse receive/sort/dispatch → POD → returns (Δ5) → COD reconciliation (Δ2), failed-delivery |
| 4  | Finance (backend, mock) | PLANNED | `somba-p4-finance` | P3 | commission (Δ4), seller_earnings + 48h clearance, payout lifecycle, rider earnings, analytics aggregation |
| 1.5| Web Foundation (React) | ACTIVE | `somba-web-foundation` | P1 only | **Started ahead of P5 order at Waseem's direction.** Shared `packages/ui-web` React design-system + `apps/seller-portal` auth/account shell (register/OTP/login/forgot/reset/first-password/profile/language/address CRUD) wired to the merged P1 mock API, FR/EN, Malachite&Copper tokens. **Scoped to P1 contracts ONLY** to stay buildable (no catalogue/cart/order endpoints exist yet). Zero shared files with `apps/api` — does not collide with Phase-1 QA. Plan: `docs/agents/plans/somba-web-foundation.md`. |
| 5  | Customer App (Flutter) | PLANNED | `somba-p5-customer-app` | P2 (+P3 for tracking) | all §9 flows, bilingual, against mock API |
| 6  | Seller Portal (React) | PLANNED | `somba-p6-seller-portal` | P4 | all §10 flows incl. Δ1 approval onboarding |
| 7  | Rider App (Flutter) | PLANNED | `somba-p7-rider-app` | P3 | all §11 flows incl. POD, COD cash collect, earnings |
| 8  | Warehouse Console (React) | PLANNED | `somba-p8-warehouse-console` | P3 | all §12 flows incl. Δ6 reassign, Δ2 reconcile |
| 9  | Admin Dashboard (React) | PLANNED | `somba-p9-admin-dashboard` | P4 | all §13 flows incl. Δ1/Δ7/Δ8 + settings Δ2/3/4/5 |
| 10 | Live MySQL cutover | PLANNED | `somba-p10-live-cutover` | P2–P4 | SQL repositories for every entity, migrations, seeder, parity suite green in live (gate #1) |
| 11 | Real integrations | PLANNED | `somba-p11-integrations` | P10 | Stripe/Airtel/FCM/Twilio/Maps/SMTP adapters + webhooks + reconciliation jobs |
| 12 | Hardening & deploy | PLANNED | `somba-p12-hardening-deploy` | P5–P11 | rate limiting, audit completeness, E2E, i18n gate, VPS + CI/CD |

Phase status: `PLANNED → ACTIVE → MERGED`.

### Phase acceptance criteria

**P1 Foundations** — API boots in mock mode; `npm run` workspaces wired;
`contracts` package exports DTO/zod/error-code/enum sets; RepositoryFactory +
IntegrationFactory select mock by flag; `/mock-data` loads into in-memory store
with relational resolvers; auth (register/login/OTP/refresh/reset), account
states, JWT, RBAC middleware, RBAC capability codes all working; response
envelope + idempotency + validation + rate-limit middleware in place;
`/config` returns `{mode,profile,version}`; `/health` green; i18n base
(`/locales/{fr,en}` namespaces, `enums.json` codes, `errors.json`); parity test
harness runs (even if few endpoints yet). FR/EN coverage for all P1 strings.

**P2 Commerce core** — `GET /products|/categories|/stores|/search|/home-feed`,
cart CRUD, `/cart/promo` (all branches), `/checkout` (reserve + per-zone fee
Δ3 + COD cap Δ2), `/payments` (stripe/airtel/cod), order engine performs
multi-seller split, state machine transitions enforced, headline derivation
correct, reservation TTL sweep cancels + restores stock; COD orders enter
AUTO_PROCESSING with `pending_cod`. Mock-mode parity-ready; FR/EN labels.

**P3 Fulfilment** — seller ready/flag-unavailable; zone-based rider
auto-assign + manual reassign (Δ6); rider task status + POD (OTP/photo/
signature) + COD collect; warehouse receive (with exceptions)/sort/batch/
dispatch; failed-delivery + reschedule + max-attempts; returns request
(7-day window Δ5) → admin approve → intake → refund; COD remittance +
reconciliation (Δ2) gating payout accrual. FR/EN; mock parity-ready.

**P4 Finance** — commission default + per-seller override (Δ4); seller_earnings
accrual on delivery with 48h clearance; payout request ($10 min Δ4) → admin
approve/reject → paid; rider earnings accrual + weekly period; analytics
aggregation endpoints (KPIs by period + city). FR/EN; mock parity-ready.

**P5 Customer App** — every §9 flow (guest→register→purchase, multi-seller
tracking, address book, search/filter/no-results, wishlist, promo, payment
retry, cancel, return, partial delivery, reorder, review, notifications,
language switch, session expiry, account deletion); USD+CDF; FR/EN switcher;
demo-data badge in mock; runs fully against mock API.

**P6 Seller Portal** — every §10 flow with Δ1 approval onboarding (no KYC
docs); storefront preview/publish; product CRUD + variants + bilingual
authoring; bulk CSV import with error report; order fulfilment + partial;
payout lifecycle; dispute response; analytics. FR/EN; against mock.

**P7 Rider App** — every §11 flow: first-login password set, availability
toggle, pickup + delivery legs, batch sequencing, POD, COD cash collect +
shift summary, failed delivery, tap-to-call, earnings. Location/camera/
notification permissions wired. FR/EN; against mock.

**P8 Warehouse Console** — every §12 flow: inbound receive + exceptions,
sort + batch + dispatch + sequence, rider reassign (Δ6), returns intake +
disposition, aged-parcel + reconciliation dashboards, COD remittance
reconcile (Δ2). FR/EN; against mock.

**P9 Admin Dashboard** — every §13 flow: seller approval (Δ1), user mgmt +
suspend/ban, sub-admin scoping, order oversight + override, returns/disputes
+ refund authorisation, payout approval, promo/category/banner mgmt, platform
settings (commission Δ4, delivery fee Δ3, COD cap Δ2, returns policy Δ5,
payout schedule Δ4, FX Δ8), review takedown (Δ7), analytics + audit log.
FR/EN; against mock.

**P10 Live cutover** — SQL repository for every §17 entity; migrations create
the full schema (§4 of arch spec); seeder loads `/mock-data` into MySQL;
**parity suite green: every endpoint returns identical contracts in mock and
live** (delivery gate #1). No client change required to switch.

**P11 Real integrations** — Real adapters for Stripe, Airtel Money, FCM,
Twilio, Maps, SMTP behind the IntegrationFactory; webhook endpoints + signature
verification + idempotent reconciliation; reconciliation/retry jobs. Mock
adapters remain default for demo/CI.

**P12 Hardening & deploy** — rate limiting on auth/OTP/payment verified; audit
log covers every sensitive action; E2E (Playwright) happy path green; i18n
completeness gate green (no missing FR/EN key); VPS provisioned (nginx + PM2 +
MySQL + cron); CI/CD pipeline with parity matrix + i18n gate; staging deployed;
rollback procedure documented. All seven §19.2 delivery gates satisfied.

## Cross-cutting concerns
- **Permissions & integrations (architect owns):** mobile location/camera/
  notifications + rider background location; web CSP/cookies/CORS; six
  integration adapters with mock + real implementations (arch spec §7, §6).
- **Performance budgets:** paginated lists (default 20/max 100); indexed hot
  paths (orders by status, products by category/seller); image optimisation/
  lazy-load; tracking poll 10s; web Core Web Vitals respected.
- **Testing strategy:** unit (Vitest/flutter_test) + integration + **mock/live
  parity suite (gate #1)** + i18n completeness (gate #2) + Playwright E2E
  (arch spec §11).
- **Deployment / environments:** dev (mock) / staging (live, seeded) /
  production (live); Linux VPS, nginx + PM2 + MySQL + node-cron; GitHub
  Actions CI/CD (arch spec §12).

## Decisions log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-07 | Monorepo (npm workspaces) + Flutter siblings; shared `contracts` package | Keep dual-mode contract, i18n keys, and API types in lock-step across all 6 products |
| 2026-06-07 | Backend in TypeScript | Share `contracts` types with React apps; enforce repository interfaces at compile time (strengthens `data.md` §0.5) |
| 2026-06-07 (A1) | Backend framework = **NestJS on Express** | Waseem-approved amendment. Express underneath satisfies "Node.js + Express"; NestJS DI/guards/interceptors/pipes/schedule make the dual-mode factory, RBAC, envelope, idempotency, audit and jobs first-class. Schema/endpoints/state-machine/i18n/parity-gate unchanged. |
| 2026-06-07 (A2) | Design system finalised by architect ("Malachite & Copper"), client logo ignored | Waseem-approved amendment. Definitive tokens + self-designed `Somba&Teka` wordmark; Bricolage Grotesque + Hanken Grotesk; malachite/copper palette; status colours drive order-chip map. Developers make zero design decisions. |
| 2026-06-07 | Backend-mock-first phasing (P1–P4 before frontends) | `data.md` §2.1 — build/demo all UX against a stable mock contract before any DB/integration work |
| 2026-06-07 | String VARCHAR(40) prefixed PKs | Match stable prefixed fixture IDs in `/mock-data`; identical id strategy across mock and live (parity) |
| 2026-06-07 | COD skips PENDING_PAYMENT; accrual gated on reconciliation | Δ2 — cash captured at warehouse reconcile, not checkout |
| 2026-06-07 | New `seller_earnings` ledger table | Support Δ4 commission + 48h clearance math (implicit in master scope) |
| 2026-06-07 | Live cutover + real integrations as their own late phases (P10/P11) | Parity is a single auditable gate; integrations swap behind the factory without touching clients |
| 2026-06-08 | **Web Foundation (P1.5) started ahead of approved P5 order** | Waseem directed starting frontend now. Approved sequence is backend-mock-first (P2–P4 before frontends); since only P1 is merged, P1.5 is scoped to **P1 contracts only** (auth/account/system + tokens) so the React work is real and buildable, not stubbed against absent endpoints. Stand up `apps/seller-portal` shell + shared `packages/ui-web` components now; P6 inherits the foundation. No stack change (Vite/React/TanStack/Zustand/react-router/react-i18next per arch §2.2). Different subtree → no collision with in-flight P1 QA. |
| 2026-06-08 | Refresh token in client storage for P1.5 (not HttpOnly cookie) | The merged P1 mock API is body-based (`zRefreshReq` + `AuthTokens` return); cookie posture (arch §7) is the P12 production target. Building cookie refresh now would stub against non-existent server behaviour. Logged as deviation D2 to revisit at P12. |
