---
slug: somba-web-foundation
project: somba
mode: SCRATCH
title: Web Foundation — shared React design-system (packages/ui-web) + Seller Portal auth/account shell against P1 mock API
owner: architect
status: READY_FOR_BUILD
phase: P1.5 (pre-P5 web foundation — started ahead of approved order at Waseem's direction)
depends_on: P1 Foundations (MERGED) — auth/account/system contracts + Malachite&Copper tokens ONLY
qa_cadence: end_of_task
max_parallel: 1
fix_round: 0
updated: 2026-06-08
batch1_verdict: PASS (verified 2026-06-08)
references:
  - docs/agents/architecture/somba.md   # §2.2 web stack, §3 i18n, §7 CSP/cookies/CORS, §8 state, §9 design system
  - docs/agents/epics/somba.md          # phase table (this is a pre-P5 slice)
  - packages/contracts/src/*            # the ONLY contracts this slice may consume
  - packages/ui-web/{src/tokens.css,tailwind-preset.cjs}
---

# Web Foundation — Plan

## 0. Why this slice, and why it is safe

Waseem directed starting frontend now, ahead of the approved backend-mock-first
order (P2–P4 backend domains do not exist yet). The **only** stable, merged,
contract-backed surface is **Phase 1**: auth, account/me, addresses, `/config`,
`/health`, `/i18n/:locale/:namespace`, the FR/EN locale namespaces, and the
merged "Malachite & Copper" tokens in `packages/ui-web`. Every catalogue/cart/
order/seller-domain endpoint is absent. Therefore this slice is scoped to **P1
contracts only** so the developer builds real, buildable, contract-backed UI —
never screens stubbed against non-existent endpoints.

**Chosen app to stand up:** `apps/seller-portal` (the React/Vite Seller Portal
shell, per arch §1.1 / §2.2). Justification (one line): the Seller Portal is the
first React app in the monorepo layout, `register` supports `role: 'seller'`
directly in the merged contract (`zRegisterReq.role = z.enum(['buyer','seller'])`),
and standing up its shell now means P6 inherits a complete auth/account/i18n/
design-system foundation instead of rebuilding it. We build the **shell + the
P1-only surfaces**; all seller-domain screens (products, orders, payouts) are
explicitly OUT of scope here (they need P4).

**Platform isolation:** this slice touches only `packages/ui-web/` and
`apps/seller-portal/` (new dir), plus additive-only edits to the workspaces root
(`package.json` lockfile via install). **Zero shared files with `apps/api`** —
no collision with in-flight Phase 1 QA. Different subtree, different toolchain.

---

## 1. Architectural decisions (and reasoning)

| # | Decision | Reasoning |
|---|----------|-----------|
| D1 | **Stack is locked by arch §2.2 — do NOT deviate.** Vite + React 18 + TypeScript; TanStack Query (server state); Zustand (session/locale/UI); react-router-dom v6 (routing); react-hook-form + zod (forms, schemas imported from `@somba/contracts`); react-i18next + i18next (i18n); Tailwind v3 consuming `@somba/ui-web/tailwind-preset`. | Stack-lock rule (CLAUDE.md §1). These are the finalized choices; no library substitutions are permitted. |
| D2 | **Refresh token lives in client storage, NOT a cookie, for this slice.** The merged P1 mock API takes `refreshToken` in the JSON request body (`zRefreshReq`) and returns it in `AuthTokens` (`auth.service.ts` `mintTokenPair`). It does **not** set an HttpOnly cookie. So: access token in memory (Zustand, non-persisted); refresh token in `localStorage` key `somba.seller.refresh`. | Arch §7's HttpOnly-cookie posture is the production target (P12); the P1 mock API does not implement it. Building cookie-based refresh now would be stubbing against a non-existent server behaviour — exactly what this slice must avoid. Documented as a known deviation to revisit at P12 (note D2 in the build note). |
| D3 | **API base URL via Vite proxy in dev.** `vite.config.ts` proxies `/api` → `http://localhost:3000` (the API port, confirmed in `apps/api/src/main.ts`). The API client uses base path `/api`. CORS already whitelists `localhost:5173` (main.ts) but the proxy avoids CORS entirely in dev and keeps prod config to one env var. | Single env var (`VITE_API_BASE`, default `/api`); no per-call URL decisions; CORS-free local dev. |
| D4 | **All API responses are unwrapped at the client boundary.** A single `apiFetch` reads the `{ok,data,meta}` envelope, returns `data` on `ok:true`, and throws a typed `ApiError {code, fields?, requestId, httpStatus}` on `ok:false`. Every hook consumes `data` only. | Matches `SuccessEnvelope`/`ErrorEnvelope` in `packages/contracts/src/envelope.ts`. One unwrap site, no envelope handling leaks into features. |
| D5 | **Locale source is the live API `/i18n/:locale/:namespace`,** not bundled JSON. i18next `backend` calls `GET /api/i18n/{{lng}}/{{ns}}`. Namespaces loaded: `common`, `auth`, `account`, `errors`, `enums`, `system` (the exact `I18N_NAMESPACES` set). | The API already serves these (`system.controller.ts`). Using the live endpoint guarantees the web app and backend render identical strings and proves the i18n endpoint end-to-end. Falls back to no hardcoded copy anywhere. |
| D6 | **The Seller Portal app tsconfig does NOT extend `tsconfig.base.json`.** The root base is `module: CommonJS`, Node-targeted; a Vite React app needs `module: ESNext`, `moduleResolution: Bundler`, `jsx: react-jsx`, `lib: [DOM]`. The app ships its own `tsconfig.json` + `tsconfig.node.json`. It still references `@somba/contracts` via the workspace package (not the base `paths` alias). | Prevents a broken TS build; keeps the Node base untouched for the API. |
| D7 | **Lean dependency set (disk constraint: ~20 GB free / 96% used).** Install ONLY the packages listed in §4 U1. No UI kit (MUI/Chakra/AntD), no icon mega-packages, no date library beyond `Intl`, no axios (use `fetch`). Tailwind is the only styling layer. | Machine disk pressure. Every dep is justified in the install list; nothing speculative. |
| D8 | **Money/number/date formatting via `Intl` only**, wrapped in `lib/format.ts`. USD primary + CDF secondary using `fxRate` from `/config`. Tabular figures via the `tnum` font-feature on `.tabular` utility class. | Arch §3.4 dual currency; no extra dependency (D7). |
| D9 | **Design-system components are headless-but-styled React + Tailwind tokens**, no component library. Variants are explicit props with a fixed union type. | Arch §9.8 lists the exact component set; building them on the merged tokens is the whole point of "web foundation". |

---

## 2. Flows affected (exact step sequences, P1-only)

All flows run against the merged P1 mock API. `devOtp` is returned by the mock
API in non-production (`auth.service.ts` returns `devOtp` when
`APP_PROFILE !== 'production'`); the UI surfaces it in a dev-only hint banner so
QA can complete OTP without SMS.

**F1 — Register (seller) → OTP verify → authenticated.**
1. `/register` form (role fixed to `seller`; name, email OR phone, password, language).
2. `POST /api/auth/register` → `{userId, status:'pending_verification', otpRequired:true, devOtp?}`.
3. Store `devOtp` (if present) in a transient store slice; navigate to `/verify?identifier=<email|phone>&purpose=verify_email|verify_phone`.
4. OTP screen: 6-digit input; show dev-hint banner with `devOtp` if present.
5. `POST /api/auth/otp/verify` `{identifier, purpose, code}` → on success returns `AuthTokens` → store tokens, `GET /api/me`, redirect `/` (profile). On `{verified:true}` (no tokens) → redirect `/login` with a success toast.
6. Errors: `AUTH.OTP_INVALID`/`OTP_EXPIRED`/`OTP_MAX_ATTEMPTS`/`OTP_THROTTLED` → field/toast per §6.

**F2 — Login.**
1. `/login` form (identifier = email or phone; password).
2. `POST /api/auth/login` → `AuthTokens` → store → `GET /api/me` → redirect `/`.
3. `AUTH.INVALID_CREDENTIALS` → form-level error. `AUTH.ACCOUNT_PENDING_VERIFICATION` → toast + link to `/verify`. `AUTH.ACCOUNT_SUSPENDED`/`BANNED` → blocking toast.

**F3 — Forgot → Reset password.**
1. `/forgot` (identifier) → `POST /api/auth/password/forgot` → always `{sent:true, devOtp?}` (no enumeration). Show dev-hint with `devOtp`; navigate `/reset?identifier=<x>`.
2. `/reset` (code + newPassword) → `POST /api/auth/password/reset` → 200 (void) → toast + redirect `/login`. `AUTH.RESET_TOKEN_INVALID`/`OTP_*` per §6.

**F4 — First-password (forced).** (Wired but only reachable when `me.mustSetPassword === true`.)
1. Route guard: if authenticated and `me.mustSetPassword`, force `/first-password`, block all other routes.
2. `POST /api/auth/first-password` `{newPassword}` (JWT) → 200 → re-fetch `/me` → release guard → `/`.

**F5 — Profile (`/me`).**
1. `/` (protected) shows `GET /api/me` data: name, email, phone, role, status chip.
2. Edit → `PUT /api/me` `{name?,email?,phone?}` → optimistic-off; on success invalidate `me` query + toast.

**F6 — Language switch.**
1. Header `LanguageSwitcher` (FR/EN). On change: `i18n.changeLanguage(x)` + persist `localStorage somba.locale` + if authenticated `PUT /api/me/language {language}`.
2. Unauthenticated: local only (no API call). On login, server `me.language` wins and sets i18n.

**F7 — Address book CRUD.**
1. `/addresses` (protected): `GET /api/me/addresses` → `Address[]`. Empty → `EmptyState` (`account:addresses.empty`).
2. Add → modal form (`AddressReq` fields) → `POST /api/me/addresses` (201) → invalidate list + toast.
3. Edit → same modal prefilled → `PUT /api/me/addresses/:id`.
4. Delete → confirm modal → `DELETE /api/me/addresses/:id` → invalidate list.
5. Errors: `ACCOUNT.ADDRESS_NOT_FOUND`, `ACCOUNT.MAX_ADDRESSES`, `VALIDATION.FAILED` (field map) per §6.

**F8 — Session expiry / silent refresh.**
1. On any 401 with `AUTH.REFRESH_INVALID`-able state: `apiFetch` attempts ONE `POST /api/auth/refresh {refreshToken}` (from localStorage). On success: replace tokens, retry the original request once. On failure: clear session, redirect `/login`, toast `errors:AUTH.REFRESH_INVALID`.

**F9 — Logout.**
1. Header menu → `POST /api/auth/logout {refreshToken}` (JWT) → clear session store + localStorage refresh → redirect `/login` → toast `auth:logout.done`.

---

## 3. Integrations, permissions & dev-server posture

- **No third-party integrations** in this slice (no Stripe/Maps/etc. — those are P11). No OAuth.
- **CORS:** API already allows `http://localhost:5173` with `credentials:true` (main.ts). We use the Vite proxy (D3) so the browser sees same-origin `/api`; no CORS preflight in dev. Prod CSP/cookie posture (arch §7) is deferred to P12 and called out, not implemented here.
- **CSP (dev):** Vite dev server default; do NOT add a custom CSP meta tag in this slice (Stripe/CDN sources are not used yet). A production CSP is a P12 task.
- **Headers sent by client:** `Content-Type: application/json`, `Authorization: Bearer <access>` (when authenticated), `Accept-Language: <locale>` (every request), `Idempotency-Key` is NOT required for any P1 endpoint and is omitted.
- **Storage:** `localStorage` keys — `somba.seller.refresh` (refresh token), `somba.locale` (`fr|en`). Access token in memory only.

---

## 4. Work units

Single platform (`packages/ui-web` + `apps/seller-portal`), one developer,
sequential. `max_parallel: 1`. Bundling: U1+U2 bundled (scaffold + tooling are
inseparable); U3 (design system) is large and standalone; U4+U5 bundled (i18n +
api client are the shell's plumbing); U6+U7+U8 are feature screens built on the
prior units. The developer executes in **batches** issued by the architect; this
plan issues **batch 1 = [U1,U2]** only (see §10).

| Unit | Owns (files) | Tier | Dep |
|------|--------------|------|-----|
| **U1** | `apps/seller-portal/` scaffold: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `index.html`, `tailwind.config.js`, `postcss.config.js`, `.eslintrc.cjs`, `src/main.tsx`, `src/styles/global.css`, `src/vite-env.d.ts`, `public/.gitkeep` | senior | — |
| **U2** | `apps/seller-portal/src/lib/format.ts`, `src/lib/env.ts`; root `package.json` workspace install (additive) | senior | U1 (`bundle: [U1,U2]`) |
| **U3** | `packages/ui-web/src/components/*` (12 components) + `packages/ui-web/src/index.ts` re-exports + `packages/ui-web/package.json` (add React peer + exports) + `packages/ui-web/tsconfig.json` | senior | U1 (tokens already exist) |
| **U4** | `apps/seller-portal/src/i18n/index.ts`, `src/i18n/i18n.d.ts`; `LanguageSwitcher` wiring consumes `@somba/ui-web` | senior | U3 |
| **U5** | `apps/seller-portal/src/api/client.ts`, `src/api/errors.ts`, `src/stores/session.ts`, `src/stores/locale.ts` | senior | U2 (`bundle: [U4,U5]`) |
| **U6** | `apps/seller-portal/src/app/router.tsx`, `src/app/guards.tsx`, `src/components/AppShell.tsx`, `src/components/Header.tsx` | senior | U3,U4,U5 |
| **U7** | `apps/seller-portal/src/features/auth/*` (register, login, otp, forgot, reset, first-password screens + `src/api/hooks/auth.ts`) | senior | U6 |
| **U8** | `apps/seller-portal/src/features/account/*` (profile, language, address-book + modal) + `src/api/hooks/account.ts` | senior | U6 (`bundle: [U7,U8]` permitted if U7 lands cleanly) |

**Independence note:** U3 (`packages/ui-web`) and U1/U2 (`apps/seller-portal`
scaffold) touch different subtrees, but they are SEQUENTIAL here (single
developer, `max_parallel:1`) and U4+ import U3, so we serialize: U1→U2→U3→U4→U5→U6→U7→U8.

### 4.1 U1+U2 — scaffold & tooling (BATCH 1)

**Dependency install list (lean — D7). Exact versions to pin:**
```
react@18.3.1  react-dom@18.3.1
react-router-dom@6.26.2
@tanstack/react-query@5.59.0
zustand@4.5.5
react-hook-form@7.53.0  @hookform/resolvers@3.9.0
i18next@23.15.1  react-i18next@15.0.2  i18next-http-backend@2.6.1
zod@3.23.8        # match contracts' pinned zod exactly
# dev deps:
vite@5.4.8  @vitejs/plugin-react@4.3.1
typescript@5.4.5  # match root
tailwindcss@3.4.13  postcss@8.4.47  autoprefixer@10.4.20
@types/react@18.3.11  @types/react-dom@18.3.0
eslint@8.57.0  @typescript-eslint/parser@7.8.0  @typescript-eslint/eslint-plugin@7.8.0
eslint-plugin-react-hooks@4.6.2  eslint-plugin-react-refresh@0.4.12
@somba/contracts@*  @somba/ui-web@*   # workspace links
```
Install command (run from repo root so workspaces resolve):
`npm install --workspace apps/seller-portal <deps...> && npm install -D --workspace apps/seller-portal <devDeps...>`
If disk install fails, STOP and report (do not delete other workspaces' node_modules).

**`apps/seller-portal/package.json`:**
```json
{
  "name": "@somba/seller-portal",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "lint": "eslint src --ext .ts,.tsx",
    "typecheck": "tsc -b --noEmit"
  }
}
```
(Dependencies/devDependencies are filled by the install commands above; do not hand-write versions twice.)

**`apps/seller-portal/vite.config.ts`** — port 5173; proxy `/api` → `http://localhost:3000` with `changeOrigin:true` and path rewrite stripping the `/api` prefix (the API mounts routes at root, e.g. `/auth/login`, not `/api/auth/login`):
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
    },
  },
});
```

**`apps/seller-portal/tsconfig.json`** (D6 — standalone, NOT extending base):
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```
**`tsconfig.node.json`:** `{ "compilerOptions": { "composite": true, "module": "ESNext", "moduleResolution": "Bundler", "allowSyntheticDefaultImports": true, "skipLibCheck": true }, "include": ["vite.config.ts"] }`

**`tailwind.config.js`** — consume the merged preset; content globs cover app + ui-web; map `display`/`body` font families already in the preset:
```js
const sombaPreset = require('@somba/ui-web/tailwind-preset');
/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [sombaPreset],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../../packages/ui-web/src/**/*.{ts,tsx}',
  ],
  theme: { extend: {} },
  plugins: [],
};
```
**`postcss.config.js`:** `module.exports = { plugins: { tailwindcss: {}, autoprefixer: {} } };`

**`index.html`** — `<html lang="fr">`; title `Somba&Teka — Espace vendeur`; favicon left default (icon export is a P12 asset task — do NOT generate one here); root `<div id="root">`; `<script type="module" src="/src/main.tsx">`.

**`src/styles/global.css`** — order matters:
```css
@import '@somba/ui-web/tokens.css';
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body, #root { height: 100%; }
body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-ink);
  font-family: var(--font-body);
  -webkit-font-smoothing: antialiased;
}
.tabular { font-feature-settings: "tnum" 1; }
/* focus ring token (arch §9.4) for all interactive elements that opt in via .focus-ring */
.focus-ring:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}
```
**Fonts:** Bricolage Grotesque + Hanken Grotesk are NOT bundled in this slice
(self-hosting woff2 is a P12 asset task; arch §9.2 says self-host in prod). The
token fallback stack (`ui-sans-serif, system-ui`) renders cleanly meanwhile. Do
NOT add Google Fonts `<link>` (CSP cleanliness, D7). Note this as deviation D-FONT
in the build note.

**`src/main.tsx`** — bootstrap order: import `./styles/global.css`; create
`QueryClient` (defaultOptions: queries `{ staleTime: 30_000, retry: 1, refetchOnWindowFocus: false }`);
wrap `<QueryClientProvider>` → `<I18nextProvider>` (from U4; for batch-1 scaffold,
main.tsx renders a placeholder `<div>Somba&Teka — bootstrapping…</div>` and is
finalized in U6). For BATCH 1, `main.tsx` mounts a minimal app that renders the
Wordmark placeholder text only, to prove the toolchain builds. U6 replaces it
with the router.

**`src/lib/env.ts`:** `export const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';`
**`src/vite-env.d.ts`:** `/// <reference types="vite/client" />` + an `ImportMetaEnv` interface declaring `readonly VITE_API_BASE?: string;`.
**`src/lib/format.ts`** (U2): exports
- `formatUsd(amount: number): string` → `new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount)`.
- `formatCdf(amountUsd: number, fxRate: number): string` → `new Intl.NumberFormat('fr-CD',{style:'currency',currency:'CDF',maximumFractionDigits:0}).format(amountUsd * fxRate)`.
- `formatDate(iso: string, locale: 'fr'|'en'): string` → `new Intl.DateTimeFormat(locale==='fr'?'fr-FR':'en-GB',{dateStyle:'medium'}).format(new Date(iso))`.
All three: guard `Number.isFinite` / valid date, return `'—'` on invalid input (no throw).

**`.eslintrc.cjs`:** extends `@somba/config` base is Node-oriented; instead use a
local minimal config: `{ root:true, parser:'@typescript-eslint/parser', parserOptions:{ ecmaVersion:2022, sourceType:'module', ecmaFeatures:{ jsx:true } }, plugins:['@typescript-eslint','react-hooks','react-refresh'], extends:['eslint:recommended','plugin:@typescript-eslint/recommended','plugin:react-hooks/recommended'], rules:{ 'react-refresh/only-export-components':'warn', '@typescript-eslint/no-explicit-any':'warn' }, env:{ browser:true, es2022:true }, ignorePatterns:['dist','node_modules'] }`.

**Commit (U1):** `chore(seller-portal): scaffold vite+react+ts+tailwind shell consuming ui-web preset`
**Commit (U2):** `feat(seller-portal): env + Intl money/date formatters; workspace install`

### 4.2 U3 — `packages/ui-web` shared components (12)

Add React as a **peerDependency** in `packages/ui-web/package.json` (do not add a
hard dep; the app provides React). Add `"./components": "./src/index.ts"` to
`exports` and a `tsconfig.json` for the package
(`{ "extends":"../../tsconfig.base.json", "compilerOptions":{ "jsx":"react-jsx","lib":["ES2022","DOM"],"noEmit":true } }`).
Every component is a typed function component, tokens-only styling (Tailwind
classes mapping to the preset), no raw hex/px, `forwardRef` where a DOM ref is
natural (Button, Input). All copy comes from props (no i18n inside ui-web —
consumers pass already-translated strings). Exact specs:

1. **`Button.tsx`** — props `{ variant?: 'primary'|'secondary'|'ghost'|'danger'; size?: 'sm'|'md'; loading?: boolean; type?; disabled?; onClick?; children; className? }` + native button attrs. Base: `inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-base ease-standard focus-ring disabled:opacity-50 disabled:cursor-not-allowed`. Sizes: `md` → `h-11 px-4 text-base` (44px tap target); `sm` → `h-9 px-3 text-sm`. Variants: primary → `bg-accent text-on-accent hover:bg-accent-hover` (copper CTA, arch §9.5); secondary → `border border-primary text-primary bg-surface hover:bg-primary-soft`; ghost → `text-ink hover:bg-neutral-soft`; danger → `bg-danger text-on-accent hover:opacity-90`. `loading` → show `Spinner` (inline 16px) + disable.
2. **`Spinner.tsx`** — props `{ size?: number }` default 16; a CSS border spinner using `--color-accent` border-top, `animate-spin` (add `@keyframes spin` is built into Tailwind `animate-spin`). Respects reduced-motion (tokens already collapse durations; spinner uses Tailwind animate, acceptable).
3. **`Input.tsx`** — `forwardRef<HTMLInputElement>`; props `{ label?: string; error?: string; hint?: string; id; ...inputAttrs }`. Layout: label (`text-sm font-medium text-ink-2 mb-1 block`), input (`h-11 w-full rounded-md border bg-surface px-3 text-base text-ink placeholder:text-muted focus-ring` + `border-line`, error → `border-danger`), error text (`text-sm text-danger mt-1`), hint (`text-sm text-muted mt-1`). `aria-invalid` + `aria-describedby` wired.
4. **`Select.tsx`** — same wrapper as Input; props `{ label?; error?; options: {value:string;label:string}[]; ...selectAttrs }`. Native `<select>` styled identically (`h-11`).
5. **`Textarea.tsx`** — same wrapper; `min-h-[96px]` via `min-h-24` (24×4=96 ✓ exists in scale).
6. **`FormField.tsx`** — thin composition helper that pairs a react-hook-form `register` result with `Input/Select/Textarea` + error from `formState`. Props `{ name; control or register; error?; children }`. Keep minimal — wraps label/error so feature forms don't repeat markup.
7. **`StatusChip.tsx`** — props `{ code: string; label: string }`. Internal **canonical map** from arch §9.6 (copy verbatim) `code → { fg, bg }` token class pair; render `inline-flex items-center rounded-pill px-3 h-7 text-sm font-medium <fg> <bg>`. Map (exact): `PENDING_PAYMENT`→`text-warning bg-warning-soft`; `PAID`,`AUTO_PROCESSING`→`text-info bg-info-soft`; `AWAITING_SELLER_CONFIRMATION`→`text-warning bg-warning-soft`; `READY_FOR_PICKUP`,`RIDER_ASSIGNED`,`PICKED_UP`,`AT_WAREHOUSE`,`SORTED`→`text-info bg-info-soft`; `OUT_FOR_DELIVERY`→`text-accent bg-accent-soft`; `DELIVERED`→`text-success bg-success-soft`; `ON_HOLD`→`text-warning bg-warning-soft`; `FAILED_DELIVERY`→`text-danger bg-danger-soft`; `RETURN_REQUESTED`,`RETURNED`→`text-info bg-info-soft`; `CANCELLED`,`REFUNDED`,`PARTIALLY_REFUNDED`→`text-danger bg-danger-soft`. Unknown code → `text-neutral bg-neutral-soft`. (Account-status reuse: pass `status` strings `active/pending_verification/suspended/banned` with explicit map override — see U8; StatusChip default map covers order codes; for account status the consumer passes a precomputed `fg/bg` via optional `tone?: 'success'|'warning'|'danger'|'neutral'` prop. ADD this `tone?` prop: when present it overrides the code map.)
8. **`Modal.tsx`** — props `{ open: boolean; onClose: ()=>void; title: string; children; footer? }`. Overlay `fixed inset-0 bg-ink/40` (use arbitrary `bg-[color:var(--color-ink)]/40`? NO — use `bg-black/40` is raw; instead add `.overlay { background: rgba(22,32,28,.5) }` utility in global.css and apply). Correction: in U1 global.css ALSO add `.scrim { background: rgba(22,32,28,0.5); }`. Modal panel: `bg-surface rounded-xl shadow-lg max-w-md w-full p-6`, title `text-lg font-display font-semibold`, close on overlay click + Esc (`useEffect` keydown). Focus trap: focus the panel on open; not a full trap (acceptable for this slice — note as known limitation).
9. **`Toast.tsx`** + **`ToastProvider`/`useToast`** — context with `toast({ message, tone })` where tone ∈ `success|error|info`. Render a top-right stack `fixed top-4 right-4 z-50`; each toast `rounded-md shadow-md px-4 py-3 text-sm`; tone classes: success→`bg-success-soft text-success`, error→`bg-danger-soft text-danger`, info→`bg-info-soft text-info`. Auto-dismiss 4000ms. Export `ToastProvider` + `useToast`.
10. **`EmptyState.tsx`** — props `{ title: string; description?: string; action? }`. Centered, `py-12 text-center`; title `text-md font-display text-ink`; description `text-sm text-muted mt-1`; optional action button slot.
11. **`Skeleton.tsx`** — props `{ className? }`; `animate-pulse rounded-md bg-neutral-soft`. Plus `SkeletonText` rows helper optional.
12. **`Wordmark.tsx`** — renders arch §9.1 verbatim: `<span class="font-display font-extrabold tracking-[-0.02em] text-xl">` with `Somba` in `text-primary`, `&` in `text-accent`, `Teka` in `text-ink`; props `{ size?: 'sm'|'md'|'lg' }` mapping to `text-lg|text-xl|text-2xl`. No external asset.
13. **`CurrencyAmount.tsx`** — props `{ usd: number; fxRate: number; locale: 'fr'|'en'; showCdf?: boolean }`. Renders USD primary (`text-accent font-semibold tabular`) + CDF secondary (`text-sm text-muted tabular` when `showCdf`). Uses the app's `format.ts`? NO — ui-web must not import app code. Inline the same `Intl` calls here (duplicate the two formatters locally in a `packages/ui-web/src/lib/format.ts` shared file; the app's `lib/format.ts` may re-export from ui-web to avoid duplication — decision: **app `lib/format.ts` re-exports `formatUsd/formatCdf` from `@somba/ui-web`**; revise U2 accordingly: U2's format.ts imports `formatUsd, formatCdf` from `@somba/ui-web` and adds only `formatDate`). 
14. **`PriceTag.tsx`** — props `{ usd:number; fxRate:number; locale }`. The "copper price tag" (arch §9.0): `inline-flex items-center rounded-pill bg-accent-soft text-accent px-3 h-7 text-sm font-semibold tabular`, USD value.
15. **`LanguageSwitcher.tsx`** — props `{ value: 'fr'|'en'; onChange:(l)=>void; labels:{fr:string;en:string} }`. A segmented 2-button control (`inline-flex rounded-pill border border-line p-1`); active button `bg-primary text-on-primary`, inactive `text-ink-2`. Pure/controlled — no i18n or API inside (the app wires F6 in U4/U6).

> Note: I listed 15 named exports though §9.8 names ~12 — Spinner/SkeletonText/PriceTag are atoms supporting the named set. All are required by the screens below. Build all 15.

**`packages/ui-web/src/index.ts`** — re-export every component + the two
formatters + the StatusChip token map type. Keep the existing
`TAILWIND_PRESET_PATH`/`TOKENS_CSS_PATH` exports.

**Commit (U3):** `feat(ui-web): shared React design-system components on Malachite&Copper tokens`

### 4.3 U4 — i18n bootstrap

**`src/i18n/index.ts`** — configure i18next:
- backend: `i18next-http-backend`, `loadPath: '/api/i18n/{{lng}}/{{ns}}'` (proxy → API).
- `ns: ['common','auth','account','errors','enums','system']`, `defaultNS:'common'`.
- `fallbackLng: 'fr'`, `supportedLngs: ['fr','en']`, `lng:` resolved from `localStorage 'somba.locale'` else `'fr'` (device-locale detection deferred — note D-LOCALE; arch §3.3 allows device-then-fr, but for a portal FR-default is correct).
- `interpolation: { escapeValue: false }`, `react: { useSuspense: true }`.
- Export the configured `i18n` instance.
**`src/i18n/i18n.d.ts`** — module augmentation typing `resources` loosely as `Record<string,string>` per namespace so `t()` keys are not over-constrained (the API is the source of truth; do not hand-mirror keys). Keep `any`-free via `CustomTypeOptions` with `returnNull:false`.

**Commit (U4):** `feat(seller-portal): react-i18next wired to live /i18n endpoint (fr/en, 6 namespaces)`

### 4.4 U5 — API client, error model, stores

**`src/api/errors.ts`** — `export class ApiError extends Error { constructor(public code:string, public httpStatus:number, public fields?:Record<string,string>, public requestId?:string){ super(code);} }`. Plus `export function errorKey(code:string):string` → returns the i18n key path: map dotted code `AUTH.OTP_EXPIRED` → `errors:AUTH.OTP_EXPIRED`; flat code `NOT_FOUND` → `errors:NOT_FOUND` (these match the nested `errors.json` shape — i18next reads `errors:AUTH.OTP_EXPIRED` against nested JSON correctly).

**`src/stores/session.ts`** (Zustand) — state `{ accessToken: string|null; user: PublicUser|null }` + actions `setSession(tokens, user)`, `setUser(user)`, `clear()`. Access token NOT persisted. On `setSession`, also write `localStorage 'somba.seller.refresh' = refreshToken`; on `clear`, remove it. Expose `getRefreshToken(): string|null` reading localStorage.

**`src/stores/locale.ts`** (Zustand) — `{ locale:'fr'|'en' }` + `setLocale(l)` which writes `localStorage 'somba.locale'` and calls `i18n.changeLanguage(l)`. Init from `localStorage` else `'fr'`.

**`src/api/client.ts`** — `apiFetch<T>(path:string, opts?:{ method?; body?; auth?:boolean }):Promise<T>`:
1. Build URL `${API_BASE}${path}`.
2. Headers: `Content-Type: application/json`, `Accept-Language: <locale from store>`, and if `auth!==false` and a token exists → `Authorization: Bearer <access>`.
3. `fetch` with `credentials:'omit'` (refresh is body-based, D2).
4. Parse JSON. If `res.ok` and `json.ok===true` → return `json.data as T` (attach `json.meta` via a side-channel `apiFetch.lastMeta` ONLY if needed; for P1 lists are unpaginated arrays so skip meta).
5. If `json.ok===false`: if `res.status===401` AND not already retried AND a refresh token exists → call `refresh()` once; on success re-issue the original request once with the new access token; on refresh failure → `session.clear()`, throw `ApiError('AUTH.REFRESH_INVALID',401)`. For all other error envelopes → throw `ApiError(json.error.code, res.status, json.error.fields, json.error.requestId)`.
6. Network/parse failure → throw `ApiError('INTERNAL', 0)`.
Add a private `refresh()` that POSTs `/auth/refresh {refreshToken}` (auth:false), stores the new pair via session store, returns the new access token. Guard against infinite loops with a `retried` flag.

**Commit (U5):** `feat(seller-portal): envelope-aware fetch client, ApiError model, session/locale stores`

### 4.5 U6 — router, guards, shell

**`src/app/guards.tsx`** —
- `RequireAuth`: if no `accessToken` → `<Navigate to="/login" replace/>`. If `user?.mustSetPassword` and path ≠ `/first-password` → `<Navigate to="/first-password" replace/>`. Else `<Outlet/>`.
- `RequireGuest`: if `accessToken` → `<Navigate to="/" replace/>`. Else `<Outlet/>` (wraps login/register/forgot/reset/verify).
**`src/components/Header.tsx`** — malachite bar (`bg-primary text-on-primary h-14 px-4 flex items-center justify-between`): `<Wordmark/>` left (on dark bg, override Teka colour to `text-on-primary` — pass a `onDark` prop to Wordmark: ADD `onDark?:boolean` to Wordmark that swaps `text-ink`→`text-on-primary`); right: `<LanguageSwitcher/>` (wired to locale store + F6 API call when authed) + user menu (name + Logout button → F9). Nav links: Profile (`/`), Addresses (`/addresses`).
**`src/components/AppShell.tsx`** — `<Header/>` + `<main class="mx-auto max-w-3xl p-6"><Outlet/></main>`. Wrap protected routes.
**`src/app/router.tsx`** — `createBrowserRouter`:
- guest group (RequireGuest): `/login`, `/register`, `/verify`, `/forgot`, `/reset`.
- `/first-password` (RequireAuth, standalone, no shell).
- protected group (RequireAuth → AppShell): `/` (Profile), `/addresses`.
- `*` → redirect `/`.
**`src/main.tsx` (finalize)** — providers nest: `QueryClientProvider` → `I18nProvider` (i18n instance) → `ToastProvider` → `RouterProvider`. On boot, if a refresh token exists in localStorage, attempt a silent `GET /me` (via refresh path) to restore session; while pending show a full-screen `Spinner`.

**Commit (U6):** `feat(seller-portal): router, auth guards, malachite app shell + header`

### 4.6 U7 — auth feature screens

`src/api/hooks/auth.ts` — typed wrappers over `apiFetch` using contracts types:
`useRegister()` (`RegisterReq`→`RegisterRes`), `useLogin()` (`LoginReq`→`AuthTokens`),
`useVerifyOtp()`, `useResendOtp()`, `useForgot()`, `useReset()`, `useFirstPassword()`.
All via TanStack `useMutation`; on success they call session store as needed.
Screens (each a feature folder file), all forms via react-hook-form +
`zodResolver(<contract schema>)` imported from `@somba/contracts`:
- `RegisterScreen.tsx` (F1) — fields name/email/phone/password; role hidden = `'seller'`; language hidden = current locale. On success store `devOtp` in transient state + navigate `/verify`.
- `OtpScreen.tsx` (F1) — reads `identifier`/`purpose` from query; 6-digit `Input`; dev-hint banner showing `devOtp` from transient store when present (`bg-warning-soft text-warning text-sm rounded-md p-3`, copy: see §5 keys `auth:otp.devHint`).
- `LoginScreen.tsx` (F2), `ForgotScreen.tsx` (F3), `ResetScreen.tsx` (F3), `FirstPasswordScreen.tsx` (F4).
Every screen: title from `auth:*`, submit `Button variant="primary"`, server `ApiError.code` → `errorKey()` → toast; field errors from `error.fields` mapped onto inputs.

**Commit (U7):** `feat(seller-portal): auth screens (register/otp/login/forgot/reset/first-password) wired to mock API`

### 4.7 U8 — account feature screens

`src/api/hooks/account.ts` — `useMe()` (`useQuery` `GET /me`→`PublicUser`),
`useUpdateMe()`, `useSetLanguage()`, `useAddresses()` (`GET /me/addresses`→`Address[]`),
`useCreateAddress()`, `useUpdateAddress()`, `useDeleteAddress()`. Query keys
`['me']`, `['addresses']`; mutations invalidate the relevant key.
- `ProfileScreen.tsx` (F5) — render `useMe()` data; account-status `StatusChip` with `tone` mapping (`active`→success, `pending_verification`→warning, `suspended`/`banned`→danger) and label from a small local map → `enums`? Account status has no enums key; use `common`/`account` literal labels — ADD keys (see §5). Edit form (`zUpdateMeReq`).
- Language section reuses Header switcher; ProfileScreen shows current language read-only label.
- `AddressBookScreen.tsx` (F7) — list with `useAddresses()`; loading→`Skeleton` rows; empty→`EmptyState` (`account:addresses.empty`); each row shows recipient/street/commune/city + default badge; Add/Edit open `AddressFormModal.tsx`; Delete opens confirm `Modal`.
- `AddressFormModal.tsx` — react-hook-form + `zodResolver(zAddressReq)`; fields recipient, phone, city (`Select` Kinshasa/Lubumbashi), commune, street, landmark, geoLat, geoLong (number inputs), isDefault (checkbox). geo fields: plain number inputs with `step="any"` (map picker is a P5 concern; note D-GEO). On submit create/update → invalidate `['addresses']` + toast.

**Commit (U8):** `feat(seller-portal): profile + language + address-book CRUD against mock API`

---

## 5. Localisation plan — keys consumed + keys to ADD

**Already present (consume as-is, do NOT modify): both `fr` and `en` for**
`common` (actions.save/cancel/confirm/delete/retry/back, state.loading/empty/error,
currency.usd/cdf, lang.fr/en), `auth` (register.title/success, login.title/submit,
otp.title/prompt/resend, password.forgotTitle/resetTitle/firstTitle, logout.done),
`account` (profile.title/name/email/phone, language.title/saved,
addresses.title/add/default/empty), `errors` (all codes), `enums`
(orderStatus.*, role.*), `system` (demoBadge).

**Keys to ADD (developer edits BOTH `locales/fr/<ns>.json` and `locales/en/<ns>.json`; exact text below). These cover copy the screens need that is not yet in the catalogue. Add under the existing nesting.**

`auth.json`:
| Key | FR | EN |
|-----|----|----|
| `register.namePlaceholder` | `Votre nom` | `Your name` |
| `register.emailLabel` | `E-mail` | `Email` |
| `register.phoneLabel` | `Téléphone (+243…)` | `Phone (+243…)` |
| `register.passwordLabel` | `Mot de passe` | `Password` |
| `register.submit` | `Créer le compte` | `Create account` |
| `register.haveAccount` | `Déjà inscrit ? Se connecter` | `Already registered? Sign in` |
| `login.identifierLabel` | `E-mail ou téléphone` | `Email or phone` |
| `login.passwordLabel` | `Mot de passe` | `Password` |
| `login.forgot` | `Mot de passe oublié ?` | `Forgot password?` |
| `login.noAccount` | `Pas de compte ? Créer un compte` | `No account? Create one` |
| `otp.devHint` | `Mode démo — code : {{code}}` | `Demo mode — code: {{code}}` |
| `otp.submit` | `Vérifier` | `Verify` |
| `otp.resent` | `Code renvoyé` | `Code resent` |
| `password.newLabel` | `Nouveau mot de passe` | `New password` |
| `password.codeLabel` | `Code à 6 chiffres` | `6-digit code` |
| `password.identifierLabel` | `E-mail ou téléphone` | `Email or phone` |
| `password.resetDone` | `Mot de passe réinitialisé` | `Password reset` |
| `password.firstPrompt` | `Définissez votre mot de passe pour continuer` | `Set your password to continue` |

`account.json`:
| Key | FR | EN |
|-----|----|----|
| `profile.edit` | `Modifier` | `Edit` |
| `profile.saved` | `Profil mis à jour` | `Profile updated` |
| `profile.role` | `Rôle` | `Role` |
| `profile.statusLabel` | `Statut` | `Status` |
| `profile.status.active` | `Actif` | `Active` |
| `profile.status.pending_verification` | `Non vérifié` | `Unverified` |
| `profile.status.suspended` | `Suspendu` | `Suspended` |
| `profile.status.banned` | `Banni` | `Banned` |
| `addresses.recipient` | `Destinataire` | `Recipient` |
| `addresses.phone` | `Téléphone` | `Phone` |
| `addresses.city` | `Ville` | `City` |
| `addresses.commune` | `Commune` | `Commune` |
| `addresses.street` | `Rue` | `Street` |
| `addresses.landmark` | `Point de repère` | `Landmark` |
| `addresses.geoLat` | `Latitude` | `Latitude` |
| `addresses.geoLong` | `Longitude` | `Longitude` |
| `addresses.setDefault` | `Définir par défaut` | `Set as default` |
| `addresses.edit` | `Modifier` | `Edit` |
| `addresses.deleteConfirm` | `Supprimer cette adresse ?` | `Delete this address?` |
| `addresses.saved` | `Adresse enregistrée` | `Address saved` |
| `addresses.deleted` | `Adresse supprimée` | `Address deleted` |

`common.json`:
| Key | FR | EN |
|-----|----|----|
| `actions.add` | `Ajouter` | `Add` |
| `actions.edit` | `Modifier` | `Edit` |
| `nav.profile` | `Profil` | `Profile` |
| `nav.addresses` | `Adresses` | `Addresses` |
| `auth.logout` | `Déconnexion` | `Sign out` |

**i18n completeness:** the repo `i18n:check` script (`scripts/i18n-check.mjs`)
enforces fr/en parity — after adding keys, run `npm run i18n:check` and it MUST
pass. No RTL/font work (FR/EN are LTR Latin; arch §3 LTR-only). No new namespace.

---

## 6. Error & edge handling (every operation)

- **Every mutation/query** surfaces `ApiError` via `errorKey(code)` → `t()` → `useToast({tone:'error'})`. Field-level errors (`error.fields`) map onto the matching react-hook-form field via `setError`.
- **Specific codes:** `AUTH.INVALID_CREDENTIALS`→form-level error on login; `AUTH.ACCOUNT_PENDING_VERIFICATION`→toast + button to `/verify`; `AUTH.ACCOUNT_SUSPENDED`/`BANNED`→blocking toast, stay on login; `AUTH.OTP_INVALID`/`OTP_EXPIRED`→inline error on the code field; `AUTH.OTP_THROTTLED`/`OTP_MAX_ATTEMPTS`→toast + disable resend 30s; `VALIDATION.FAILED`→map `fields`; `ACCOUNT.MAX_ADDRESSES`→toast; `ACCOUNT.ADDRESS_NOT_FOUND`→toast + refetch list; `RATE_LIMITED`→toast `errors:RATE_LIMITED`; `AUTH.REFRESH_INVALID`→clear session + redirect `/login`.
- **Loading states:** queries show `Skeleton`; mutations show `Button loading`. **Empty:** addresses empty→`EmptyState`. **Network down:** `ApiError('INTERNAL',0)`→toast `errors:INTERNAL`.
- **Form validity:** all forms gated by `zodResolver` of the **contract** schema (password min 8/max 72; phone `^\+243\d{9}$`; email; OTP 6 digits; geo bounds). Submit disabled while pending. No client-invented rules.
- **Refresh loop guard:** at most one refresh attempt per request (D4/U5).

---

## 7. Verification checklist (for QA, by flow)

1. `npm install` completes within disk budget; `npm run build --workspace apps/seller-portal` and `npm run typecheck --workspace apps/seller-portal` pass; `npm run lint` clean.
2. With API running in mock mode (`npm run dev:api`) and `npm run dev --workspace apps/seller-portal`: F1–F9 each complete end-to-end against the real mock endpoints.
3. Register seller → devOtp banner shows → OTP verify → lands on Profile with `GET /me` data.
4. Login/Logout/Forgot/Reset all work; refresh-on-401 retries once then redirects on hard failure.
5. Language switch toggles all visible copy (FR↔EN) AND persists + calls `PUT /me/language` when authed; reload preserves locale.
6. Address CRUD: create/edit/delete/default all reflect via list invalidation; validation errors map to fields.
7. Design fidelity: every colour/spacing/radius/shadow resolves to a token (no raw hex/px in `git grep`); copper CTAs + copper price tag present; Wordmark renders Somba(malachite)/&(copper)/Teka(ink); StatusChip map matches arch §9.6.
8. i18n: `npm run i18n:check` passes; no hardcoded user-facing string (`git grep` for literal quotes in JSX shows only `t(...)` keys).
9. No file under `apps/api/` was touched (`git diff --name-only` confined to `packages/ui-web/`, `apps/seller-portal/`, `locales/`, root lock/`package.json`).

---

## 8. Out of scope (explicit — prevents drift)

Self-hosted fonts (P12 asset), favicon/app-icon export (P12), production CSP/
HttpOnly-cookie refresh (P12, D2), device-locale auto-detect (D-LOCALE),
address map-picker (P5, D-GEO), ALL seller-domain screens (products/orders/
payouts/disputes/analytics — need P4), the other two React apps
(warehouse/admin), full modal focus-trap. None of these may be built here.

---

## 9. Known deviations to log in the build note

- **D2** — refresh token in localStorage, not HttpOnly cookie (mock API is body-based). Revisit P12.
- **D-FONT** — Bricolage/Hanken not self-hosted yet; fallback stack only. Revisit P12.
- **D-LOCALE** — initial locale = stored else `fr` (no device detection). Acceptable for a portal.
- **D-GEO** — address geo lat/long are manual number inputs (no map picker) for this slice.

---

## 10. Task assignment — batch 1

**Assigned units:** **U1 + U2** (bundled scaffold + tooling). Tier: **senior**
(Vite/TS/Tailwind monorepo wiring + Intl formatters — not trivial).

**Branch:** `somba/web/u1`  (cut from current `somba-phase1-foundations`).

**Why this batch first:** nothing else can be built until the app compiles and
the design-system package can be imported. U1+U2 stand up the buildable shell
(Vite + TS + Tailwind consuming the merged `@somba/ui-web` preset and
`tokens.css`) and the formatter/env helpers every later unit depends on. They
touch a brand-new subtree only — zero risk to in-flight Phase-1 QA.

**Execute exactly these plan sections:** §4.1 (U1 + U2 in full), honouring §1
decisions D1, D3, D6, D7, D8 and the §4.2 revision note that `lib/format.ts`
re-exports `formatUsd/formatCdf` from `@somba/ui-web` (so for batch 1, add only
`formatDate` locally and leave a TODO import that U3 will satisfy — OR
temporarily inline the two formatters in the app and refactor in U3; **decision:
for batch 1, inline `formatUsd/formatCdf/formatDate` fully in the app
`lib/format.ts`; U3 will extract the two currency ones to ui-web and the app
will re-export** — so batch 1 has no dangling import).

**Build note path:** `docs/agents/builds/somba-web-foundation-U1.md` (cover both
U1 and U2 in this one bundled note; list every file created, the install
command actually run + whether disk held, the four §9 deviations that apply so
far, and the exact `npm run build`/`typecheck`/`lint` output for the app).

**Return contract:**
- Done → set the build note `status: READY_FOR_REVIEW` and return to the
  architect (via PM). Do NOT start U3.
- Stuck/ambiguous/disk-install fails → set `status: STUCK` (or add a
  `## Need guidance` section) and return immediately. Do not improvise a
  dependency choice, a version, or a config value — every value you need is in
  §4.1; if one is genuinely missing, that is a STUCK.

**Do NOT:** touch `apps/api/`, modify `packages/ui-web/tokens.css` or the
preset, add any dependency not in the §4.1 install list, generate fonts/icons,
or build any screen/component (those are U3+).

---

## 11. Batch-1 verification & deviation rulings (architect, 2026-06-08)

**Verdict: PASS.** U1+U2 match §4.1 / D1·D3·D6·D7·D8 exactly. File set,
vite proxy+rewrite, standalone tsconfig, tailwind preset consumption,
global.css (`.tabular`/`.focus-ring`/`.scrim`), the three Intl formatters with
`'—'` guards, and `env.ts` are all as specified. Scope confined to
`apps/seller-portal/` + additive `package-lock.json`; **zero** `apps/api/`,
tokens, or preset edits. typecheck/build/lint/i18n:check all PASS.

**Deviation rulings:**
- **D2 / D-FONT / D-LOCALE / D-GEO** — ACCEPTED (these were pre-authorized in §9).
- **Dev-1: `postcss.config.js`/`tailwind.config.js` → `.cjs`** — **ACCEPTED, RATIFIED as plan amendment.** Reason correct: the app is `"type":"module"`, so `module.exports` in a `.js` file is loaded as ESM and crashes. `.cjs` is the canonical fix; no behaviour change. §4.1 is amended: these two config files are `.cjs`, not `.js`. Future units must reference the `.cjs` names.
- **Dev-2: `typecheck` script `tsc -b --noEmit` → `tsc --noEmit`** — **ACCEPTED, RATIFIED as plan amendment.** Reason correct: TS5094 forbids `--noEmit` with `--build`. The `build` script correctly keeps `tsc -b` for the composite emit; the type-only check correctly uses `tsc --noEmit`. §4.1 package.json `scripts.typecheck` is amended to `tsc --noEmit`.

No fix round required.

---

## 12. Task assignment — batch 2

**Assigned unit:** **U3** (`packages/ui-web` shared React design-system — all 15
components + `index.ts` re-exports + package `exports`/peerDep + package
`tsconfig.json`). Tier: **senior** (typed components, forwardRef, variant
unions, the StatusChip canonical token map — not trivial). Single unit, NOT
bundled: U3 is large and standalone; U4/U5 depend on it and must not start until
it lands and is verified.

**Branch:** `feat/somba-web-foundation` (the web-slice integration branch — see
merge instruction below). Cut U3's work branch `somba/web/u3-wt` from
`feat/somba-web-foundation` **after** batch 1 is merged into it (so U3 sees the
scaffold, the `@somba/ui-web` workspace link, and can be imported by the app).

**Why this batch now:** the scaffold compiles and the workspace link resolves;
the design-system package is the next dependency in the chain (U4 i18n,
U5 client/stores, U6 shell, U7/U8 screens all import its components). Different
subtree (`packages/ui-web/`) from the app screens — clean, isolated unit.

**Execute exactly these plan sections:** §4.2 in full — build all 15 named
components to the exact specs (props unions, base/variant/size class strings,
the verbatim StatusChip §9.6 token map including the `tone?` override prop, the
Wordmark colour split, `CurrencyAmount`/`PriceTag` inline Intl). Honour D9
(tokens-only styling, no raw hex/px, no component library), D7 (no new deps —
React is a **peerDependency** only), and D8. Add `packages/ui-web/src/index.ts`
re-exporting every component + the two formatters, keeping the existing
`TAILWIND_PRESET_PATH`/`TOKENS_CSS_PATH` exports. Add the package `tsconfig.json`
and the `package.json` `exports`/peerDep edits exactly as §4.2 specifies.

**Note carried from batch 1 (binding):** the §4.2 decision stands — `formatUsd`
and `formatCdf` are extracted into `packages/ui-web/src/lib/format.ts` in this
unit and re-exported from `index.ts`. **In the same commit, update the app's
`apps/seller-portal/src/lib/format.ts` to re-export `formatUsd`/`formatCdf` from
`@somba/ui-web` and keep only `formatDate` locally** — this resolves the batch-1
inline placeholder. This is the ONLY edit U3 may make outside `packages/ui-web/`,
and it is a same-named re-export (no behaviour change). Do not touch any other
app file.

**Config-name amendment (binding):** the app's tailwind/postcss config files are
`.cjs` (ratified §11). Do not recreate `.js` variants.

**Build-note path:** `docs/agents/builds/somba-web-foundation-U3.md` (new file).
List every component file + the `index.ts`/`package.json`/`tsconfig.json` edits +
the app `format.ts` re-export edit; include `npm run build`/`typecheck`/`lint`
output for **both** `packages/ui-web` (tsc typecheck) and `apps/seller-portal`
(must still build green after the format.ts re-export); and a `git grep` showing
zero raw hex/px in `packages/ui-web/src/components/`.

**Commit:** `feat(ui-web): shared React design-system components on Malachite&Copper tokens`
(plus the app re-export folded into the same commit, or a second commit
`refactor(seller-portal): re-export currency formatters from @somba/ui-web` —
either is fine; note which in the build note).

**Return contract:**
- Done → set build-note `status: READY_FOR_REVIEW`, return to architect via PM.
  Do NOT start U4/U5.
- Stuck/ambiguous → set `status: STUCK` (or add `## Need guidance`) and return
  immediately. Every class string and prop union is in §4.2; a genuinely missing
  value is a STUCK, not an improvisation.

**Do NOT:** touch `apps/api/`, modify `tokens.css` or the preset, add any
runtime dependency (React is peer-only), build any app screen/router/i18n/client
(U4+), or edit any app file other than `src/lib/format.ts`.
