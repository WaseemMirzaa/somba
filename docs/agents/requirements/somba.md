---
project: somba
mode: SCRATCH
status: REQ_APPROVED   # REQ_DRAFT | REQ_APPROVED
owner: project-manager
updated: 2026-06-07
---

# Somba&Teka — Requirements Specification

> **Source of truth:** the client-supplied master scope document **`data.md`
> (v2.0)** in the repo root. That document is normative for every feature,
> flow, screen, field, entity, and endpoint. This spec records the **deltas
> and decisions** agreed with Waseem on 2026-06-07 that amend it. Where this
> file and `data.md` conflict, **this file wins**.

## 1. Product overview

Somba&Teka is a Flipkart-style **multi-vendor e-commerce marketplace with
end-to-end owned fulfilment** for Kinshasa & Lubumbashi, DR Congo. Independent
sellers run storefronts inside one platform; buyers shop across all stores in
one cart/one checkout; every order flows through seller confirmation → rider
pickup → central warehouse sorting → batch dispatch → final-mile delivery.
Six products share one backend: Customer App (Flutter), Rider App (Flutter),
Seller Portal (React), Warehouse Console (React), Super Admin Dashboard
(React), Backend API & Order Engine (Node/Express/MySQL).

- **Target users:** DRC buyers, sellers, delivery riders, warehouse operators, platform admins.
- **Core value proposition:** one trusted marketplace with reliable physical delivery, bilingual FR/EN, USD+CDF dual pricing.

## 2. Users & roles

Per `data.md` §0.4 / §4.3 (7 roles: Guest, Buyer, Seller, Rider, Warehouse
Operator, Super Admin, Sub-Admin with scoped permissions). RBAC matrix in
`data.md` §4.3 stands, **except**: the "Approve seller KYC" capability becomes
"Approve seller registration" (see Δ1).

## 3. User flows

All flows per `data.md` Part C (§9–§13) and Part D (§15), as amended by the
deltas below.

### Decisions / deltas (agreed 2026-06-07)

| # | Area | Decision |
|---|------|----------|
| **Δ1** | **KYC removed** | No KYC document collection, upload, or verification anywhere. Seller onboarding = registration with basic business info (business name, owner, contact, city, address, payout details) → **simple admin approval queue** (approve / reject with reason / resubmit) → storefront setup → publish. All KYC fields, documents, and "request more docs" flows are dropped. |
| **Δ2** | **COD added** (was out of scope) | Cash on Delivery is a third payment method alongside Stripe + Airtel Money. Rules: admin-configurable **max order value cap** for COD eligibility; rider collects cash at delivery (POD still required); rider **remits cash at warehouse end-of-shift**; warehouse reconciles collected vs expected; COD order amounts count toward seller payouts **after cash reconciliation**. COD orders skip `PENDING_PAYMENT` capture — they enter processing on placement and are marked paid on reconciliation. Refunds for COD are paid out via Airtel Money or admin-managed manual refund. |
| **Δ3** | **Delivery fee** | Flat fee **per zone**, admin-configured in Platform Settings (per Kinshasa/Lubumbashi zone). Shown at checkout before payment. One delivery fee per order (not per seller). |
| **Δ4** | **Commission & payouts** | Platform default commission % + optional per-seller override (as spec'd). Fee deducted at order completion. **Weekly payout cadence, 48h clearance after delivery, $10 minimum payout.** Payout request → admin approval → paid lifecycle stands. |
| **Δ5** | **Returns** | **7-day window** from delivery; **platform arranges and pays** return delivery; refund after warehouse intake confirms condition; partial (per-item) returns allowed. |
| **Δ6** | **Rider assignment** | **Zone-based auto-assign** of nearest available online rider, with **manual override/reassign** by warehouse/admin. Delivery batches sequenced by warehouse with route suggestion. |
| **Δ7** | **Reviews** | **Auto-publish** (verified purchase only) + admin takedown/hide. No pre-moderation queue. |
| **Δ8** | **FX rate** | Manual admin-entered USD→CDF rate (per `data.md` [ASSUMPTION]), audit-logged. No automated feed in v1. |

## 4. Data models (logical)

Per `data.md` §17, amended:
- `SellerProfile`: drop `kyc_status` + document fields → `approval_status (pending/approved/rejected)` + `rejection_reason`.
- `Payment.provider`: add `cod`; add COD reconciliation fields (`cod_collected_at`, `cod_reconciled_at`, `collected_by_rider_id`).
- New: `CodRemittance` (rider shift cash remittance: rider_id, amount_expected, amount_received, reconciled_by, status, timestamps).
- `PlatformSetting`: add `cod_max_order_value`, per-zone delivery fees, payout schedule values (weekly / 48h clearance / $10 min).

## 5. Platform targets & languages

- **Platforms:** Android + iOS (Customer App, Rider App) · Web (Seller Portal, Warehouse Console, Admin Dashboard) · REST API.
- **Frontend (web):** React.js — three separate web apps.
- **Backend:** Node.js + Express, REST, JWT + RBAC.
- **Mobile:** Flutter — two apps.
- **Target UI languages:** **`fr` (default), `en`** — fully bilingual at launch across all surfaces, including server-rendered emails/SMS/push (per `data.md` §3). LTR only.

## 6. Backend services & integrations

| Capability | Choice | Notes |
| ---------- | ------ | ----- |
| Database   | MySQL (Live) · JSON fixtures (Mock) | **Dual-mode runtime is the priority architectural requirement** — see `data.md` §2; parity is a delivery gate |
| Auth       | Custom JWT (access+refresh), OTP via SMS | Account states per `data.md` §4.1 |
| Storage    | VPS local/object storage for images & uploads | Architect to specify |
| Payments   | Stripe (cards) + Airtel Money + **COD (Δ2)** | Idempotency + webhooks per `data.md` §6, §8.5 |
| Email      | Transactional email provider | Bilingual templates |
| SMS / Push | Twilio (OTP, critical alerts) · FCM (push) | Mock adapters in mock mode |
| Maps       | Map/geolocation provider | Navigation, ETA, live tracking, stop sequencing |
| Analytics  | In-house aggregation (admin dashboards) | By period & city |
| Hosting    | Linux VPS (DigitalOcean/Hostinger) | Stateless API |

All integrations have **mock adapters** (`data.md` §2.7) so the full system runs without third-party keys.

## 7. Non-functional requirements

Per `data.md` §19. Headlines:
- **Complexity tier:** production.
- **Dual-mode parity** (mock ↔ live, config-flag switch, no client rebuild) is delivery gate #1.
- **Bilingual completeness** FR/EN is delivery gate #2.
- Order state-machine integrity, payment reliability (idempotency, webhook reconciliation, reservation TTL), RBAC enforcement, audit logging, rate limiting, soft-delete, HTTPS, hashed passwords.

## 8. Out of scope

Per `data.md` §20, amended:
- ~~COD~~ — **now IN scope (Δ2)**.
- KYC integration / document verification — **removed entirely (Δ1)**.
- Custom seller domains; customer web storefront; machine translation of seller content; third-party provider fees.
- Anything not in `data.md` — separate milestone.

## 9. Open questions

- Branding assets (logo, palette, typography) — client to provide; build proceeds with an architect-defined design system that can be re-skinned.
- Data retention / account-deletion policy specifics — soft-delete per spec; finalise before launch (does not block build).

## 10. Approval

Approved by Waseem on 2026-06-07.
