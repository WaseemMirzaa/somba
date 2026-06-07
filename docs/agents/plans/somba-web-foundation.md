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
fix_round: 1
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

---

## Fix plan round 1 (architect, 2026-06-08) — QA findings #1–#10

**Scope lock (binding for this round).** Every change below stays inside
`apps/seller-portal/` and `packages/ui-web/` ONLY. **No edit to `apps/api/`,
`mock-data/`, `packages/contracts/`, or `locales/`** — a backend developer is
concurrently editing those four trees for the P2 fix round. The QA's top finding
(#1) is intentionally fixed CLIENT-side (an i18next `parse` override), NOT by
changing the API envelope or the locale files. No locale keys are added or
changed in this round (the keys the screens need already exist and `i18n:check`
is green per the QA run).

**Findings ruled:** 9 fixed (#1, #2, #3, #4, #5, #6, #8, #9, #10), 1 ratified
as a plan amendment (#7 — `FormField` omission accepted, no code). Net: 0
deferred to a later phase.

### Fix units (all in one developer task — single platform, serial)

| Unit | Owns (files) | Tier | Findings |
|------|--------------|------|----------|
| **F-U1** | `apps/seller-portal/src/i18n/index.ts` | senior | #1 |
| **F-U2** | `apps/seller-portal/src/stores/session.ts`, `src/api/client.ts`, `src/main.tsx` | senior | #2, #3 |
| **F-U3** | `apps/seller-portal/src/features/auth/FirstPasswordScreen.tsx` | senior | #4 |
| **F-U4** | `apps/seller-portal/src/features/account/AddressBookScreen.tsx`, `src/features/account/ProfileScreen.tsx` | senior | #5, #8 |
| **F-U5** | `apps/seller-portal/src/features/auth/OtpScreen.tsx`, `src/features/auth/ResetScreen.tsx`, `src/api/errors.ts` | senior | #9, #10 |
| **F-U6** | `packages/ui-web/src/components/Wordmark.tsx` | junior | #6 |

All six are **bundled into one developer task** (`bundle: [F-U1..F-U6]`), executed
in order F-U1 → F-U6, **one commit per unit**, one build note
`docs/agents/builds/somba-web-foundation-Ufix1.md`. `max_parallel: 1` (single
platform; F-U6 is the only junior-tier item but folding it into the same task
avoids a second spawn for a one-line colour swap). The developer who takes this
must be **senior (Sonnet)** because F-U1..F-U5 are senior; they execute the
junior F-U6 inline.

---

### F-U1 — [#1 CRITICAL] i18n catalogue double-wrap → client-side `parse` unwrap

**File:** `apps/seller-portal/src/i18n/index.ts`

The http-backend stores the full `{ok,data,meta}` envelope as the namespace
bundle, so every key resolves to `undefined` and the raw key renders. Fix:
unwrap to `.data` at the client backend boundary. **No API change, no locale
file change.**

**Before (line 18):**
```ts
    backend: { loadPath: `${API_BASE}/i18n/{{lng}}/{{ns}}` },
```
**After:**
```ts
    backend: {
      loadPath: `${API_BASE}/i18n/{{lng}}/{{ns}}`,
      parse: (data: string) => {
        const payload = JSON.parse(data) as { ok?: boolean; data?: unknown };
        return (payload?.ok ? payload.data : payload) as Record<string, unknown>;
      },
    },
```
**Rationale for the fallback:** if `ok` is falsy (e.g. a future un-enveloped
response) we return the parsed payload as-is rather than `undefined`, so a
malformed response degrades to "missing keys" rather than a hard throw inside
i18next's loader. The happy path returns `payload.data` exactly as QA prescribed.

**Do NOT** change `loadPath`, the `ns` list, `fallbackLng`, or anything else in
this file. **Do NOT** exempt the route on the server (that is an `apps/api`
change and is forbidden this round).

**Repro that must now pass:** boot the API on port 3000 (`npm run dev:api`),
`npm run dev --workspace apps/seller-portal`, open `/login` — the title, both
field labels, and the submit button render French copy (e.g. "Se connecter",
"E-mail ou téléphone"), NOT the literal keys `auth:login.title` etc. Switch to
EN via the header switcher on an authed screen → copy flips to English.

---

### F-U2 — [#2 CRITICAL + #3 MAJOR] boot-time session restore + non-destructive token refresh

Two coupled fixes. #3 must land first (add a token-only setter) because the boot
restore (#2) depends on it.

#### F-U2a — session store: add `setTokens` (fixes #3 root cause)

**File:** `apps/seller-portal/src/stores/session.ts`

Add a token-only action that updates `accessToken` + persisted refresh token
WITHOUT touching `user`. This removes the `user!` lie in `client.ts`.

**Before (the `SessionState` type, lines 6–12):**
```ts
type SessionState = {
  accessToken: string | null;
  user: PublicUser | null;
  setSession: (accessToken: string, refreshToken: string, user: PublicUser) => void;
  setUser: (user: PublicUser) => void;
  clear: () => void;
};
```
**After:**
```ts
type SessionState = {
  accessToken: string | null;
  user: PublicUser | null;
  setSession: (accessToken: string, refreshToken: string, user: PublicUser) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: PublicUser) => void;
  clear: () => void;
};
```
**Before (the store body, after `setSession`, lines 17–21):**
```ts
  setSession: (accessToken, refreshToken, user) => {
    localStorage.setItem(REFRESH_KEY, refreshToken);
    set({ accessToken, user });
  },
  setUser: (user) => set({ user }),
```
**After:**
```ts
  setSession: (accessToken, refreshToken, user) => {
    localStorage.setItem(REFRESH_KEY, refreshToken);
    set({ accessToken, user });
  },
  setTokens: (accessToken, refreshToken) => {
    localStorage.setItem(REFRESH_KEY, refreshToken);
    set({ accessToken });
  },
  setUser: (user) => set({ user }),
```
Leave `clear()` and `getRefreshToken()` unchanged.

#### F-U2b — client: refresh uses `setTokens` (removes `user!`)

**File:** `apps/seller-portal/src/api/client.ts`

**Before (line 21):**
```ts
  useSessionStore.getState().setSession(tokens.accessToken, tokens.refreshToken, useSessionStore.getState().user!);
```
**After:**
```ts
  useSessionStore.getState().setTokens(tokens.accessToken, tokens.refreshToken);
```
No other change in `client.ts`. The retry-once logic, the 401 branch, and the
`INTERNAL`/`0` network path all stay exactly as they are.

#### F-U2c — boot restore in `main.tsx` (fixes #2)

**File:** `apps/seller-portal/src/main.tsx`

On boot, if a refresh token exists in localStorage, mint an access token via the
refresh path, then `GET /me`, then `setSession`; gate the whole app render behind
a full-screen `Spinner` while pending; on any failure clear the session and fall
through to render (the router's `RequireAuth` then bounces to `/login`).

**Implementation contract — exact rewrite of `main.tsx`:**

Keep all existing imports and add `useEffect, useState` from `react`, the
`apiFetch` client, the session store, `getRefreshToken`, and the `PublicUser`
type. Wrap the existing provider tree in a `<Root />` component that runs the
restore effect and renders a centered full-screen `Spinner` until restore
settles. Use the SAME centered-spinner markup already present in the Suspense
fallback (`flex h-full items-center justify-center` + `<Spinner size={32} />`).

**Before (lines 1–10, imports):**
```ts
import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { Spinner, ToastProvider } from '@somba/ui-web';
import './styles/global.css';
import './i18n';
import i18n from './i18n';
import { router } from './app/router';
```
**After (imports):**
```ts
import { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import type { PublicUser } from '@somba/contracts';
import { Spinner, ToastProvider } from '@somba/ui-web';
import './styles/global.css';
import './i18n';
import i18n from './i18n';
import { router } from './app/router';
import { apiFetch } from './api/client';
import { getRefreshToken, useSessionStore } from './stores/session';
```
**Before (lines 12–28, the QueryClient + render):**
```ts
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner size={32} /></div>}>
          <RouterProvider router={router} />
        </Suspense>
      </ToastProvider>
    </I18nextProvider>
  </QueryClientProvider>,
);
```
**After:**
```ts
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function FullScreenSpinner() {
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner size={32} />
    </div>
  );
}

function Root() {
  const [restoring, setRestoring] = useState<boolean>(() => getRefreshToken() !== null);

  useEffect(() => {
    if (getRefreshToken() === null) return;
    let cancelled = false;
    void (async () => {
      try {
        // apiFetch performs the refresh-on-401 internally; calling an
        // authenticated endpoint with a stale/absent access token triggers the
        // single refresh + retry, then returns the user.
        const me = await apiFetch<PublicUser>('/me');
        const refreshToken = getRefreshToken();
        const accessToken = useSessionStore.getState().accessToken;
        if (!cancelled && accessToken && refreshToken) {
          useSessionStore.getState().setSession(accessToken, refreshToken, me);
        }
      } catch {
        if (!cancelled) useSessionStore.getState().clear();
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (restoring) return <FullScreenSpinner />;

  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <Root />
      </ToastProvider>
    </I18nextProvider>
  </QueryClientProvider>,
);
```

**Why this shape (binding rationale — do not "improve" it):**
- `apiFetch<PublicUser>('/me')` is called with no access token in memory on boot.
  The server returns 401; `apiFetch`'s existing branch sees `res.status===401`,
  `!retried`, `auth!==false`, and a refresh token in localStorage → it runs
  `refreshAccessToken()` (now using `setTokens`, F-U2b) → retries `/me` once →
  returns the user. This reuses the existing refresh path; **do not write a
  separate manual refresh call** in `main.tsx`.
- After success, `accessToken` is populated in the store by `setTokens`; we read
  it back and call `setSession` to also store `user`. (We re-write the refresh
  token to the same value — harmless, keeps a single source of truth.)
- `restoring` initializes to `getRefreshToken() !== null`, so a user with NO
  refresh token never sees the spinner and renders straight to `/login` — no
  blank flash.
- On any failure (`apiFetch` throws `AUTH.REFRESH_INVALID` or `INTERNAL`), we
  `clear()` and fall through; `RequireAuth` redirects to `/login`.
- `cancelled` guards against the effect's async resolving after unmount (React
  18 StrictMode double-invoke safety).

**Repro that must now pass:** log in, land on `/` (Profile), hard-reload the
browser → a brief spinner, then Profile re-renders WITH `GET /me` data; the user
is NOT ejected to `/login`. Clear `localStorage` then reload `/` → redirected to
`/login` (no spinner hang).

---

### F-U3 — [#4 MAJOR] first-password guard re-bounce → update the session user

**File:** `apps/seller-portal/src/features/auth/FirstPasswordScreen.tsx`

The guard reads `useSessionStore().user.mustSetPassword`; the screen only
refetched the TanStack `me` query and never updated the Zustand user, so the
guard kept bouncing. Fix: after success, `GET /me` and `setUser(me)` (the
same source the guard reads), THEN navigate. Drop the now-unused `useMe`
import/`refetch`.

**Before (lines 5–7 imports + line 14 + lines 19–23):**
```ts
import { zFirstPasswordReq, type FirstPasswordReq } from '@somba/contracts';
import { Button, Input } from '@somba/ui-web';
import { useFirstPassword } from '../../api/hooks/auth';
import { useMe } from '../../api/hooks/account';
```
```ts
  const { refetch } = useMe();
```
```ts
  const onSubmit = handleSubmit(async (data) => {
    await first.mutateAsync(data);
    await refetch();
    navigate('/');
  });
```
**After (imports):**
```ts
import { zFirstPasswordReq, type FirstPasswordReq, type PublicUser } from '@somba/contracts';
import { Button, Input, useToast } from '@somba/ui-web';
import { useFirstPassword } from '../../api/hooks/auth';
import { apiFetch } from '../../api/client';
import { ApiError, errorKey } from '../../api/errors';
import { useSessionStore } from '../../stores/session';
```
Remove the `import { useMe } ...` line entirely and remove the
`const { refetch } = useMe();` line.

**After (add `const { toast } = useToast();` alongside the existing hooks, and
replace the submit handler):**
```ts
  const { toast } = useToast();
```
```ts
  const onSubmit = handleSubmit(async (data) => {
    try {
      await first.mutateAsync(data);
      const me = await apiFetch<PublicUser>('/me');
      useSessionStore.getState().setUser(me);
      navigate('/');
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  });
```
`t` already comes from `useTranslation('auth')`; `errorKey('AUTH.…')` resolves
against the `errors` namespace via the `errors:` prefix, and i18next loads all
namespaces, so the toast renders the correct localized error even though the
screen's default ns is `auth`. (This matches the exact pattern in
`LoginScreen.tsx` / `OtpScreen.tsx`.)

**Repro that must now pass:** log in as a seed user with `mustSetPassword:true`
(`usr_rider1` or `usr_warehouse1`), get forced to `/first-password`, set a valid
password (≥8 chars) → land on `/` (Profile) and STAY there (no bounce back to
`/first-password`).

---

### F-U4 — [#5 MAJOR + #8 MINOR] address CRUD failure paths + Skeleton loading

**File:** `apps/seller-portal/src/features/account/AddressBookScreen.tsx`

#### F-U4a — [#5] surface create/update/delete failures

The `onSave` and the delete `onClick` await mutations with no try/catch, so
`ApiError` rejects unhandled — no toast, no field map, modal stays open. Carry
the auth-screen error pattern in: catch → if `error.fields` and we're in the
form modal, map them onto the form via `setError`; otherwise toast
`errorKey(code)`; on `ACCOUNT.ADDRESS_NOT_FOUND` also refetch the list.

To map field errors onto `AddressFormModal`, the modal must expose a way to set
errors. Keep it contained: pass an optional `serverError` callback ref OR — the
simpler, prescribed approach — have `onSave` return the caught error to the
modal is overkill. **Prescribed design:** the modal already owns the form; lift
the try/catch into the modal's submit so field mapping happens where the form
lives, and have `AddressBookScreen` only handle list-level concerns
(ADDRESS_NOT_FOUND refetch on delete, success toasts). Exact changes:

**(1) `AddressFormModal.tsx`** — wrap the save call in try/catch and map
`error.fields` onto the form. Add imports and a `useToast`, and change the
footer save button handler.

**File:** `apps/seller-portal/src/features/account/AddressFormModal.tsx`

**Before (imports, lines 5–6):**
```ts
import { zAddressReq, type Address, type AddressReq } from '@somba/contracts';
import { Button, Input, Modal, Select } from '@somba/ui-web';
```
**After:**
```ts
import { zAddressReq, type Address, type AddressReq } from '@somba/contracts';
import { Button, Input, Modal, Select, useToast } from '@somba/ui-web';
import { ApiError, errorKey } from '../../api/errors';
```
**Before (the destructure, line 20):**
```ts
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AddressReq>({
```
**After (add `setError`):**
```ts
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<AddressReq>({
```
**Add inside the component body (after the `useTranslation` line):**
```ts
  const { toast } = useToast();
```
**Before (the footer save button, line 57):**
```ts
          <Button loading={isSubmitting} onClick={handleSubmit((d) => onSave(d))}>{t('common:actions.save', { defaultValue: 'Enregistrer' })}</Button>
```
**After:**
```ts
          <Button
            loading={isSubmitting}
            onClick={handleSubmit(async (d) => {
              try {
                await onSave(d);
              } catch (e) {
                const code = e instanceof ApiError ? e.code : 'INTERNAL';
                const fields = e instanceof ApiError ? e.fields : undefined;
                if (fields) {
                  for (const [name, msg] of Object.entries(fields)) {
                    setError(name as keyof AddressReq, { message: msg });
                  }
                } else {
                  toast({ message: t(errorKey(code)), tone: 'error' });
                }
              }
            })}
          >
            {t('common:actions.save', { defaultValue: 'Enregistrer' })}
          </Button>
```
The modal's `t` is `useTranslation('account')`; `errorKey` produces `errors:CODE`
which resolves against the loaded `errors` namespace regardless of default ns
(same cross-namespace pattern as the auth screens). Field names from the server
(`geoLat`, `geoLong`, etc.) match `AddressReq` keys exactly, so `setError` lands
on the right input.

**(2) `AddressBookScreen.tsx`** — `onSave` must now let the modal catch errors
(so do NOT swallow there) but still close + toast on success ONLY; and the
delete handler gets its own try/catch with ADDRESS_NOT_FOUND refetch.

**Before (the `onSave` prop, lines 48–54):**
```ts
        onSave={async (body) => {
          if (editing) await update.mutateAsync({ id: editing.id, body });
          else await create.mutateAsync(body);
          toast({ message: t('addresses.saved'), tone: 'success' });
          setAdding(false);
          setEditing(null);
        }}
```
**After (unchanged behaviour on success; errors now propagate to the modal,
which is correct — leave this as-is):**
```ts
        onSave={async (body) => {
          if (editing) await update.mutateAsync({ id: editing.id, body });
          else await create.mutateAsync(body);
          toast({ message: t('addresses.saved'), tone: 'success' });
          setAdding(false);
          setEditing(null);
        }}
```
> NOTE: `onSave` stays as written. Because the modal now wraps the call in
> try/catch, a thrown `ApiError` no longer becomes an unhandled rejection — it
> is caught in the modal. On success the toast + close still run. **No edit to
> `onSave` itself.** The fix for create/update is entirely in the modal (above).

**Before (the delete button handler, line 58 — inside the confirm Modal footer):**
```ts
        <Button variant="danger" onClick={async () => { if (deleting) { await del.mutateAsync(deleting.id); toast({ message: t('addresses.deleted'), tone: 'success' }); setDeleting(null); } }}>{t('common:actions.delete', { defaultValue: 'Supprimer' })}</Button></>}>
```
**After:**
```ts
        <Button variant="danger" onClick={async () => {
          if (!deleting) return;
          try {
            await del.mutateAsync(deleting.id);
            toast({ message: t('addresses.deleted'), tone: 'success' });
          } catch (e) {
            const code = e instanceof ApiError ? e.code : 'INTERNAL';
            toast({ message: t(errorKey(code)), tone: 'error' });
            if (code === 'ACCOUNT.ADDRESS_NOT_FOUND') {
              void refetch();
            }
          } finally {
            setDeleting(null);
          }
        }}>{t('common:actions.delete', { defaultValue: 'Supprimer' })}</Button></>}>
```
**Add the imports + the `refetch` to `AddressBookScreen.tsx`:**

**Before (imports, lines 3–6):**
```ts
import { Button, EmptyState, Modal, useToast } from '@somba/ui-web';
import { useAddresses, useCreateAddress, useDeleteAddress, useUpdateAddress } from '../../api/hooks/account';
import { AddressFormModal } from './AddressFormModal';
import type { Address } from '@somba/contracts';
```
**After:**
```ts
import { Button, EmptyState, Modal, Skeleton, useToast } from '@somba/ui-web';
import { useAddresses, useCreateAddress, useDeleteAddress, useUpdateAddress } from '../../api/hooks/account';
import { AddressFormModal } from './AddressFormModal';
import { ApiError, errorKey } from '../../api/errors';
import type { Address } from '@somba/contracts';
```
**Before (the addresses query destructure, line 11):**
```ts
  const { data: addresses = [], isLoading } = useAddresses();
```
**After (capture `refetch`):**
```ts
  const { data: addresses = [], isLoading, refetch } = useAddresses();
```

#### F-U4b — [#8] Skeleton loading rows (address list + profile)

**File:** `apps/seller-portal/src/features/account/AddressBookScreen.tsx`

**Before (line 19):**
```ts
  if (isLoading) return <p>{t('common:state.loading', { defaultValue: 'Chargement…' })}</p>;
```
**After:**
```ts
  if (isLoading) {
    return (
      <div className="mt-6 space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }
```
(Three rows at `h-20` ≈ the address-card height; `space-y-3` matches the real
list's `mt-6 space-y-3`. `Skeleton` is already exported from `@somba/ui-web`.)

**File:** `apps/seller-portal/src/features/account/ProfileScreen.tsx`

**Before (imports, line 5):**
```ts
import { Button, Input, StatusChip, useToast } from '@somba/ui-web';
```
**After:**
```ts
import { Button, Input, Skeleton, StatusChip, useToast } from '@somba/ui-web';
```
**Before (line 24):**
```ts
  if (isLoading || !me) return <p>{t('common:state.loading', { defaultValue: 'Chargement…' })}</p>;
```
**After:**
```ts
  if (isLoading || !me) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }
```
(`h-8 w-48` = the title placeholder; three `h-11` rows = the three form inputs at
their `h-11` height; `space-y-4` matches the form's `space-y-4`.)

**Repro that must now pass:** create an address with the geo fields cleared so
the server returns `VALIDATION.FAILED {fields:{geoLat,geoLong}}` → inline field
errors appear under Latitude/Longitude, modal stays open. Reach the 10-address
cap → `ACCOUNT.MAX_ADDRESSES` toast, no dead UI. Delete an address that no
longer exists → `ACCOUNT.ADDRESS_NOT_FOUND` toast + list refetches. On a slow
network the address list and profile show skeleton rows, not the bare "Chargement…"
text.

---

### F-U5 — [#9 MINOR + #10 MINOR] clear devOtp on success; collapse dead ternary

#### F-U5a — [#10] collapse identical-branch ternary

**File:** `apps/seller-portal/src/api/errors.ts`

**Before (lines 13–15):**
```ts
export function errorKey(code: string): string {
  return code.includes('.') ? `errors:${code}` : `errors:${code}`;
}
```
**After:**
```ts
export function errorKey(code: string): string {
  return `errors:${code}`;
}
```

#### F-U5b — [#9] clear `somba.devOtp` after a successful verify / reset

**File:** `apps/seller-portal/src/features/auth/OtpScreen.tsx`

In the success branches of `onSubmit`, remove the stored demo code so it cannot
leak into a later OTP screen in the same tab session.

**Before (the success block, lines 30–40):**
```ts
      const res = await verify.mutateAsync(data);
      if ('accessToken' in res) {
        useSessionStore.setState({ accessToken: res.accessToken });
        localStorage.setItem('somba.seller.refresh', res.refreshToken);
        const user = await apiFetch<PublicUser>('/me');
        useSessionStore.getState().setSession(res.accessToken, res.refreshToken, user);
        navigate('/');
      } else {
        toast({ message: t('register.success'), tone: 'success' });
        navigate('/login');
      }
```
**After (add the `sessionStorage.removeItem` once, right after a successful
verify, before branching):**
```ts
      const res = await verify.mutateAsync(data);
      sessionStorage.removeItem('somba.devOtp');
      if ('accessToken' in res) {
        useSessionStore.setState({ accessToken: res.accessToken });
        localStorage.setItem('somba.seller.refresh', res.refreshToken);
        const user = await apiFetch<PublicUser>('/me');
        useSessionStore.getState().setSession(res.accessToken, res.refreshToken, user);
        navigate('/');
      } else {
        toast({ message: t('register.success'), tone: 'success' });
        navigate('/login');
      }
```

**File:** `apps/seller-portal/src/features/auth/ResetScreen.tsx`

**Before (the submit handler, lines 23–27):**
```ts
  const onSubmit = handleSubmit(async (data) => {
    await reset.mutateAsync(data);
    toast({ message: t('password.resetDone'), tone: 'success' });
    navigate('/login');
  });
```
**After:**
```ts
  const onSubmit = handleSubmit(async (data) => {
    await reset.mutateAsync(data);
    sessionStorage.removeItem('somba.devOtp');
    toast({ message: t('password.resetDone'), tone: 'success' });
    navigate('/login');
  });
```
> Note: ResetScreen's existing handler has no try/catch — that is acceptable and
> OUT of scope for this round (QA did not flag it; the forgot/reset flow's error
> surfacing is a separate concern not in the findings). Do NOT add a try/catch
> here; only add the one `removeItem` line.

---

### F-U6 — [#6 MAJOR] invisible "Somba" wordmark on the malachite header — `tier: junior`

**File:** `packages/ui-web/src/components/Wordmark.tsx`

`onDark` only recolours "Teka"; "Somba" stays `text-primary` (#0B5C45) which
equals the header `bg-primary` (#0B5C45) → invisible. Fix: when `onDark`, render
"Somba" in `text-on-primary` (white) and "Teka" in `text-on-primary` (white),
keeping "&" as `text-accent` (copper reads on malachite). Light mode is unchanged
(Somba malachite / & copper / Teka ink).

**Before (lines 16–25):**
```ts
  const tekaClass = onDark ? 'text-on-primary' : 'text-ink';
  return (
    <span
      className={`font-display font-extrabold tracking-[-0.02em] ${sizeClass[size]}`}
    >
      <span className="text-primary">Somba</span>
      <span className="text-accent">&</span>
      <span className={tekaClass}>Teka</span>
    </span>
  );
```
**After:**
```ts
  const sombaClass = onDark ? 'text-on-primary' : 'text-primary';
  const tekaClass = onDark ? 'text-on-primary' : 'text-ink';
  return (
    <span
      className={`font-display font-extrabold tracking-[-0.02em] ${sizeClass[size]}`}
    >
      <span className={sombaClass}>Somba</span>
      <span className="text-accent">&</span>
      <span className={tekaClass}>Teka</span>
    </span>
  );
```
Tokens only — `text-on-primary` and `text-accent` are existing preset tokens; no
raw hex. **Do NOT** touch `tokens.css` or the preset.

**Repro that must now pass:** any authenticated screen — the header reads
"Somba&Teka" fully legible on the green bar (Somba white, & copper, Teka white);
the light-mode wordmark (none rendered in this app yet, but the default branch)
is unchanged.

---

### #7 [MAJOR] `FormField` omission — RATIFIED (no code this round)

The plan's §4.2 item 6 `FormField` was never built; the screens wire
`register()`/`error` directly onto `Input`, which is clean and consistent. **I
ratify the omission** — building `FormField` now would add an unused component
(every screen already works without it) and risk churn. **Plan amendment:** §4.2
item 6 (`FormField`) is struck; the canonical ui-web set is **14 components**
(matching the 14 actually exported in `packages/ui-web/src/index.ts`). The
acceptance-criteria line referencing a 15th component is updated to 14. No file
changes; this is a documentation ruling only. The developer does NOT create
`FormField.tsx`.

---

### Verification (developer runs ALL before setting READY_FOR_REVIEW)

Run from repo root. Backend may be booted on **port 3000** for the web dev's
manual repros (the concurrent backend dev uses 3001 — do not touch their port).

1. `npm run build --workspace apps/seller-portal` → clean (tsc -b + vite build,
   no TS errors, no unused-import errors — note F-U3 removes the `useMe` import,
   so confirm no dangling reference remains).
2. `npm run typecheck --workspace apps/seller-portal` → clean.
3. `npm run lint --workspace apps/seller-portal` → clean (no unused vars; the new
   `setError`, `refetch`, `toast`, `useEffect/useState` are all consumed).
4. `npm run i18n:check` → PASS (this round adds NO locale keys; it must remain
   green — if it fails, the developer changed a locale file, which is forbidden).
5. `npm run typecheck` for `packages/ui-web` (the Wordmark change) → clean; a
   `git grep -nE "#[0-9a-fA-F]{3,6}|[0-9]+px" packages/ui-web/src/components/Wordmark.tsx`
   returns nothing (tokens-only).
6. **Manual repros (API on 3000 + `npm run dev`):**
   - #1: `/login` renders translated FR copy, not raw keys; EN switch flips copy.
   - #2: log in → hard-reload → spinner → Profile re-renders with `/me` data
     (NOT bounced to `/login`). Clear localStorage → reload `/` → `/login`.
   - #4: log in as `usr_rider1` (mustSetPassword) → set password → land on `/`
     and stay (no re-bounce).
   - #5: create address with empty geo → field errors on Lat/Long, modal open;
     delete a bogus id → ADDRESS_NOT_FOUND toast + list refetch.
   - #6: header wordmark fully legible on the green bar.
   - #8: address list + profile show skeleton rows while loading.
   - #9: complete an OTP verify, then navigate to another OTP screen → no stale
     demo code banner.
7. `git diff --name-only` confined to `apps/seller-portal/**` and
   `packages/ui-web/src/components/Wordmark.tsx` ONLY. **Zero** files under
   `apps/api/`, `mock-data/`, `packages/contracts/`, or `locales/`.

### Commits (one per unit, in order)
- F-U1: `fix(seller-portal): unwrap i18n envelope in http-backend parse (QA #1)`
- F-U2: `fix(seller-portal): boot session restore + non-destructive token refresh (QA #2,#3)`
- F-U3: `fix(seller-portal): first-password updates session user to release guard (QA #4)`
- F-U4: `fix(seller-portal): address CRUD error surfacing + skeleton loading (QA #5,#8)`
- F-U5: `fix(seller-portal): clear devOtp on success; collapse errorKey ternary (QA #9,#10)`
- F-U6: `fix(ui-web): wordmark Somba visible on malachite header (QA #6)`

### Build note
`docs/agents/builds/somba-web-foundation-Ufix1.md` — one note covering F-U1..F-U6:
list every file changed per unit, the six commit hashes, the build/typecheck/lint/
i18n:check output, the manual-repro results for #1/#2/#4/#5/#6/#8/#9, and confirm
the `git diff --name-only` scope. Set `status: READY_FOR_REVIEW`. Return to the
architect via the PM — do NOT open a PR (SCRATCH phase merges to the integration
branch; the single project PR comes at the very end).
