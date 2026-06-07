---
slug: somba-phase1-foundations
project: somba
mode: SCRATCH
phase: 1
title: Foundations — NestJS monorepo, contracts, dual-mode DI skeleton, auth/RBAC, i18n base, mock store + integration factory, /config + /health, seed mock-data
owner: architect
status: READY_FOR_BUILD
qa_cadence: per_module
fix_round: 3
updated: 2026-06-09
batch: 5
references:
  architecture: docs/agents/architecture/somba.md
  epic: docs/agents/epics/somba.md
  master_scope: data.md
---

# Phase 1 — Foundations (build plan)

This plan is the build-graded contract for Phase 1. It is exhaustive on
purpose: every file, every signature, every env key, every locale key + FR/EN
string, and every test is specified so developers make **zero** decisions. If
anything here is ambiguous or impossible, that is a `STUCK` for the architect —
do not improvise.

The repo is **greenfield** (confirmed: only `data.md`, `docs/`, `CLAUDE.md`,
`README*`, `LICENSE`, `.claude/` exist; no `package.json`, no `mock-data/`, no
`locales/`). Phase 1 stands up the whole skeleton.

> Backend framework is **NestJS on Express** (arch amendment A1). Design
> tokens are the **"Malachite & Copper"** final set (arch §9, amendment A2);
> they are created as files in this phase (no UI consumes them yet, but
> `ui-web` tokens + Flutter tokens are scaffolded so later phases import them).

---

## 0. Phase-1 acceptance criteria (restated, build-graded)

1. `npm install` at root succeeds; npm workspaces resolve all JS/TS packages.
2. `npm run dev --workspace apps/api` boots the NestJS API in **mock mode**
   with no errors; `GET /health` → `200 {ok:true,data:{status:"ok",...}}`;
   `GET /config` → `200 {ok:true,data:{mode:"mock",profile,version}}`.
3. `packages/contracts` builds and exports: DTO types, zod schemas, the
   `ErrorCode` union, all enums/status/role/capability constants, the i18n key
   list, and API path constants.
4. The DI **Repository Factory** binds Mock repositories (Phase 1 entities only)
   from `DATA_SOURCE_MODE=mock`; the **Integration Factory** binds Mock
   adapters from the same flag. Switching the flag to `live` resolves the
   (stubbed) Sql/Real providers without code changes (Sql/Real bodies are
   `NOT_IMPLEMENTED` stubs in Phase 1 — full bodies land in P10/P11).
5. `/mock-data/*.json` loads into the in-memory `MockStore` on boot with
   relational resolvers available.
6. Auth works end-to-end in mock mode: register → OTP verify → login →
   refresh → logout → forgot/reset → first-password (rider/warehouse).
   Account-state gate enforced. JWT issued/verified. RBAC guard enforces
   role + capability via decorators.
7. Global response **envelope** interceptor, **idempotency** interceptor,
   **zod validation** pipe, **all-exceptions** filter, **request-context**
   middleware, and **throttler** buckets are wired and demonstrably active.
8. i18n base present: `/locales/{fr,en}/` namespaces for Phase-1 strings,
   `enums.json` (all order-status codes + roles), `errors.json` (every
   `ErrorCode`); `GET /i18n/:locale/:namespace` returns the JSON.
9. The **parity test harness** runs (Jest + supertest, mock + live matrix);
   Phase-1 endpoints (`/health`, `/config`, `/auth/*`, `/me`) pass in mock
   mode. (Live mode: harness executes but Phase-1 Sql repos are stubs, so the
   live matrix is marked `skip` with a TODO referencing P10 — see U10.)
10. i18n completeness check passes for all Phase-1 namespaces (no key missing
    in either `fr` or `en`).

---

## 1. Architectural decisions locked for Phase 1

- **Monorepo, npm workspaces** (arch §1.1). Root `package.json` declares
  `workspaces: ["packages/*", "apps/*"]`. Flutter apps are NOT workspaces
  (separate pub toolchain); Phase 1 only scaffolds their `tokens.dart` +
  `pubspec.yaml` skeleton, no app code.
- **TypeScript everywhere** (Node ≥ 20.11 LTS, `"type": "module"` NOT used —
  NestJS uses CommonJS + `tsc`/`nest build`; keep CJS to match Nest defaults).
- **Package manager:** npm (v10+, ships with Node 20). No pnpm/yarn.
- **NestJS** `@nestjs/*` v10. HTTP adapter: default Express
  (`@nestjs/platform-express`).
- **Validation authority = zod** from `contracts`, applied by a custom
  `ZodValidationPipe`. `class-validator` is installed (Nest peer) but we do
  **not** author class-validator DTOs in Phase 1; DTO shapes are zod-inferred
  types.
- **Mode selection via DI `useFactory`** reading `ConfigService` (arch §2.1).
  Repository + integration tokens live in `apps/api/src/config/constants.ts`.
- **Phase-1 entity scope** (only what auth/account/system need):
  `users`, `refresh_tokens`, `otp_codes`, `seller_profiles` (created on seller
  register; approval flow itself is P6/P9), `addresses`, `sub_admin_permissions`,
  `platform_settings`, `audit_logs`, `idempotency_keys`, `fx_rates` (read-only
  for `/config` currency display; seeded). All other tables are **deferred**
  to P2–P4. The `MockStore` loads every `/mock-data/*.json` that exists, but
  Phase 1 only authors fixtures + repositories for the entities above; create
  empty `[]` fixtures for the deferred tables so the store boots cleanly.
- **Password hashing:** `argon2` (argon2id). Library: `argon2` npm.
- **JWT:** `@nestjs/jwt`. Access token TTL 15m, refresh 30d (rotating, hashed
  with argon2 in `refresh_tokens`).
- **OTP:** 6-digit numeric, TTL 10 min, max 5 attempts then lockout; in mock
  mode the OTP is returned in the response `data.devOtp` (mock-only) AND
  "sent" via the Mock SMS/Email adapter (logs). Never expose `devOtp` when
  `APP_PROFILE=production`.
- **Rate limiting:** `@nestjs/throttler` v6 with three named throttlers:
  `auth` (10/min), `otp` (5/min), `default` (120/min). Payment bucket is
  declared now but unused until P2.
- **IDs:** prefixed strings (arch §4). Generator in `utils/ids.ts` using
  `nanoid` (21-char, url-safe) → `"<prefix>_" + nanoid(21)`. Prefixes table
  in §5.7 below.

---

## 2. Work units (partition + tiers + dependencies)

Developers run in **separate git worktrees**. Branch naming:
`somba/p1/<unit_id>`. Each unit commits per the conventional-commit messages
listed in its section. **All units are `tier: senior`** — Phase 1 is pure
foundational engineering with no trivial token-swap/copy-only work, so no
`junior` units exist.

| Unit | Scope (one line) | Tier | Depends on |
|---|---|---|---|
| **U1** | Root monorepo scaffold (workspaces, tsconfig base, eslint/prettier, scripts) | senior | INDEPENDENT |
| **U2** | `packages/contracts` (types, zod, error codes, enums, capabilities, i18n key list, API paths, id prefixes) | senior | SEQUENTIAL: depends_on=U1 |
| **U3** | `/mock-data/*.json` fixtures + `/locales/{fr,en}` JSON catalogues (all Phase-1 namespaces) | senior | SEQUENTIAL: depends_on=U2 |
| **U4** | `apps/api` Nest bootstrap + ConfigModule(env zod) + DataSourceModule (MockStore, interfaces, mock repos, sql stubs, DI tokens) + IntegrationModule (interfaces, mock adapters, real stubs) | senior | SEQUENTIAL: depends_on=U2 |
| **U5** | `common/` cross-cutting: envelope/idempotency/audit interceptors, zod pipe, exceptions filter, request-context middleware, JWT+roles+must-set-password guards, decorators, throttler config | senior | SEQUENTIAL: depends_on=U4 |
| **U6** | Auth domain (register/login/otp/refresh/logout/forgot/reset/first-password) + AuthService + JWT | senior | SEQUENTIAL: depends_on=U5, U3 |
| **U7** | Account domain (`/me`, `/me/language`, `/me/addresses` CRUD) + AccountService | senior | SEQUENTIAL: depends_on=U5, U3 |
| **U8** | System domain (`/health`, `/config`, `/i18n/:locale/:namespace`) + AuditService + FxService(read) | senior | SEQUENTIAL: depends_on=U4 |
| **U9** | `packages/ui-web/tokens.css` + Tailwind preset + `mobile/*/lib/core/theme/tokens.dart` + pubspec font decls (scaffold only) | senior | SEQUENTIAL: depends_on=U1 |
| **U10** | Test harness: Jest config, parity runner (mock+live matrix), i18n completeness test, unit tests for U6/U7/U8 | senior | SEQUENTIAL: depends_on=U6, U7, U8 |

**Parallelism guidance for the PM:** spawn U1 first (everyone depends on it).
After U1 lands: U2 and U9 can run in parallel. After U2: U3 and U4 in parallel.
U5 after U4. U6 + U7 in parallel after U5 + U3. U8 after U4 (can run alongside
U6/U7). U10 last (needs U6/U7/U8).

---

## 3. U1 — Root monorepo scaffold

**Files owned by U1:**
```
/package.json
/tsconfig.base.json
/.eslintrc.cjs
/.prettierrc.json
/.editorconfig
/.nvmrc
/.gitignore                 (EDIT existing — append, do not replace)
/packages/config/package.json
/packages/config/tsconfig.json
/packages/config/eslint-base.cjs
/packages/config/prettier-base.json
```

### 3.1 `/package.json` (root)
```jsonc
{
  "name": "somba",
  "private": true,
  "version": "0.1.0",
  "workspaces": ["packages/*", "apps/*"],
  "engines": { "node": ">=20.11", "npm": ">=10" },
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "lint": "eslint . --ext .ts,.tsx",
    "format": "prettier --write .",
    "typecheck": "tsc -b packages/contracts apps/api",
    "dev:api": "npm run dev --workspace apps/api",
    "test": "npm run test --workspaces --if-present",
    "test:parity": "npm run test:parity --workspace apps/api",
    "i18n:check": "node scripts/i18n-check.mjs"
  },
  "devDependencies": {
    "typescript": "5.4.5",
    "eslint": "8.57.0",
    "@typescript-eslint/eslint-plugin": "7.8.0",
    "@typescript-eslint/parser": "7.8.0",
    "prettier": "3.2.5"
  }
}
```
- `scripts/i18n-check.mjs` is authored in U3 (key-parity check across
  `/locales/fr` and `/locales/en`). U1 only declares the script line.

### 3.2 `/tsconfig.base.json`
```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "Node",
    "lib": ["ES2022"],
    "declaration": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "baseUrl": ".",
    "paths": { "@somba/contracts": ["packages/contracts/src/index.ts"] }
  }
}
```
- `experimentalDecorators` + `emitDecoratorMetadata` are required by NestJS.

### 3.3 `/.eslintrc.cjs` — extends `packages/config/eslint-base.cjs`.
`packages/config/eslint-base.cjs` exports:
```js
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  env: { node: true, es2022: true },
  rules: {
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "@typescript-eslint/no-explicit-any": "warn",
    "no-console": ["warn", { "allow": ["warn", "error"] }]
  },
  ignorePatterns: ["dist", "node_modules", "*.config.*"]
};
```
Root `.eslintrc.cjs`: `module.exports = require("./packages/config/eslint-base.cjs");`

### 3.4 `/.prettierrc.json`
```json
{ "semi": true, "singleQuote": true, "trailingComma": "all", "printWidth": 100, "tabWidth": 2 }
```
`packages/config/prettier-base.json` = identical content (re-exported for apps).

### 3.5 `/.nvmrc` → `20.11.1`. `/.editorconfig`: 2-space indent, LF, UTF-8, final newline.

### 3.6 `.gitignore` — APPEND these lines (do not remove existing):
```
node_modules/
dist/
build/
*.tsbuildinfo
.env
.env.*
!.env.example
coverage/
mobile/**/.dart_tool/
mobile/**/build/
```

### 3.7 `packages/config/package.json`
```json
{ "name": "@somba/config", "version": "0.1.0", "private": true, "main": "eslint-base.cjs" }
```
`packages/config/tsconfig.json`: `{ "extends": "../../tsconfig.base.json" }`.

**U1 verification:** `npm install` at root succeeds; `npx tsc -b` (no errors,
nothing to build yet is fine); `npx eslint .` runs.
**U1 commits:** `chore(repo): scaffold npm-workspaces monorepo with tsconfig/eslint/prettier base`.

---

## 4. U2 — `packages/contracts`

Single source of truth (arch §2.4). **No type/enum/error-code/key is defined
anywhere else.** Phase-1 scope only; later phases extend the same files.

**Files owned by U2:**
```
packages/contracts/package.json
packages/contracts/tsconfig.json
packages/contracts/src/index.ts
packages/contracts/src/enums.ts
packages/contracts/src/error-codes.ts
packages/contracts/src/capabilities.ts
packages/contracts/src/id-prefixes.ts
packages/contracts/src/api-paths.ts
packages/contracts/src/envelope.ts
packages/contracts/src/i18n-keys.ts
packages/contracts/src/dto/auth.dto.ts
packages/contracts/src/dto/account.dto.ts
packages/contracts/src/dto/system.dto.ts
packages/contracts/src/dto/user.dto.ts
packages/contracts/src/dto/address.dto.ts
```

### 4.1 `package.json`
```json
{
  "name": "@somba/contracts",
  "version": "0.1.0",
  "private": true,
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": { "build": "tsc -p tsconfig.json", "test": "echo \"no contracts tests\" && exit 0" },
  "dependencies": { "zod": "3.23.8" }
}
```
`tsconfig.json`: `{ "extends": "../../tsconfig.base.json", "compilerOptions": { "outDir": "dist", "rootDir": "src" }, "include": ["src"] }`.

### 4.2 `enums.ts` — exact union string constants + zod enums
```ts
export const ROLE = ['guest','buyer','seller','rider','warehouse','sub_admin','super_admin'] as const;
export type Role = typeof ROLE[number];

export const USER_STATUS = ['active','pending_verification','suspended','banned'] as const;
export type UserStatus = typeof USER_STATUS[number];

export const LOCALE = ['fr','en'] as const;
export type Locale = typeof LOCALE[number];

export const OTP_PURPOSE = ['verify_phone','verify_email','password_reset'] as const;
export type OtpPurpose = typeof OTP_PURPOSE[number];

export const APPROVAL_STATUS = ['pending','approved','rejected'] as const;   // seller_profiles
export type ApprovalStatus = typeof APPROVAL_STATUS[number];

export const CITY = ['Kinshasa','Lubumbashi'] as const;
export type City = typeof CITY[number];

// Order item/headline statuses (full set; only labels are needed in P1 enums.json)
export const ORDER_STATUS = [
  'PENDING_PAYMENT','PAID','AUTO_PROCESSING','AWAITING_SELLER_CONFIRMATION',
  'READY_FOR_PICKUP','RIDER_ASSIGNED','PICKED_UP','AT_WAREHOUSE','SORTED',
  'OUT_FOR_DELIVERY','DELIVERED','CANCELLED','ON_HOLD','FAILED_DELIVERY',
  'RETURN_REQUESTED','RETURNED','REFUNDED','PARTIALLY_REFUNDED'
] as const;
export type OrderStatus = typeof ORDER_STATUS[number];
```
- Provide matching zod enums where a value is validated:
  `export const zRole = z.enum(ROLE);` `zLocale = z.enum(LOCALE);`
  `zCity = z.enum(CITY);` `zOtpPurpose = z.enum(OTP_PURPOSE);`.

### 4.3 `error-codes.ts` — full union; Phase-1 entries MUST exist, deferred ones too
```ts
export const ERROR_CODE = [
  // AUTH
  'AUTH.INVALID_CREDENTIALS','AUTH.OTP_EXPIRED','AUTH.OTP_INVALID',
  'AUTH.OTP_THROTTLED','AUTH.OTP_MAX_ATTEMPTS','AUTH.ACCOUNT_SUSPENDED',
  'AUTH.ACCOUNT_BANNED','AUTH.ACCOUNT_PENDING_VERIFICATION',
  'AUTH.EMAIL_TAKEN','AUTH.PHONE_TAKEN','AUTH.REFRESH_INVALID',
  'AUTH.RESET_TOKEN_INVALID','AUTH.MUST_SET_PASSWORD','AUTH.WEAK_PASSWORD',
  // VALIDATION / RBAC / GENERIC
  'VALIDATION.FAILED','RBAC.FORBIDDEN','NOT_FOUND','CONFLICT',
  'RATE_LIMITED','IDEMPOTENCY.KEY_REUSED','INTERNAL',
  // ACCOUNT
  'ACCOUNT.ADDRESS_NOT_FOUND','ACCOUNT.MAX_ADDRESSES',
  // (deferred domains — declared now so contracts is complete; used P2+)
  'CART.PROMO_INVALID','CART.PROMO_MIN_NOT_MET','CART.PROMO_EXPIRED',
  'CART.PROMO_USAGE_EXCEEDED','CART.PROMO_SCOPE_MISMATCH',
  'CHECKOUT.OUT_OF_STOCK','CHECKOUT.PRICE_CHANGED','CHECKOUT.COD_CAP_EXCEEDED',
  'PAYMENT.DECLINED','PAYMENT.TIMEOUT','ORDER.NOT_FOUND',
  'ORDER.CANCEL_NOT_ALLOWED','STATE.ILLEGAL_TRANSITION','SELLER.NOT_APPROVED',
  'RETURN.WINDOW_EXPIRED','PAYOUT.BELOW_MINIMUM','COD.ALREADY_RECONCILED'
] as const;
export type ErrorCode = typeof ERROR_CODE[number];
```
- Every code here MUST have a matching key in `/locales/{fr,en}/errors.json`
  (U3). The i18n completeness test (U10) enforces this against `ERROR_CODE`.

### 4.4 `capabilities.ts`
```ts
export const CAPABILITY = [
  'browse_catalogue','place_order','manage_own_products','confirm_ready',
  'fulfil_tasks','warehouse_ops','approve_seller','authorise_refund',
  'resolve_dispute','approve_payout','configure_settings','manage_promos',
  'manage_categories','manage_banners','manual_order_override','view_audit_log',
  'reconcile_cod','takedown_review'
] as const;
export type Capability = typeof CAPABILITY[number];

// Default role→capability map (super_admin gets all; sub_admin gets scoped rows)
export const ROLE_CAPABILITIES: Record<string, Capability[]> = {
  guest: ['browse_catalogue'],
  buyer: ['browse_catalogue','place_order'],
  seller: ['manage_own_products','confirm_ready'],
  rider: ['fulfil_tasks'],
  warehouse: ['warehouse_ops','reconcile_cod'],
  sub_admin: [],            // granted per-row via sub_admin_permissions
  super_admin: [/* all */]  // RolesGuard treats super_admin as wildcard
};
```

### 4.5 `id-prefixes.ts`
```ts
export const ID_PREFIX = {
  user: 'usr', refreshToken: 'rt', otp: 'otp', sellerProfile: 'sp',
  address: 'addr', subAdminPerm: 'sap', platformSetting: 'set',
  audit: 'aud', idempotency: 'idem', fxRate: 'fx',
  // deferred (declared for completeness)
  category: 'cat', product: 'prod', variant: 'var', cart: 'cart',
  cartItem: 'ci', order: 'ord', orderItem: 'oi', payment: 'pay',
  refund: 'ref', codRemittance: 'codr', warehouse: 'wh', zone: 'zone',
  batch: 'batch', task: 'task', commission: 'comm', earning: 'se',
  payout: 'pout', riderEarning: 're', promo: 'promo', redemption: 'pr',
  review: 'rev', wishlist: 'wish', follow: 'fol', return: 'ret',
  dispute: 'disp', notification: 'ntf', banner: 'ban'
} as const;
```

### 4.6 `api-paths.ts` — Phase-1 paths as constants (string literals)
```ts
export const PATHS = {
  health: '/health', config: '/config', i18n: '/i18n/:locale/:namespace',
  auth: {
    register: '/auth/register', login: '/auth/login',
    otpVerify: '/auth/otp/verify', otpResend: '/auth/otp/resend',
    refresh: '/auth/refresh', logout: '/auth/logout',
    forgot: '/auth/password/forgot', reset: '/auth/password/reset',
    firstPassword: '/auth/first-password'
  },
  me: '/me', meLanguage: '/me/language', meAddresses: '/me/addresses'
} as const;
```

### 4.7 `envelope.ts`
```ts
export interface SuccessEnvelope<T> { ok: true; data: T; meta?: PaginationMeta; }
export interface ErrorEnvelope {
  ok: false;
  error: { code: string; fields?: Record<string,string>; requestId: string };
}
export interface PaginationMeta { page: number; limit: number; total: number; totalPages: number; }
```

### 4.8 `i18n-keys.ts`
- Exports `const I18N_NAMESPACES = ['common','auth','account','errors','enums','system'] as const;`
  (Phase-1 subset of arch §3.2). Later phases add the rest.
- Exports a `type I18nKey` helper documented as "namespace:section.key" — not
  enumerated exhaustively here; the completeness test (U10) checks file-to-file
  parity, plus `ERROR_CODE`/`ORDER_STATUS`/`ROLE` coverage in errors/enums.

### 4.9 DTOs (zod schemas + inferred types). Author each as
`export const zXxx = z.object({...}); export type Xxx = z.infer<typeof zXxx>;`

`dto/auth.dto.ts`:
- `zRegisterReq`: `{ role: z.enum(['buyer','seller']), name: z.string().min(2).max(160), email: z.string().email().max(190).optional(), phone: z.string().regex(/^\+243\d{9}$/).optional(), password: z.string().min(8).max(72), language: zLocale.default('fr') }` with a `.refine(d => d.email || d.phone, ...)` (at least one identifier). Password rule comment: min 8, max 72 (argon2/bcrypt safe).
- `zLoginReq`: `{ identifier: z.string().min(3), password: z.string().min(1) }` (identifier = email or phone).
- `zOtpVerifyReq`: `{ identifier: z.string(), purpose: zOtpPurpose, code: z.string().length(6).regex(/^\d{6}$/) }`.
- `zOtpResendReq`: `{ identifier: z.string(), purpose: zOtpPurpose }`.
- `zRefreshReq`: `{ refreshToken: z.string().min(10) }`.
- `zForgotReq`: `{ identifier: z.string() }`.
- `zResetReq`: `{ identifier: z.string(), code: z.string().length(6).regex(/^\d{6}$/), newPassword: z.string().min(8).max(72) }`.
- `zFirstPasswordReq`: `{ newPassword: z.string().min(8).max(72) }`.
- Response types: `AuthTokens = { accessToken: string; refreshToken: string; expiresIn: number }`; `RegisterRes = { userId: string; status: UserStatus; otpRequired: boolean; devOtp?: string }` (`devOtp` mock/non-prod only).

`dto/user.dto.ts`: `PublicUser = { id, role, name, email: string|null, phone: string|null, status, language, emailVerified: boolean, phoneVerified: boolean, mustSetPassword: boolean, createdAt: string }`. (Never expose `password_hash`.)

`dto/account.dto.ts`: `zUpdateMeReq` = `{ name: z.string().min(2).max(160).optional(), email: z.string().email().optional(), phone: z.string().regex(/^\+243\d{9}$/).optional() }`; `zSetLanguageReq` = `{ language: zLocale }`.

`dto/address.dto.ts`: `zAddressReq` = `{ label: z.string().max(60).optional(), recipient: z.string().min(2).max(160), phone: z.string().regex(/^\+243\d{9}$/), city: zCity, commune: z.string().min(1).max(80), street: z.string().min(1).max(190), landmark: z.string().max(190).optional(), geoLat: z.number().min(-90).max(90), geoLong: z.number().min(-180).max(180), isDefault: z.boolean().default(false) }`. `Address` response type mirrors the DB columns (camelCase), `zoneId: string|null`.

`dto/system.dto.ts`: `ConfigRes = { mode: 'mock'|'live'; profile: string; version: string; supportedLocales: Locale[]; currencyDisplay: string[]; fxRate: number }`; `HealthRes = { status: 'ok'; uptimeSec: number; mode: string; timestamp: string }`.

### 4.10 `index.ts` re-exports every file above.

**U2 verification:** `npm run build --workspace packages/contracts` emits
`dist/`; `npx tsc -b packages/contracts` clean.
**U2 commits:** `feat(contracts): add shared types, zod schemas, error codes, enums, capabilities, id prefixes, api paths, dtos for phase 1`.

---

## 5. U3 — Fixtures + locale catalogues

**Files owned by U3:**
```
/mock-data/users.json
/mock-data/refresh_tokens.json          ([])
/mock-data/otp_codes.json               ([])
/mock-data/seller_profiles.json
/mock-data/addresses.json
/mock-data/sub_admin_permissions.json
/mock-data/platform_settings.json
/mock-data/audit_logs.json              ([])
/mock-data/idempotency_keys.json        ([])
/mock-data/fx_rates.json
/mock-data/categories.json              ([])   # deferred-table empties
/mock-data/products.json                ([])
/mock-data/variants.json                ([])
/mock-data/carts.json                   ([])
/mock-data/cart_items.json              ([])
/mock-data/orders.json                  ([])
/mock-data/order_items.json             ([])
/mock-data/payments.json                ([])
/mock-data/refunds.json                 ([])
/mock-data/cod_remittances.json         ([])
/mock-data/warehouses.json              ([])
/mock-data/zones.json                   ([])
/mock-data/dispatch_batches.json        ([])
/mock-data/delivery_tasks.json          ([])
/mock-data/commissions.json             ([])
/mock-data/seller_earnings.json         ([])
/mock-data/payouts.json                 ([])
/mock-data/rider_earnings.json          ([])
/mock-data/promo_codes.json             ([])
/mock-data/promo_redemptions.json       ([])
/mock-data/reviews.json                 ([])
/mock-data/wishlists.json               ([])
/mock-data/store_follows.json           ([])
/mock-data/returns.json                 ([])
/mock-data/disputes.json                ([])
/mock-data/notifications.json           ([])
/mock-data/banners.json                 ([])
/locales/fr/common.json   /locales/en/common.json
/locales/fr/auth.json     /locales/en/auth.json
/locales/fr/account.json  /locales/en/account.json
/locales/fr/errors.json   /locales/en/errors.json
/locales/fr/enums.json    /locales/en/enums.json
/locales/fr/system.json   /locales/en/system.json
/scripts/i18n-check.mjs
```

### 5.1 Fixture conventions
- Every object uses camelCase keys matching the repository's serialized shape
  (the mock repo returns camelCase; SQL repo will map snake_case → camelCase in
  P10 to preserve parity). IDs use the §4.5 prefixes, e.g. `"usr_aa... "`.
- Stable, human-readable ids for seed users (so tests can reference them):
  `usr_superadmin`, `usr_buyer1`, `usr_buyer2`, `usr_seller1`, `usr_rider1`,
  `usr_warehouse1`, `usr_subadmin1`.

### 5.2 `users.json` — seed exactly these 7 users. All `passwordHash` =
the argon2id hash of the password `"Passw0rd!"` (developer generates ONE hash
with `npx ts-node -e` using the `argon2` lib at default params and pastes the
SAME hash string into every user; the value is identical across users because
they share the password — acceptable for seed). Fields per user:
`id, role, name, email, phone, passwordHash, status, language, emailVerified,
phoneVerified, suspensionReason(null), mustSetPassword, createdAt, deletedAt(null)`.

| id | role | name | email | phone | status | mustSetPassword |
|---|---|---|---|---|---|---|
| usr_superadmin | super_admin | Admin Somba | admin@somba.cd | +243810000001 | active | false |
| usr_buyer1 | buyer | Aline Mbala | aline@example.cd | +243810000002 | active | false |
| usr_buyer2 | buyer | Jean Kasa | jean@example.cd | +243810000003 | pending_verification | false |
| usr_seller1 | seller | Boutique Kin | seller@example.cd | +243810000004 | active | false |
| usr_rider1 | rider | Patrick Lelo | rider@example.cd | +243810000005 | active | true |
| usr_warehouse1 | warehouse | Depot Gombe | wh@example.cd | +243810000006 | active | true |
| usr_subadmin1 | sub_admin | Sub Admin | sub@example.cd | +243810000007 | active | false |
- `language`: `fr` for all except `usr_buyer1` = `en` (so language tests have
  both). `emailVerified`/`phoneVerified` = true for `active` users, false for
  `usr_buyer2`.

### 5.3 `seller_profiles.json` — one row for `usr_seller1`:
`{ id:"sp_seller1", userId:"usr_seller1", businessName:"Boutique Kin",
ownerName:"Boutique Kin", businessType:"retail", contactPhone:"+243810000004",
city:"Kinshasa", address:"12 Av. du Commerce, Gombe", payoutDetails:{method:"airtel",account:"+243810000004"},
slug:"boutique-kin", logo:null, banner:null, descriptionFr:"Mode et accessoires.",
descriptionEn:"Fashion and accessories.", taglineFr:"Le style à Kinshasa",
taglineEn:"Style in Kinshasa", accentColour:null, layout:"grid", socialLinks:null,
approvalStatus:"approved", rejectionReason:null, published:true,
createdAt:"2026-05-01T08:00:00.000Z" }`.

### 5.4 `addresses.json` — one for `usr_buyer1`:
`{ id:"addr_buyer1a", userId:"usr_buyer1", label:"Maison", recipient:"Aline Mbala",
phone:"+243810000002", city:"Kinshasa", commune:"Gombe", street:"10 Av. Colonel Ebeya",
landmark:"près du marché", geoLat:-4.3217, geoLong:15.3125, zoneId:null,
isDefault:true, createdAt:"2026-05-02T09:00:00.000Z", deletedAt:null }`.

### 5.5 `sub_admin_permissions.json` — grant `usr_subadmin1` two capabilities:
two rows `{ id:"sap_1", userId:"usr_subadmin1", capability:"approve_seller", createdAt:"2026-05-01T08:00:00.000Z" }`
and `{ id:"sap_2", ..., capability:"resolve_dispute" }`.

### 5.6 `platform_settings.json` — seed the rows from arch §4 (each
`{ id:"set_<key>", settingKey, value, updatedBy:"usr_superadmin", updatedAt:"2026-05-01T08:00:00.000Z" }`):
`default_commission_rate {rate:10.0}`, `delivery_fee_by_zone {}`,
`cod_max_order_value {usd:150.0}`, `cod_enabled {enabled:true}`,
`payout_schedule {cadence:"weekly",clearance_hours:48,min_payout_usd:10}`,
`returns_policy {window_days:7,platform_pays_return:true}`,
`reservation_ttl_minutes {minutes:30}`, `tax {rate:0.0}`,
`supported_locales ["fr","en"]`, `currency_display ["USD","CDF"]`.

### 5.7 `fx_rates.json` — one current rate:
`{ id:"fx_current", base:"USD", quote:"CDF", rate:2750.0000, effectiveAt:"2026-06-01T00:00:00.000Z", setBy:"usr_superadmin" }`.

### 5.8 Locale catalogues — author EVERY key below in BOTH `fr` and `en`.
Key format inside JSON: nested objects (`{"section":{"key":"text"}}`); the
client reads `namespace:section.key`. **Exact strings (FR / EN):**

**`common.json`**
| key | FR | EN |
|---|---|---|
| `actions.save` | Enregistrer | Save |
| `actions.cancel` | Annuler | Cancel |
| `actions.confirm` | Confirmer | Confirm |
| `actions.delete` | Supprimer | Delete |
| `actions.retry` | Réessayer | Retry |
| `actions.back` | Retour | Back |
| `state.loading` | Chargement… | Loading… |
| `state.empty` | Aucun élément | Nothing here yet |
| `state.error` | Une erreur est survenue | Something went wrong |
| `currency.usd` | USD | USD |
| `currency.cdf` | CDF | CDF |
| `lang.fr` | Français | French |
| `lang.en` | Anglais | English |

**`auth.json`**
| key | FR | EN |
|---|---|---|
| `register.title` | Créer un compte | Create an account |
| `register.success` | Compte créé. Vérifiez le code envoyé. | Account created. Check the code sent to you. |
| `login.title` | Connexion | Sign in |
| `login.submit` | Se connecter | Sign in |
| `otp.title` | Vérification | Verification |
| `otp.prompt` | Saisissez le code à 6 chiffres | Enter the 6-digit code |
| `otp.resend` | Renvoyer le code | Resend code |
| `password.forgotTitle` | Mot de passe oublié | Forgot password |
| `password.resetTitle` | Réinitialiser le mot de passe | Reset password |
| `password.firstTitle` | Définir votre mot de passe | Set your password |
| `logout.done` | Vous êtes déconnecté | You are signed out |

**`account.json`**
| key | FR | EN |
|---|---|---|
| `profile.title` | Mon profil | My profile |
| `profile.name` | Nom | Name |
| `profile.email` | E-mail | Email |
| `profile.phone` | Téléphone | Phone |
| `language.title` | Langue | Language |
| `language.saved` | Langue mise à jour | Language updated |
| `addresses.title` | Mes adresses | My addresses |
| `addresses.add` | Ajouter une adresse | Add address |
| `addresses.default` | Adresse par défaut | Default address |
| `addresses.empty` | Aucune adresse enregistrée | No saved addresses |

**`system.json`**
| key | FR | EN |
|---|---|---|
| `health.ok` | Service opérationnel | Service healthy |
| `demoBadge` | Données de démonstration | Demo data |

**`errors.json`** — one key per `ErrorCode` (§4.3), nested by domain. Provide
all of them. Examples (author the full set):
| key | FR | EN |
|---|---|---|
| `AUTH.INVALID_CREDENTIALS` | Identifiants invalides | Invalid credentials |
| `AUTH.OTP_EXPIRED` | Le code a expiré | The code has expired |
| `AUTH.OTP_INVALID` | Code incorrect | Incorrect code |
| `AUTH.OTP_THROTTLED` | Trop de tentatives, réessayez plus tard | Too many attempts, try again later |
| `AUTH.OTP_MAX_ATTEMPTS` | Nombre maximal de tentatives atteint | Maximum attempts reached |
| `AUTH.ACCOUNT_SUSPENDED` | Compte suspendu | Account suspended |
| `AUTH.ACCOUNT_BANNED` | Compte banni | Account banned |
| `AUTH.ACCOUNT_PENDING_VERIFICATION` | Compte non vérifié | Account not verified |
| `AUTH.EMAIL_TAKEN` | Cet e-mail est déjà utilisé | This email is already in use |
| `AUTH.PHONE_TAKEN` | Ce numéro est déjà utilisé | This phone is already in use |
| `AUTH.REFRESH_INVALID` | Session expirée, reconnectez-vous | Session expired, sign in again |
| `AUTH.RESET_TOKEN_INVALID` | Lien de réinitialisation invalide | Invalid reset link |
| `AUTH.MUST_SET_PASSWORD` | Vous devez définir un mot de passe | You must set a password |
| `AUTH.WEAK_PASSWORD` | Mot de passe trop faible (min. 8 caractères) | Password too weak (min. 8 characters) |
| `VALIDATION.FAILED` | Données invalides | Invalid input |
| `RBAC.FORBIDDEN` | Accès refusé | Access denied |
| `NOT_FOUND` | Introuvable | Not found |
| `CONFLICT` | Conflit | Conflict |
| `RATE_LIMITED` | Trop de requêtes | Too many requests |
| `IDEMPOTENCY.KEY_REUSED` | Requête déjà traitée | Request already processed |
| `INTERNAL` | Erreur interne | Internal error |
| `ACCOUNT.ADDRESS_NOT_FOUND` | Adresse introuvable | Address not found |
| `ACCOUNT.MAX_ADDRESSES` | Nombre maximal d'adresses atteint | Maximum number of addresses reached |
- For the **deferred** codes (CART.*, CHECKOUT.*, PAYMENT.*, ORDER.*, STATE.*,
  SELLER.*, RETURN.*, PAYOUT.*, COD.*) also add FR/EN entries now (so the
  completeness gate is green). Strings:
  `CART.PROMO_INVALID` "Code promo invalide"/"Invalid promo code";
  `CART.PROMO_MIN_NOT_MET` "Montant minimum non atteint"/"Minimum order not met";
  `CART.PROMO_EXPIRED` "Code promo expiré"/"Promo code expired";
  `CART.PROMO_USAGE_EXCEEDED` "Limite d'utilisation atteinte"/"Usage limit reached";
  `CART.PROMO_SCOPE_MISMATCH` "Code non applicable"/"Code not applicable";
  `CHECKOUT.OUT_OF_STOCK` "Stock insuffisant"/"Out of stock";
  `CHECKOUT.PRICE_CHANGED` "Le prix a changé"/"Price has changed";
  `CHECKOUT.COD_CAP_EXCEEDED` "Paiement à la livraison non disponible pour ce montant"/"Cash on delivery not available for this amount";
  `PAYMENT.DECLINED` "Paiement refusé"/"Payment declined";
  `PAYMENT.TIMEOUT` "Délai de paiement dépassé"/"Payment timed out";
  `ORDER.NOT_FOUND` "Commande introuvable"/"Order not found";
  `ORDER.CANCEL_NOT_ALLOWED` "Annulation impossible"/"Cancellation not allowed";
  `STATE.ILLEGAL_TRANSITION` "Action non autorisée"/"Action not allowed";
  `SELLER.NOT_APPROVED` "Vendeur non approuvé"/"Seller not approved";
  `RETURN.WINDOW_EXPIRED` "Délai de retour dépassé"/"Return window expired";
  `PAYOUT.BELOW_MINIMUM` "Montant inférieur au minimum"/"Below minimum payout";
  `COD.ALREADY_RECONCILED` "Déjà réconcilié"/"Already reconciled".

**`enums.json`** — `orderStatus.<CODE>` for every `ORDER_STATUS` and
`role.<role>` for every `ROLE`. Order-status labels:
| code | FR | EN |
|---|---|---|
| PENDING_PAYMENT | En attente de paiement | Awaiting payment |
| PAID | Payé | Paid |
| AUTO_PROCESSING | Traitement | Processing |
| AWAITING_SELLER_CONFIRMATION | En attente du vendeur | Awaiting seller |
| READY_FOR_PICKUP | Prêt pour collecte | Ready for pickup |
| RIDER_ASSIGNED | Livreur assigné | Rider assigned |
| PICKED_UP | Collecté | Picked up |
| AT_WAREHOUSE | À l'entrepôt | At warehouse |
| SORTED | Trié | Sorted |
| OUT_FOR_DELIVERY | En livraison | Out for delivery |
| DELIVERED | Livré | Delivered |
| CANCELLED | Annulé | Cancelled |
| ON_HOLD | En attente | On hold |
| FAILED_DELIVERY | Échec de livraison | Delivery failed |
| RETURN_REQUESTED | Retour demandé | Return requested |
| RETURNED | Retourné | Returned |
| REFUNDED | Remboursé | Refunded |
| PARTIALLY_REFUNDED | Partiellement remboursé | Partially refunded |
Role labels: guest=Invité/Guest, buyer=Acheteur/Buyer, seller=Vendeur/Seller,
rider=Livreur/Rider, warehouse=Entrepôt/Warehouse, sub_admin=Sous-administrateur/Sub-admin,
super_admin=Administrateur/Super admin.

### 5.9 `scripts/i18n-check.mjs`
- Node ESM script. Reads `/locales/fr/*.json` and `/locales/en/*.json`,
  flattens each to dot-keys, asserts the key sets are **identical** per
  namespace (symmetric difference must be empty). Also imports
  `packages/contracts/dist/error-codes.js` (build contracts first) and asserts
  every `ErrorCode` exists as a key in `errors.json` (both locales). Exit code
  `1` and print the missing keys on any mismatch; `0` otherwise.

**U3 verification:** `node scripts/i18n-check.mjs` exits 0; every `*.json`
parses (run `node -e "require('./mock-data/users.json')"`-style check or rely
on the API boot in U4).
**U3 commits:** `feat(data): seed mock-data fixtures and fr/en locale catalogues for phase 1`.

---

## 6. U4 — API bootstrap + ConfigModule + DataSourceModule + IntegrationModule

**Files owned by U4** (under `apps/api/`):
```
apps/api/package.json
apps/api/tsconfig.json
apps/api/tsconfig.build.json
apps/api/nest-cli.json
apps/api/.env.example
apps/api/src/main.ts
apps/api/src/app.module.ts
apps/api/src/config/constants.ts
apps/api/src/config/env.validation.ts
apps/api/src/config/app-config.module.ts
apps/api/src/datasource/data-source.module.ts
apps/api/src/datasource/mock/mock-store.ts
apps/api/src/datasource/mock/mock-base.repository.ts
apps/api/src/datasource/mock/mock-user.repository.ts
apps/api/src/datasource/mock/mock-refresh-token.repository.ts
apps/api/src/datasource/mock/mock-otp.repository.ts
apps/api/src/datasource/mock/mock-seller-profile.repository.ts
apps/api/src/datasource/mock/mock-address.repository.ts
apps/api/src/datasource/mock/mock-sub-admin-perm.repository.ts
apps/api/src/datasource/mock/mock-platform-setting.repository.ts
apps/api/src/datasource/mock/mock-audit.repository.ts
apps/api/src/datasource/mock/mock-idempotency.repository.ts
apps/api/src/datasource/mock/mock-fx-rate.repository.ts
apps/api/src/datasource/sql/sql-stub.repository.ts
apps/api/src/datasource/interfaces/*.repository.interface.ts   (one per P1 entity)
apps/api/src/integration/integration.module.ts
apps/api/src/integration/interfaces/*.interface.ts
apps/api/src/integration/mock/mock-sms.adapter.ts
apps/api/src/integration/mock/mock-email.adapter.ts
apps/api/src/integration/mock/mock-push.adapter.ts
apps/api/src/integration/real/real-stub.adapter.ts
apps/api/src/utils/ids.ts
apps/api/src/utils/money.ts
apps/api/src/utils/logger.ts
apps/api/src/utils/errors.ts
apps/api/src/utils/pagination.ts
```

### 6.1 `package.json` (api)
```jsonc
{
  "name": "@somba/api",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main.js",
    "test": "jest",
    "test:parity": "jest --config jest.parity.config.cjs"
  },
  "dependencies": {
    "@nestjs/common": "10.3.8", "@nestjs/core": "10.3.8",
    "@nestjs/platform-express": "10.3.8", "@nestjs/config": "3.2.2",
    "@nestjs/jwt": "10.2.0", "@nestjs/schedule": "4.0.2",
    "@nestjs/throttler": "6.0.0",
    "@somba/contracts": "*", "argon2": "0.40.1", "nanoid": "3.3.7",
    "zod": "3.23.8", "reflect-metadata": "0.2.2", "rxjs": "7.8.1",
    "knex": "3.1.0", "mysql2": "3.9.7", "handlebars": "4.7.8"
  },
  "devDependencies": {
    "@nestjs/cli": "10.3.2", "@nestjs/testing": "10.3.8",
    "@types/node": "20.12.7", "@types/jest": "29.5.12",
    "@types/supertest": "6.0.2", "jest": "29.7.0", "ts-jest": "29.1.2",
    "supertest": "7.0.0", "ts-node": "10.9.2", "typescript": "5.4.5"
  }
}
```
- `nanoid@3` (CJS) chosen deliberately (v4+ is ESM-only; Nest is CJS).
- `knex`/`mysql2` are listed now because the Sql stub imports types; the live
  connection is not opened in mock mode.

### 6.2 `tsconfig.json` (api): extends base, `outDir dist`, `rootDir src`,
`types: ["node","jest"]`. `nest-cli.json`: `{ "collection":"@nestjs/schematics", "sourceRoot":"src" }`.

### 6.3 `.env.example` (copy → `.env` to run). Keys + Phase-1 defaults:
```
APP_PROFILE=development            # development|staging|production
PORT=3000
DATA_SOURCE_MODE=mock              # mock|live
MOCK_PERSIST=false                 # if true, mock writes flush back to /mock-data
MOCK_LATENCY_MS=0
SEED_FROM=/mock-data
APP_VERSION=0.1.0
JWT_ACCESS_SECRET=dev-access-secret-change-me
JWT_REFRESH_SECRET=dev-refresh-secret-change-me
JWT_ACCESS_TTL=900                 # seconds (15m)
JWT_REFRESH_TTL=2592000            # seconds (30d)
OTP_TTL_SECONDS=600
OTP_MAX_ATTEMPTS=5
# live-mode (unused in mock):
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=somba
DB_PASSWORD=
DB_NAME=somba
```

### 6.4 `config/env.validation.ts` — exports `validateEnv(raw): Env` using a
zod schema for every key above (coerce numbers; `DATA_SOURCE_MODE` enum
`['mock','live']`; `APP_PROFILE` enum). Used as `ConfigModule.forRoot({ isGlobal:true, validate: validateEnv })` in `app-config.module.ts`. On failure, throw (boot aborts) — this is the secrets-at-boot gate (security §10).

### 6.5 `config/constants.ts` — DI token symbols:
```ts
export const REPO = {
  USER: Symbol('USER_REPO'), REFRESH_TOKEN: Symbol('REFRESH_TOKEN_REPO'),
  OTP: Symbol('OTP_REPO'), SELLER_PROFILE: Symbol('SELLER_PROFILE_REPO'),
  ADDRESS: Symbol('ADDRESS_REPO'), SUB_ADMIN_PERM: Symbol('SUB_ADMIN_PERM_REPO'),
  PLATFORM_SETTING: Symbol('PLATFORM_SETTING_REPO'), AUDIT: Symbol('AUDIT_REPO'),
  IDEMPOTENCY: Symbol('IDEMPOTENCY_REPO'), FX_RATE: Symbol('FX_RATE_REPO')
} as const;
export const INTEGRATION = {
  SMS: Symbol('SMS_PROVIDER'), EMAIL: Symbol('EMAIL_PROVIDER'),
  PUSH: Symbol('PUSH_PROVIDER')
} as const;
```

### 6.6 Repository interfaces (`datasource/interfaces/`). Generic base:
```ts
export interface IBaseRepository<T> {
  findById(id: string): Promise<T | null>;
  findOne(where: Partial<T>): Promise<T | null>;
  findMany(where?: Partial<T>, opts?: { page?: number; limit?: number; sort?: string }): Promise<{ rows: T[]; total: number }>;
  create(entity: Omit<T,'id'|'createdAt'> & { id?: string }): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
  softDelete(id: string): Promise<void>;   // sets deletedAt where supported
}
```
- One `I<Entity>Repository extends IBaseRepository<Entity>` per Phase-1 entity.
  Entity-specific methods to declare:
  - `IUserRepository`: `findByIdentifier(idf: string): Promise<User|null>` (matches email OR phone).
  - `IRefreshTokenRepository`: `findByHash(hash): Promise<RefreshToken|null>`, `revokeAllForUser(userId): Promise<void>`.
  - `IOtpRepository`: `findActive(identifier, purpose): Promise<Otp|null>` (non-consumed, non-expired, latest).
  - `ISubAdminPermRepository`: `findCapabilities(userId): Promise<string[]>`.
  - `IPlatformSettingRepository`: `getByKey(key): Promise<{value:any}|null>`.
  - `IFxRateRepository`: `getCurrent(): Promise<FxRate|null>` (latest effectiveAt).
  - `IIdempotencyRepository`: `findByKey(key): Promise<IdempotencyRecord|null>`, `save(rec): Promise<void>`.
  - `IAuditRepository`: standard create.

### 6.7 `mock/mock-store.ts` — `@Injectable()`, on module init reads each file
in `SEED_FROM`/`/mock-data` into `Map<string, Map<id, row>>` keyed by table
name. Public: `table(name): Map<string,any>`. If `MOCK_PERSIST=true`, expose
`flush(name)` writing the map back to the JSON file (debounced). Latency: every
mock repo method awaits `sleep(MOCK_LATENCY_MS)` before returning.

### 6.8 `mock/mock-base.repository.ts` — generic in-memory impl of
`IBaseRepository<T>` over a `mock-store` table: id generation via `utils/ids.ts`
using a per-repo `prefix`, timestamp `createdAt = new Date().toISOString()`,
soft-delete via `deletedAt`, `findMany` applies `where` equality filters +
pagination + simple `sort` (`field:asc|desc`) and returns `{rows,total}`
excluding `deletedAt != null` rows. Each `Mock<Entity>Repository` extends it,
passes its table name + prefix, and adds the interface-specific finders.

### 6.9 `sql/sql-stub.repository.ts` — a single generic stub implementing
`IBaseRepository<T>` whose every method throws
`new Error('NOT_IMPLEMENTED: Sql repository (P10)')`. In live mode the
DataSourceModule binds every REPO token to a `SqlStubRepository` instance.
**Full Sql repos are explicitly out of scope for Phase 1** (epic P10). This
keeps the DI wiring and the live-mode boot path real while deferring SQL.

### 6.10 `datasource/data-source.module.ts` — `@Global() @Module({...})`.
For each REPO token, a provider:
```ts
{ provide: REPO.USER,
  inject: [ConfigService, MockStore],
  useFactory: (cfg: ConfigService, store: MockStore) =>
    cfg.get('DATA_SOURCE_MODE') === 'mock'
      ? new MockUserRepository(store)
      : new SqlStubRepository('users') }
```
Repeat for all 10 tokens. `providers`: include `MockStore`, all provider
objects; `exports`: all REPO tokens + `MockStore`.

### 6.11 Integration interfaces + mock adapters
- `ISmsProvider.send(to: string, body: string): Promise<{ id: string }>`.
- `IEmailProvider.send(to: string, subject: string, html: string): Promise<{ id: string }>`.
- `IPushProvider.send(token: string, title: string, body: string, data?: object): Promise<{ id: string }>`.
- Mock adapters log via `utils/logger.ts` (`logger.info('[MOCK_SMS] →', to, body)`)
  and return `{ id: 'mock_' + nanoid() }`. `real/real-stub.adapter.ts`: throws
  `NOT_IMPLEMENTED (P11)`. `integration.module.ts`: `@Global()`, `useFactory`
  per token selecting mock vs real-stub by `DATA_SOURCE_MODE`.

### 6.12 `utils/ids.ts`: `newId(prefix: string): string` → `` `${prefix}_${nanoid(21)}` ``.
`utils/money.ts`: `formatDual(usd: number, fxRate: number, locale: Locale)` →
`{ usd: string; cdf: string }` via `Intl.NumberFormat` (currency USD; CDF as
decimal with `CDF` suffix; `fr-CD`/`en` locales; CDF = round(usd*fxRate)).
`utils/logger.ts`: thin wrapper around Nest `Logger`. `utils/errors.ts`:
`class AppError extends Error { constructor(public code: ErrorCode, public httpStatus: number, public fields?: Record<string,string>) }` + helpers
(`notFound(code)`, `forbidden()`, `conflict(code)`, `validation(fields)`).
`utils/pagination.ts`: `parsePaging(q): {page,limit,sort}` clamping limit 1..100, default 20.

### 6.13 `main.ts` — bootstrap:
```
const app = await NestFactory.create(AppModule);   // default Express adapter
app.use(helmet());                                  // (helmet optional P12; if added, list dep)
app.enableCors({ origin: [...web subdomains, 'http://localhost:5173','5174','5175'], credentials:true, allowedHeaders:['Content-Type','Authorization','Idempotency-Key','Accept-Language'], methods:['GET','POST','PUT','DELETE'] });
app.useGlobalPipes(new ZodValidationPipe());        // from U5
app.useGlobalInterceptors(new EnvelopeInterceptor(), app.get(IdempotencyInterceptor), app.get(AuditInterceptor));
app.useGlobalFilters(new AllExceptionsFilter());    // from U5
app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));  // from U5
await app.listen(env.PORT);
```
- **Note for U4/U5 boundary:** U4 authors `main.ts` referencing the U5 classes;
  since U5 depends on U4, the final wiring lands when U5 merges. U4 may stub
  the global pipe/filter/guard wiring with `// TODO(U5)` comments and a minimal
  bootstrap that boots `/health` only, OR (preferred) U5 edits `main.ts` to add
  the global registrations. **Decision: `main.ts` is owned by U4; U5 EDITS it**
  to register its globals (the only cross-unit shared file; U5 must rebase on
  U4). No other file is co-owned.
- `helmet` is NOT added in Phase 1 (deferred to P12 with full CSP); do not add
  the dependency. Remove the `app.use(helmet())` line — CORS only in P1.

### 6.14 `app.module.ts` imports: `AppConfigModule` (global config),
`ScheduleModule.forRoot()`, `ThrottlerModule` (U5 config), `DataSourceModule`,
`IntegrationModule`, and the domain modules `AuthModule`, `AccountModule`,
`SystemModule`, `CommonModule` (U5). U4 wires Config + DataSource + Integration
+ Schedule; the domain modules are added as U5–U8 land (U4 leaves explicit
`// imported by U6/U7/U8` placeholders, or each domain unit edits `app.module.ts`).
**Decision: `app.module.ts` is owned by U4; U5/U6/U7/U8 each EDIT it** to add
their module to `imports` (append-only, one line each — low conflict risk in
separate worktrees; the integrating developer resolves the trivial merge).

**U4 verification:** with `.env` copied from `.env.example`,
`npm run dev --workspace apps/api` boots; `MockStore` logs the loaded table
counts; no `/health` route yet (added U8) — boot success is the gate.
**U4 commits:** `feat(api): nestjs bootstrap, config module, dual-mode datasource + integration factories (mock bound, sql/real stubs)`.

---

## 7. U5 — Common cross-cutting (guards, interceptors, pipe, filter, middleware, decorators, throttler)

**Files owned by U5** (`apps/api/src/common/`), plus EDITS to
`apps/api/src/main.ts` and `app.module.ts` (per §6.13/§6.14 ownership note):
```
common/common.module.ts
common/decorators/{public,roles,capabilities,current-user,idempotent,audit}.decorator.ts
common/guards/{jwt-auth,roles,must-set-password}.guard.ts
common/interceptors/{envelope,idempotency,audit}.interceptor.ts
common/pipes/zod-validation.pipe.ts
common/filters/all-exceptions.filter.ts
common/middleware/request-context.middleware.ts
common/interfaces/request-context.ts
common/throttler.config.ts
```

### 7.1 Decorators
- `@Public()` → `SetMetadata('isPublic', true)`.
- `@Roles(...roles: Role[])` → `SetMetadata('roles', roles)`.
- `@Capabilities(...caps: Capability[])` → `SetMetadata('capabilities', caps)`.
- `@CurrentUser()` param decorator → `req.user` (the authenticated actor or null).
- `@Idempotent()` → `SetMetadata('idempotent', true)`.
- `@Audit(action: string, entity: string)` → `SetMetadata('audit', {action,entity})`.

### 7.2 `JwtAuthGuard` (`canActivate`):
1. If `@Public()` metadata present → allow (set `req.user = null`).
2. Read `Authorization: Bearer <token>`; if missing on a non-public route →
   throw `AppError('AUTH.REFRESH_INVALID', 401)`? **No** — use
   `RBAC.FORBIDDEN`? Decision: missing/invalid access token on a protected
   route → throw `AppError('AUTH.REFRESH_INVALID', 401)` is wrong semantics;
   use a dedicated unauthorized: throw `new AppError('RBAC.FORBIDDEN', 401)` is
   also wrong. **Final decision:** add error code is unnecessary — throw
   NestJS `UnauthorizedException` which the `AllExceptionsFilter` maps to
   `{code:'RBAC.FORBIDDEN', httpStatus:401}` is inconsistent. **Locked rule:**
   the filter maps `UnauthorizedException` → `code:'AUTH.REFRESH_INVALID'`,
   status 401; `ForbiddenException` → `code:'RBAC.FORBIDDEN'`, status 403. The
   guard throws `UnauthorizedException` when token missing/invalid/expired.
3. Verify with `@nestjs/jwt` using `JWT_ACCESS_SECRET`. Load the user via
   `IUserRepository.findById(sub)`. If not found → `UnauthorizedException`.
4. **Account-state gate:** `status === 'suspended'` → `ForbiddenException`
   mapped... no — these need specific codes. **Locked:** suspended →
   throw `AppError('AUTH.ACCOUNT_SUSPENDED', 403)`; banned →
   `AppError('AUTH.ACCOUNT_BANNED', 403)`; `pending_verification` is allowed
   to call `/me` and auth endpoints but blocked elsewhere — Phase 1: allow
   `pending_verification` through the guard (per-route policy is P2+).
5. Attach `req.user = PublicUser`; allow.

### 7.3 `RolesGuard` (runs after JwtAuthGuard):
1. Read `roles` + `capabilities` metadata (method then class via `Reflector.getAllAndOverride`).
2. If neither present → allow.
3. If `req.user` null → throw `UnauthorizedException`.
4. `super_admin` → allow (wildcard).
5. If `roles` present and `user.role` not in it → `AppError('RBAC.FORBIDDEN',403)`.
6. If `capabilities` present: gather user caps = `ROLE_CAPABILITIES[user.role]`
   ∪ (`sub_admin` → `ISubAdminPermRepository.findCapabilities(user.id)`); if any
   required cap missing → `AppError('RBAC.FORBIDDEN',403)`.

### 7.4 `MustSetPasswordGuard` — for `/auth/first-password`: allow only if
`req.user.mustSetPassword === true`, else `AppError('AUTH.MUST_SET_PASSWORD',409)`
(here meaning "already set"). (Applied locally on that route, not global.)

### 7.5 `EnvelopeInterceptor` — `map` the handler return:
- If the controller returns `{ __raw: true, ... }`? No. **Rule:** controllers
  return either a plain payload `T` → wrapped as `{ok:true,data:T}`, or a
  tuple `{ data, meta }` (detected by presence of a `meta` key alongside
  `data` on an object the controller marks) → `{ok:true,data,meta}`.
  **Locked convention:** list endpoints return `{ data: T[], meta: PaginationMeta }`;
  the interceptor checks `value && typeof value==='object' && 'data' in value && 'meta' in value` → pass through `{ok:true,data:value.data,meta:value.meta}`;
  otherwise `{ok:true,data:value}`. Do not double-wrap if `value.ok===false`.

### 7.6 `IdempotencyInterceptor` — only acts when route has `@Idempotent()`:
read `Idempotency-Key` header; if absent → proceed (no idempotency). If present:
`IIdempotencyRepository.findByKey(key)`; if found → short-circuit and return the
stored `responseSnapshot` with stored status. Else proceed, then `save({ keyValue:key, endpoint, responseSnapshot, statusCode })`. Phase 1 has no idempotent
write endpoints (those start P2 checkout/payments), so this interceptor is
wired but exercised only by a unit test using a dummy `@Idempotent()` route in
the test harness (U10). Keep it global but inert without the decorator.

### 7.7 `AuditInterceptor` — when `@Audit(action,entity)` present, after a
successful response call `AuditService.record({ actorId: req.user?.id ?? null,
action, entity, entityId: <from response data.id if present>, before:null,
after: <response data>, reason: req.body?.reason ?? null })`. Phase 1: applied
on no auth routes by default; provide it and unit-test with a dummy route.
(`AuditService` lives in U8/shared; the interceptor injects it.)

### 7.8 `ZodValidationPipe` — global pipe. It cannot know which zod schema to
use per route generically, so use the **handler-param metadata pattern**: a
custom `@ZBody(schema)`, `@ZQuery(schema)`, `@ZParam(schema)` param decorator
set (add these to `decorators/`) that attaches the schema; the pipe reads the
schema from metadata and `schema.safeParse`s the value. On failure throw
`AppError('VALIDATION.FAILED', 422, fieldErrors)` where `fieldErrors` maps
`path → message`. **Locked:** controllers use `@ZBody(zLoginReq) body: LoginReq`
etc.; the global pipe validates only params that carry a schema.

### 7.9 `AllExceptionsFilter` (`@Catch()`): maps to the error envelope.
- `AppError` → `{ok:false,error:{code,fields,requestId}}` with `httpStatus`.
- `UnauthorizedException` → code `AUTH.REFRESH_INVALID`, 401.
- `ForbiddenException` → code `RBAC.FORBIDDEN`, 403.
- `ThrottlerException` (from throttler) → code `RATE_LIMITED`, 429.
- `NotFoundException` (unmatched route) → code `NOT_FOUND`, 404.
- Any other / unknown → log full stack, return code `INTERNAL`, 500 (never leak
  the message). `requestId` from `req.context.requestId` (middleware).

### 7.10 `RequestContextMiddleware` — sets `req.context = { requestId: 'req_'+nanoid(), locale }`
where `locale` = parse `Accept-Language` (first of `fr|en`, default `fr`).
Registered in `CommonModule.configure(consumer)` for all routes.

### 7.11 `throttler.config.ts` — `ThrottlerModule.forRoot([{name:'default',ttl:60000,limit:120},{name:'auth',ttl:60000,limit:10},{name:'otp',ttl:60000,limit:5}])`. Global `ThrottlerGuard` registered via APP_GUARD provider in `CommonModule`. Auth routes use `@Throttle({auth:{limit:10,ttl:60000}})`; OTP routes `@Throttle({otp:{...}})` (set in U6).

### 7.12 `CommonModule` — `@Global()`; provides + exports the interceptors,
guards, pipe, filter, `AuditInterceptor`'s dependency; registers
`APP_GUARD: ThrottlerGuard`, the middleware in `configure()`.

**U5 verification:** API still boots; a temporary `@Public()` ping route returns
a wrapped envelope; an unhandled throw returns `{ok:false,error:{code:'INTERNAL'}}`.
**U5 commits:** `feat(api): cross-cutting guards, interceptors, zod pipe, exception filter, request-context, throttler`.

---

## 8. U6 — Auth domain

**Files** (`apps/api/src/domains/auth/`): `auth.module.ts`,
`auth.controller.ts`, `auth.service.ts`, `jwt.strategy.ts` (token sign/verify
helper or use `JwtService` directly — use `JwtService`, no passport).
Plus EDIT `app.module.ts` (add `AuthModule`).

### 8.1 `AuthService` — public methods (signatures + behaviour):
- `register(dto: RegisterReq): Promise<RegisterRes>`
  - reject if email/phone already exists → `AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN` (409).
  - hash password (argon2id), create `users` row (`status:'pending_verification'`,
    `mustSetPassword:false`, `language` from dto). For seller role also create a
    `seller_profiles` row `approvalStatus:'pending', published:false` with
    business fields = name (full seller onboarding form is P6; Phase-1 register
    just creates the stub profile).
  - create OTP (purpose `verify_phone` if phone else `verify_email`), 6-digit,
    hash-store, TTL `OTP_TTL_SECONDS`; "send" via Mock SMS/Email adapter.
  - return `{userId,status,otpRequired:true, devOtp: <plain otp if APP_PROFILE!=='production'>}`.
- `login(dto: LoginReq): Promise<AuthTokens>`
  - `findByIdentifier`; verify argon2; wrong → `AUTH.INVALID_CREDENTIALS` (401).
  - account-state: suspended → `AUTH.ACCOUNT_SUSPENDED`(403); banned →
    `AUTH.ACCOUNT_BANNED`(403); `pending_verification` → `AUTH.ACCOUNT_PENDING_VERIFICATION`(403).
  - mint access JWT (`sub:userId, role`) + rotating refresh (store argon2 hash
    in `refresh_tokens`, TTL `JWT_REFRESH_TTL`). Return `{accessToken,refreshToken,expiresIn:JWT_ACCESS_TTL}`.
- `verifyOtp(dto: OtpVerifyReq): Promise<AuthTokens | {verified:true}>`
  - load active OTP; expired → `AUTH.OTP_EXPIRED`(410); attempts ≥ max →
    `AUTH.OTP_MAX_ATTEMPTS`(429); mismatch → increment attempts, `AUTH.OTP_INVALID`(400).
  - on success: consume OTP; set `phoneVerified`/`emailVerified` true; if user
    was `pending_verification` → set `active`; mint tokens; return `AuthTokens`.
- `resendOtp(dto: OtpResendReq): Promise<{sent:true, devOtp?:string}>` — throttle
  via `@Throttle(otp)`; invalidate prior active OTP; create + send new.
- `refresh(dto: RefreshReq): Promise<AuthTokens>` — hash incoming, find by hash,
  check not revoked/expired; invalid → `AUTH.REFRESH_INVALID`(401); rotate
  (revoke old, issue new pair).
- `logout(userId, refreshToken): Promise<void>` — revoke the presented refresh
  token (and on password change, all).
- `forgotPassword(dto: ForgotReq): Promise<{sent:true, devOtp?:string}>` — if
  user exists, create `password_reset` OTP + send; **always** return `{sent:true}`
  (no user enumeration); include `devOtp` only non-prod AND only if user exists.
- `resetPassword(dto: ResetReq): Promise<void>` — validate reset OTP; set new
  hash (argon2); revoke all refresh tokens; consume OTP. Invalid →
  `AUTH.RESET_TOKEN_INVALID`(400); weak handled by zod.
- `firstPassword(userId, dto: FirstPasswordReq): Promise<void>` — only when
  `mustSetPassword`; set hash; `mustSetPassword=false`; revoke all refresh.

### 8.2 `AuthController` routes (paths from `PATHS.auth`), all `@Public()`
except logout (`@UseGuards` jwt) and first-password (`@UseGuards` jwt +
`MustSetPasswordGuard`). Apply `@Throttle({auth:...})` on login/register,
`@Throttle({otp:...})` on otp verify/resend/forgot. Each uses `@ZBody(zXxx)`.
Return values are the service results (interceptor wraps).

### 8.3 `AuthModule` — imports `JwtModule.register({})` (sign opts per call),
provides `AuthService`, injects `REPO.USER/REFRESH_TOKEN/OTP/SELLER_PROFILE`
and `INTEGRATION.SMS/EMAIL`. Add to `app.module.ts` imports.

**U6 verification:** manual curl sequence register→verify→login→refresh→logout
all return correct envelopes; suspended-user login returns `AUTH.ACCOUNT_SUSPENDED`.
**U6 commits:** `feat(api): auth domain — register/login/otp/refresh/logout/password-reset/first-password`.

---

## 9. U7 — Account domain

**Files** (`apps/api/src/domains/account/`): `account.module.ts`,
`account.controller.ts`, `account.service.ts`. EDIT `app.module.ts`.

### 9.1 `AccountService`:
- `getMe(userId): Promise<PublicUser>` — map user row → `PublicUser` (strip hash).
- `updateMe(userId, dto: UpdateMeReq): Promise<PublicUser>` — uniqueness check
  on email/phone change → `AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN`(409).
- `setLanguage(userId, dto): Promise<{language:Locale}>`.
- `listAddresses(userId): Promise<Address[]>`.
- `createAddress(userId, dto): Promise<Address>` — max 10 per user →
  `ACCOUNT.MAX_ADDRESSES`(409); if `isDefault` clear others' default; `zoneId`
  resolved null in Phase 1 (zone resolution is P2/P3).
- `updateAddress(userId, addrId, dto): Promise<Address>` — ownership check; not
  found / not owned → `ACCOUNT.ADDRESS_NOT_FOUND`(404).
- `deleteAddress(userId, addrId): Promise<void>` — soft-delete; ownership check.

### 9.2 `AccountController` — all `@UseGuards(JwtAuthGuard)` (implicit global) +
`@Roles('buyer','seller','rider','warehouse','sub_admin','super_admin')` (any
authenticated non-guest). `GET/PUT /me`, `PUT /me/language`,
`GET/POST /me/addresses`, `PUT/DELETE /me/addresses/:id`. `@CurrentUser()` for
the actor. `@ZBody`/`@ZParam` validation.

**U7 verification:** authenticated `GET /me` returns `usr_buyer1` profile (no
hash); address CRUD round-trips; cross-user address access → `ACCOUNT.ADDRESS_NOT_FOUND`.
**U7 commits:** `feat(api): account domain — me, language, addresses crud`.

---

## 10. U8 — System domain + AuditService + FxService(read)

**Files** (`apps/api/src/domains/system/`): `system.module.ts`,
`system.controller.ts`; `apps/api/src/shared-services/audit.service.ts`,
`fx.service.ts`, `i18n.service.ts`. EDIT `app.module.ts`.

### 10.1 `SystemController` (all `@Public()`):
- `GET /health` → `HealthRes` `{status:'ok', uptimeSec: process.uptime()|0,
  mode: cfg.DATA_SOURCE_MODE, timestamp: ISO}`.
- `GET /config` → `ConfigRes` `{mode, profile: cfg.APP_PROFILE, version:
  cfg.APP_VERSION, supportedLocales: ['fr','en'], currencyDisplay: ['USD','CDF'],
  fxRate: (await FxService.current()).rate}`.
- `GET /i18n/:locale/:namespace` → reads `/locales/<locale>/<namespace>.json`;
  validate `locale ∈ ['fr','en']` and `namespace ∈ I18N_NAMESPACES` else
  `NOT_FOUND`(404). Returns the parsed JSON as `data`.

### 10.2 `FxService.current(): Promise<FxRate>` — `IFxRateRepository.getCurrent()`;
if none, fallback to a constant `{rate:0}` and log a warning (seed always has one).
`AuditService.record(entry): Promise<void>` — `IAuditRepository.create(...)`.
`I18nService.load(locale, namespace): Promise<object>` — file read with cache.

### 10.3 `SystemModule` provides `FxService`, `AuditService`, `I18nService`
(AuditService must be exported/global so the U5 `AuditInterceptor` can inject
it — put `AuditService` in `CommonModule`? It depends on `REPO.AUDIT` which is
global via DataSourceModule, fine. **Locked:** `AuditService`, `FxService`,
`I18nService` are provided by a `@Global() SharedServicesModule` imported in
`app.module.ts` so both U5 interceptor and U8 controller can inject them. U8
owns `SharedServicesModule`.)

**U8 verification:** `GET /health`→200 envelope; `GET /config`→ includes
`fxRate:2750`; `GET /i18n/fr/auth` returns the auth catalogue; bad namespace→404.
**U8 commits:** `feat(api): system domain (/health /config /i18n) + audit/fx/i18n shared services`.

---

## 11. U9 — Design tokens scaffold (web + mobile)

**Files:**
```
packages/ui-web/package.json
packages/ui-web/src/tokens.css
packages/ui-web/tailwind-preset.cjs
packages/ui-web/src/index.ts            (re-export preset path + token doc)
mobile/customer_app/lib/core/theme/tokens.dart
mobile/customer_app/pubspec.yaml        (skeleton, fonts declared)
mobile/rider_app/lib/core/theme/tokens.dart
mobile/rider_app/pubspec.yaml           (skeleton, fonts declared)
mobile/customer_app/assets/fonts/.gitkeep
mobile/rider_app/assets/fonts/.gitkeep
```
> Scaffold only — no app/UI code consumes these in Phase 1. They exist so P5–P9
> import the **final** tokens with zero rework.

### 11.1 `packages/ui-web/src/tokens.css` — `:root { --* }` for EVERY token in
arch §9.3 (colours), §9.4 (space/radius/shadow/motion), and font-family vars:
`--font-display: "Bricolage Grotesque", "Hanken Grotesk", ui-sans-serif, system-ui, sans-serif;`
`--font-body: "Hanken Grotesk", ui-sans-serif, system-ui, sans-serif;`
plus the `--text-*` scale (size + a matching `--leading-*`). Copy hex values
**verbatim** from arch §9.3 (e.g. `--color-primary:#0B5C45;`). Do not invent
or alter any value.

### 11.2 `tailwind-preset.cjs` — Tailwind v3 preset mapping theme keys to the
CSS vars: `colors:{ primary:'var(--color-primary)', 'primary-hover':..., accent:..., 'accent-soft':..., ink:..., 'ink-2':..., muted:..., line:..., surface:..., bg:..., 'bg-inverse':..., 'on-primary':..., 'on-accent':..., success:..., 'success-soft':..., warning:..., 'warning-soft':..., danger:..., 'danger-soft':..., info:..., 'info-soft':..., neutral:..., 'neutral-soft':... }`,
`spacing` (1..16 per §9.4), `borderRadius` (sm/md/lg/xl/pill), `boxShadow`
(xs/sm/md/lg), `fontFamily:{ display:['var(--font-display)'], body:['var(--font-body)'] }`,
`fontSize` (xs..4xl with line-heights). Exported via `module.exports = { theme:{ extend:{...} } }`.

### 11.3 `tokens.dart` (both apps, identical) — `class SombaTokens` with
`static const Color colorPrimary = Color(0xFF0B5C45);` … one const per arch
§9.3 colour (ARGB hex, `0xFF` prefix), plus `static const double space4 = 16;`
etc. for §9.4, radii, and a `static const String fontDisplay = 'BricolageGrotesque';`
`fontBody = 'HankenGrotesk';`. Provide a `static ThemeData light()` builder
using these (colorScheme seeded from `colorPrimary`, `useMaterial3:true`,
`textTheme` family `HankenGrotesk`). No raw colours elsewhere later.

### 11.4 `pubspec.yaml` (both) — minimal Flutter app skeleton (name, sdk env
`>=3.4.0`, `flutter:` with `uses-material-design:true`, `assets: - assets/fonts/`,
and `fonts:` declaring `BricolageGrotesque` + `HankenGrotesk` pointing at
`assets/fonts/<file>.ttf`). The actual `.ttf` files are added in P5/P7 (the
`.gitkeep` holds the folder). Add a code comment listing the exact font
filenames expected: `BricolageGrotesque-SemiBold.ttf` (600),
`BricolageGrotesque-Bold.ttf` (700), `BricolageGrotesque-ExtraBold.ttf` (800),
`HankenGrotesk-Regular.ttf` (400), `-Medium.ttf` (500), `-SemiBold.ttf` (600),
`-Bold.ttf` (700).

**U9 verification:** `tokens.css` parses; `tailwind-preset.cjs` is `require`-able;
`tokens.dart` compiles under `dart analyze` if Flutter is available (else
visual check). No consumer yet.
**U9 commits:** `feat(design): finalize malachite & copper tokens for web (css + tailwind preset) and flutter scaffolds`.

---

## 12. U10 — Test harness (parity + i18n + units)

**Files** (`apps/api/`): `jest.config.cjs`, `jest.parity.config.cjs`,
`test/setup.ts`, `test/helpers/app-factory.ts`,
`test/contract/system.contract.spec.ts`, `test/contract/auth.contract.spec.ts`,
`test/contract/account.contract.spec.ts`,
`test/unit/auth.service.spec.ts`, `test/unit/roles.guard.spec.ts`,
`test/unit/envelope.interceptor.spec.ts`,
`test/unit/idempotency.interceptor.spec.ts`.
Root: ensure `scripts/i18n-check.mjs` (from U3) is invoked by `npm run i18n:check`.

### 12.1 `app-factory.ts` — `createTestApp(mode: 'mock'|'live')`: sets
`process.env.DATA_SOURCE_MODE=mode`, builds the Nest app via
`Test.createTestingModule({imports:[AppModule]}).compile()` →
`createNestApplication()` with the same global pipes/filters/guards/interceptors
as `main.ts` (factor a `configureApp(app)` helper in `main.ts` that both call —
**add `configureApp` to `main.ts` in U10 as an edit**, exported and reused).

### 12.2 Contract/parity specs — each test boots the app and asserts the
response **shape** with the contracts zod schema (`zXxx.parse(res.body.data)`)
and status code. The SAME spec file is run by both `jest.config.cjs` (mock) and
`jest.parity.config.cjs` (which sets `DATA_SOURCE_MODE=live`). **Live-mode
expectation in Phase 1:** Sql repos are stubs (throw NOT_IMPLEMENTED), so the
parity config marks the data-dependent suites with `describe.skip` guarded by
`process.env.DATA_SOURCE_MODE==='live'` and a `// TODO(P10): unskip when Sql
repos land`. `/health` and `/config` (no DB writes; `/config` reads fx via repo
→ in live it would throw, so also gate those). **Net Phase-1 parity gate:
mock-mode green; live-mode harness executes and is intentionally skipped with
documented TODOs.** This satisfies acceptance #9.

### 12.3 Required test assertions (by name):
- `system.contract`: `GET /health` → 200, body matches `zHealthRes`;
  `GET /config` → 200, `mode==='mock'`, `fxRate===2750`; `GET /i18n/fr/errors`
  → 200 object; `GET /i18n/xx/errors` → 404 `NOT_FOUND`.
- `auth.contract`: register buyer → 201/200 envelope `otpRequired:true`,
  `devOtp` present (non-prod); verify with devOtp → tokens; login seeded
  `usr_buyer1` → tokens; login wrong password → 401 `AUTH.INVALID_CREDENTIALS`;
  login `usr_buyer2` (pending) → 403 `AUTH.ACCOUNT_PENDING_VERIFICATION`;
  refresh rotates; logout revokes (subsequent refresh → 401 `AUTH.REFRESH_INVALID`).
- `account.contract`: `GET /me` unauth → 401 `AUTH.REFRESH_INVALID`; with token
  → `PublicUser` (no `passwordHash` key — assert `!('passwordHash' in data)`);
  create address → 201; cross-user fetch → 404 `ACCOUNT.ADDRESS_NOT_FOUND`.
- `auth.service.spec` (unit): argon2 verify path; OTP expiry → `AUTH.OTP_EXPIRED`;
  OTP max attempts → `AUTH.OTP_MAX_ATTEMPTS`; email-taken → `AUTH.EMAIL_TAKEN`.
- `roles.guard.spec`: super_admin wildcard allows; buyer lacking `approve_seller`
  → forbidden; sub_admin with granted cap allowed.
- `envelope.interceptor.spec`: plain payload wrapped `{ok:true,data}`; list
  `{data,meta}` → `{ok:true,data,meta}`.
- `idempotency.interceptor.spec`: dummy `@Idempotent()` route — second call with
  same key returns stored snapshot without re-executing.

### 12.4 `jest.config.cjs`: `ts-jest`, `testMatch ['**/test/**/*.spec.ts']`
EXCLUDING parity (or include all; parity config overrides env). Coverage off in
P1. `setup.ts`: `import 'reflect-metadata'`, set mock env defaults, set
`APP_PROFILE='development'` (so `devOtp` is returned in tests).

**U10 verification:** `npm test --workspace apps/api` green (mock);
`npm run test:parity --workspace apps/api` executes (mock green, live skipped
with TODO); `npm run i18n:check` exits 0.
**U10 commits:** `test(api): parity harness (mock+live matrix), i18n completeness, auth/account/system unit + contract tests`.

---

## 13. Cross-cutting rules for ALL units (must follow)

- **No raw hex / no arbitrary spacing** in any UI-adjacent file — only tokens
  (only U9 defines values; everyone else references). Phase 1 has no UI, but the
  rule stands for tokens.dart/css authors.
- **No hardcoded user-facing strings** anywhere in the API except machine
  codes; all human text lives in `/locales` (U3) or `i18n/templates` (deferred).
- **Every async call wrapped**: repository/integration calls in services must
  let `AppError`s propagate to the filter; no empty catch; unknown errors
  bubble to `AllExceptionsFilter` → `INTERNAL`.
- **Typed everything**: no `any` in public signatures; DTOs from `contracts`.
- **Validate every input** via `@ZBody/@ZQuery/@ZParam` + zod schema from
  `contracts`. No unvalidated `req.body`.
- **Secrets only from env** (ConfigService); never literal secrets.
- **Commit per unit** with the conventional message listed in that unit.
- **Worktree discipline**: each unit on `somba/p1/<unit_id>`; only U5/U6/U7/U8
  touch the shared `app.module.ts`/`main.ts` (append-only edits) — the
  integrating developer resolves the trivial line-add merges; no other file is
  co-owned.

---

## 14. Verification checklist (for the architect's build-verify, then QA)

By flow:
1. **Boot (mock):** `npm i` → `cp apps/api/.env.example apps/api/.env` →
   `npm run dev:api` boots; MockStore logs table counts (users=7).
2. **System:** `/health` 200; `/config` mode=mock, fxRate=2750; `/i18n/fr/auth`
   returns catalogue; bad locale/ns → 404.
3. **Auth:** register → devOtp → verify → tokens; login seeds; wrong pw → 401;
   pending user → 403; refresh rotation; logout revokes; forgot/reset; rider
   first-password gate (`usr_rider1` has `mustSetPassword:true`).
4. **RBAC:** a `@Capabilities('approve_seller')` test route: buyer→403,
   sub_admin(granted)→200, super_admin→200.
5. **Envelope/errors:** success wrapped; forced throw → `INTERNAL` 500 with
   `requestId`; validation failure → 422 `VALIDATION.FAILED` with `fields`.
6. **Idempotency:** dummy idempotent route replays.
7. **Throttler:** >10 auth calls/min → 429 `RATE_LIMITED`.
8. **i18n gate:** `npm run i18n:check` exits 0; FR & EN key sets identical;
   every `ErrorCode` + `ORDER_STATUS` + `ROLE` present.
9. **Parity harness:** `npm run test:parity` runs both modes (mock green, live
   skipped w/ documented P10 TODO).
10. **Contracts:** no type defined twice; `tsc -b` clean across contracts+api.
11. **DI mode-switch:** flipping `DATA_SOURCE_MODE=live` boots and resolves Sql
    stubs (a hit to a data endpoint returns `INTERNAL` from NOT_IMPLEMENTED —
    expected in P1; proves the factory wiring is real).

---

## 15. Out of scope for Phase 1 (do NOT build — later phases)
- Any catalogue/cart/checkout/order/payment logic (P2).
- Any fulfilment/rider/warehouse/returns/COD logic (P3).
- Any finance/commission/payout/analytics logic (P4).
- Real Sql repositories (P10) and real integration adapters (P11) — Phase 1
  ships **stubs** that throw NOT_IMPLEMENTED behind the factory.
- Any frontend app screens (P5–P9) — only design tokens are scaffolded (U9).
- `helmet`/full CSP, E2E, deploy (P12).

---

## Task assignment — batch 2

**Status:** READY_FOR_BUILD · **Dispatch protocol:** iterative (CLAUDE.md §2).
**Phase platform:** backend-only → `max_parallel: 1`. ONE developer, sequential.

### What you build in THIS batch
**Unit:** **U5 only** (`tier: senior`). **NOT bundled.**
- The prior bundle [U5, U8] attempt was lost (zero commits, worktree pruned).
  We are **un-bundling**. U5 is the largest, most rule-dense unit in the phase
  and is the dependency gate for U6/U7. Build it alone, get it right, return.
- U8 is a **separate later batch** (it depends only on U4, not U5).

**Branch (worktree):** `somba/p1/u5`
**Deliverables — execute EXACTLY:** plan **§7 (U5 — Common cross-cutting)**,
sub-sections §7.1 through §7.12, plus the shared-file edits described in
§6.13 and §6.14. Also obey the cross-cutting rules in **§13**.

Files you own (create): everything listed under §7's "Files owned by U5"
(`apps/api/src/common/**`). The `common/` subdirectories already exist on
branch (empty) — populate them.

Shared files you EDIT (do not rewrite; append-only, per §6.13/§6.14):
- `apps/api/src/main.ts` — replace the `// TODO(U5)` comment block with the
  real global registrations exactly as §6.13 specifies
  (`useGlobalPipes(ZodValidationPipe)`, `useGlobalInterceptors(Envelope,
  Idempotency, Audit)`, `useGlobalFilters(AllExceptionsFilter)`,
  `useGlobalGuards(JwtAuthGuard, RolesGuard)`). Keep the existing CORS block
  as-is. Do NOT add `helmet` (§6.13 final note: CORS only in P1).
- `apps/api/src/app.module.ts` — add `CommonModule` to `imports` and wire the
  `ThrottlerModule` via `throttler.config.ts` (§7.11). One-line append style;
  leave the `// imported by U6/U7/U8` placeholders intact.

### The one cross-unit dependency you MUST handle (read this — do not improvise)
§7.7 `AuditInterceptor` injects `AuditService`, and §7.1/§7.12 `CommonModule`
is `@Global()`. But `AuditService` is owned by **U8** (`SharedServicesModule`,
§10.2/§10.3) which has **not been built yet**. To avoid a STUCK and to keep U5
self-contained and bootable:

- **In U5, define a minimal injection token + interface for audit, not a
  concrete AuditService.** Add `apps/api/src/common/interfaces/audit-recorder.ts`
  exporting:
  ```ts
  export const AUDIT_RECORDER = Symbol('AUDIT_RECORDER');
  export interface IAuditRecorder {
    record(entry: {
      actorId: string | null; action: string; entity: string;
      entityId: string | null; before: unknown; after: unknown;
      reason: string | null;
    }): Promise<void>;
  }
  ```
- `AuditInterceptor` injects `@Inject(AUDIT_RECORDER) private readonly audit: IAuditRecorder`.
- In `CommonModule`, provide a **no-op fallback** bound to `AUDIT_RECORDER`:
  `{ provide: AUDIT_RECORDER, useValue: { record: async () => {} } }`, and
  `export` the `AUDIT_RECORDER` token. **Add a code comment on that provider:**
  `// TEMP no-op; U8 SharedServicesModule overrides AUDIT_RECORDER with the real AuditService.`
  This makes U5 boot and pass its own verification with no dependency on U8;
  U8 will rebind the same token to the real `AuditService` when it lands
  (U8's `@Global() SharedServicesModule` is imported after `CommonModule` in
  `app.module.ts`, so its provider wins). This is the locked design — do not
  invent a different approach.

Everything else in §7 (guards, pipe, filter, envelope/idempotency
interceptors, request-context middleware, decorators, throttler) is fully
specified in the plan with locked rules and exact error-code mappings. Follow
them verbatim. The §7.2 JWT-guard error-mapping discussion resolves to the
**"Locked rule"** at the end of §7.2 / §7.9: `UnauthorizedException` →
`AUTH.REFRESH_INVALID` (401); `ForbiddenException` → `RBAC.FORBIDDEN` (403);
account-state via `AppError` (`AUTH.ACCOUNT_SUSPENDED`/`_BANNED`, 403);
`pending_verification` passes the guard.

### Build note (per-unit convention — NEW)
Write your build note to: **`docs/agents/builds/somba-phase1-foundations-U5.md`**
(NOT the combined U1–U4 file). Include: files created/edited, the
AUDIT_RECORDER decision as-implemented, U5 verification results (§7
verification: API boots; a temporary `@Public()` ping returns a wrapped
envelope; an unhandled throw returns `{ok:false,error:{code:'INTERNAL'}}`),
and the conventional commit you made
(`feat(api): cross-cutting guards, interceptors, zod pipe, exception filter, request-context, throttler`).

### Verification before you return (must pass)
1. `cp apps/api/.env.example apps/api/.env` then `npm run dev --workspace apps/api`
   boots with **no errors** (MockStore still logs table counts; globals now
   registered).
2. Add a **temporary** `@Public()` ping controller (e.g. `GET /__ping` returning
   `{pong:true}`) to prove the EnvelopeInterceptor wraps it as
   `{ok:true,data:{pong:true}}`; and a temporary route that throws to prove
   `AllExceptionsFilter` returns `{ok:false,error:{code:'INTERNAL',requestId}}`.
   **Remove both temporary routes before committing** (they are smoke-test
   scaffolding, not deliverables) — note in the build note that you verified
   then removed them.
3. `npx tsc -b packages/contracts apps/api` is clean.

### Return contract (iterative dispatch)
- **Done** → set this unit's build note `status: READY_FOR_REVIEW` and return
  to the architect (via PM). Do NOT start U6/U7/U8 — the architect issues the
  next batch after verifying U5.
- **Stuck / plan ambiguity / blocked** → write a `## Stuck` (or
  `## Need guidance`) section in `docs/agents/builds/somba-phase1-foundations-U5.md`,
  set `status: STUCK`, and return immediately. Do not improvise any decision
  the plan didn't make.

---

## Plan amendment A3 — `@types/express` added to `apps/api` (from U5 review)

**Date:** 2026-06-07 · **Origin:** U5 build review (batch 2).

The §6.1 `apps/api/package.json` spec omitted `@types/express`, but U5's
guards, exception filter, and request-context middleware import
`import type { Request, Response } from 'express'`. `@nestjs/platform-express`
does not re-export those types under a narrowed `tsconfig` `types` array, so
the import does not resolve without the standalone `@types/express` typings.

**Ruling: ACCEPTED as a permanent plan amendment** (not a deviation to fix).
The U5 developer's change is the correct fix and is the locked spec from here:
- `apps/api/package.json` `devDependencies` includes `"@types/express": "4.17.21"`.
- `apps/api/tsconfig.json` `compilerOptions.types` = `["node","jest","express"]`.

Any later unit that adds `apps/api` source importing express types relies on
this; do not remove it. §6.1 and §6.2 are amended to match.

---

## Build verification — batch 2 (U5)

**Verdict: PASS.** U5 implements §7.1–§7.12 exactly. Spot-checked
`jwt-auth.guard.ts` (account-state gate + `UnauthorizedException` mapping per
§7.2 locked rule, `PublicUser` projection strips `passwordHash`),
`roles.guard.ts` (super_admin wildcard, role check, `sub_admin` per-row
capability union via `findCapabilities` — §7.3), `all-exceptions.filter.ts`
(every §7.9 mapping present; `requestId` from `req.context`; unknown → INTERNAL
with stack logged, message never leaked), `envelope.interceptor.ts` (list
`{data,meta}` detection + `ok===false` pass-through, §7.5), and
`common.module.ts` (`@Global`, `APP_GUARD: ThrottlerGuard`, AUDIT_RECORDER
no-op fallback with the exact TEMP comment + token exported, middleware in
`configure()`). Shared edits to `main.ts` (global pipe/interceptors/filter/
guards) and `app.module.ts` (CommonModule + ThrottlerModuleConfig, placeholders
intact) are append-only and correct. Dev-reported verification (tsc -b clean,
nest build clean, boot OK, 404 envelope with requestId, ping/throw smoke tests
done-and-removed) is consistent with the diff. One deviation (`@types/express`)
ruled ACCEPTED — see amendment A3. **Merge `somba/p1/u5` into
`somba-phase1-foundations`.**

---

## Task assignment — batch 3

**Status:** READY_FOR_BUILD · **Dispatch protocol:** iterative (CLAUDE.md §2).
**Phase platform:** backend-only → `max_parallel: 1`. ONE developer, sequential.
**Precondition:** `somba/p1/u5` is merged into `somba-phase1-foundations` first
(it must be — U8 imports nothing from U5 directly, but the no-op AUDIT_RECORDER
override depends on U5's token being on the base branch).

### What you build in THIS batch
**Unit:** **U8 only** (`tier: senior`). **NOT bundled.**
- **Why U8 next, not U6/U7:** U8 depends only on U4 (§2 table) — fully
  satisfied — and is independent of U6/U7. It is the smallest remaining unit,
  it delivers acceptance criteria 2 (`/config`), 8 (`/i18n`) and `/health`,
  and it closes the U5 AUDIT_RECORDER loop by binding the **real**
  `AuditService` over the no-op fallback. Landing it now de-risks the rest of
  the phase. U6 (auth) and U7 (account) follow in batches 4 and 5.

**Branch (worktree):** `somba/p1/u8` (cut from `somba-phase1-foundations`
**after** the U5 merge).

**Deliverables — execute EXACTLY:** plan **§10 (U8 — System domain + AuditService
+ FxService + I18nService)**, sub-sections §10.1–§10.3, plus the cross-cutting
rules in §13. Files you create:
```
apps/api/src/domains/system/system.module.ts
apps/api/src/domains/system/system.controller.ts
apps/api/src/shared-services/shared-services.module.ts   # the @Global() module of §10.3
apps/api/src/shared-services/audit.service.ts
apps/api/src/shared-services/fx.service.ts
apps/api/src/shared-services/i18n.service.ts
```
Shared file you EDIT (append-only): `apps/api/src/app.module.ts` — add
`SystemModule` and `SharedServicesModule` to `imports`. **Ordering rule
(locked, do not deviate):** `SharedServicesModule` MUST be imported **after**
`CommonModule` in the `imports` array so its `AUDIT_RECORDER` binding overrides
U5's no-op fallback. Leave the `// imported by U6/U7` placeholders intact.

### The AUDIT_RECORDER override you MUST implement (read — do not improvise)
U5 bound `{ provide: AUDIT_RECORDER, useValue: <no-op> }` in `CommonModule`.
U8's `@Global() SharedServicesModule` must **re-provide the same token** with
the real service:
```ts
// in SharedServicesModule providers:
AuditService,
{ provide: AUDIT_RECORDER, useExisting: AuditService },
```
and **export** both `AuditService` and `AUDIT_RECORDER`. `AuditService` must
satisfy the `IAuditRecorder` interface from
`apps/api/src/common/interfaces/audit-recorder.ts` (i.e. implement
`record(entry): Promise<void>` with the exact entry shape) so the
`useExisting` binding type-checks. Because `SharedServicesModule` is imported
after `CommonModule`, Nest's last-write-wins resolution makes the real
`AuditService` the active `AUDIT_RECORDER`. Do NOT touch `CommonModule` or the
U5 no-op fallback — the override happens purely by import order. This is the
locked design from batch-2 §7.7 and §10.3.

### Service behaviour (locked, from §10.2)
- `FxService.current(): Promise<FxRate>` → `IFxRateRepository.getCurrent()`; if
  null, log a warning and return `{ rate: 0 }` shaped as `FxRate` (seed always
  has `fx_current`, so the fallback is defensive only).
- `AuditService.record(entry)` → `IAuditRepository.create({...entry})` (maps
  the `IAuditRecorder` entry to an `audit_logs` row; generate the id with
  `ID_PREFIX.audit` via `utils/ids.ts`, set `createdAt` to ISO now).
- `I18nService.load(locale, namespace): Promise<object>` → read
  `<repo-root>/locales/<locale>/<namespace>.json`, parse, cache in an in-memory
  `Map` keyed `"<locale>/<namespace>"`. Resolve the locales dir from
  `process.cwd()` join `../../locales` is WRONG in dev — use the same path
  strategy U4's MockStore used to find `/mock-data` (read U4's `mock-store.ts`
  for the exact root-resolution helper and reuse it; do NOT invent a new path
  resolver). If the file does not exist, throw `AppError('NOT_FOUND', 404)`.

### Controller behaviour (locked, from §10.1)
- All three routes `@Public()`.
- `GET /health` → `HealthRes` `{status:'ok', uptimeSec: Math.floor(process.uptime()),
  mode: cfg.DATA_SOURCE_MODE, timestamp: new Date().toISOString()}`.
- `GET /config` → `ConfigRes` `{mode: cfg.DATA_SOURCE_MODE, profile:
  cfg.APP_PROFILE, version: cfg.APP_VERSION, supportedLocales: ['fr','en'],
  currencyDisplay: ['USD','CDF'], fxRate: (await fx.current()).rate}`.
- `GET /i18n/:locale/:namespace` → validate `locale ∈ LOCALE` and
  `namespace ∈ I18N_NAMESPACES` (both from `@somba/contracts`); on invalid
  either → throw `AppError('NOT_FOUND', 404)`. Else return
  `await i18n.load(locale, namespace)` (the EnvelopeInterceptor wraps it as
  `{ok:true,data:{...}}`).

### Verification before you return (must pass)
1. `npx tsc -b packages/contracts apps/api` is clean.
2. `npm run dev --workspace apps/api` boots with no errors.
3. `GET /health` → `200 {ok:true,data:{status:'ok',mode:'mock',...}}`.
4. `GET /config` → `200` and `data.fxRate === 2750` and
   `data.supportedLocales === ['fr','en']`.
5. `GET /i18n/fr/auth` → `200` returns the auth FR catalogue;
   `GET /i18n/fr/nope` → `404 {ok:false,error:{code:'NOT_FOUND',requestId}}`.
6. Confirm the real `AuditService` is the active `AUDIT_RECORDER`: temporarily
   add `@Audit('test','system')` to `GET /health`, hit it, confirm an
   `audit_logs` row was created (MockStore count goes 0→1), then **remove the
   temporary decorator before committing** (note it in the build note).

### Build note
Write to **`docs/agents/builds/somba-phase1-foundations-U8.md`** with the
standard sections (files created/edited, the AUDIT_RECORDER override
as-implemented, verification results 1–6, the temporary `@Audit` smoke test
done-and-removed, and the commit). Conventional commit:
`feat(api): system domain (/health /config /i18n) + audit/fx/i18n shared services`.

### Return contract (iterative dispatch)
- **Done** → set the U8 build note `status: READY_FOR_REVIEW`, return to the
  architect via PM. Do NOT start U6/U7/U10 — the architect issues batch 4 after
  verifying U8.
- **Stuck / plan ambiguity** → write a `## Stuck` section in the U8 build note,
  set `status: STUCK`, return immediately. Do not improvise any decision the
  plan didn't make (especially the locales path resolution — reuse U4's helper).

---

### Guidance resolution — AUDIT_RECORDER override (architect, fix_round bump 0→1)

**Context.** The developer's verification step 6 correctly found that the
"last-write-wins by import order" premise in this assignment (and in §7.7/§10.3)
is **wrong for NestJS DI**. `AuditInterceptor` is a provider declared in
`CommonModule`. Nest resolves a provider's own dependencies against its **host
module's** provider set first; a same-module local `AUDIT_RECORDER` (the no-op
`useValue`) is therefore always chosen over a `@Global()` re-provide of the same
token from `SharedServicesModule`. A `@Global()` provider can supply a token to
modules that **don't** define it locally — it can never **override** a token a
consumer's own host module already defines. The rest of U8 is verified correct;
this is the only fix.

**Canonical fix (locked).** Make `SharedServicesModule` the **single owner** of
the real `AUDIT_RECORDER` binding, and have `CommonModule` **consume** that
token from its own import graph instead of defining a competing local no-op.
Concretely: delete the no-op from `CommonModule` and `import`
`SharedServicesModule` **into `CommonModule`**, so the interceptor resolves
`AUDIT_RECORDER` through `CommonModule`'s imports (where the real `AuditService`
binding now lives). This is acyclic — `SharedServicesModule`'s `AuditService`
injects only `REPO.AUDIT` (global `DataSourceModule`), never anything from
`CommonModule` — so `CommonModule → SharedServicesModule` introduces no cycle.

**The earlier "Do NOT touch CommonModule" constraint is hereby AMENDED.** You
WILL edit `CommonModule` exactly as prescribed below, and nowhere else in it.

**Prescribed changes — execute EXACTLY, no other edits:**

1. **`apps/api/src/common/common.module.ts`** (edit):
   - **Add** to the top imports:
     `import { SharedServicesModule } from '../shared-services/shared-services.module';`
   - **Add** `SharedServicesModule` to the `@Module({ imports: [...] })` array
     (after `JwtModule.register({})`):
     ```ts
     imports: [
       JwtModule.register({}),
       SharedServicesModule, // provides the real AUDIT_RECORDER (AuditService) consumed by AuditInterceptor
     ],
     ```
   - **Delete** the entire TEMP no-op provider block from `providers`:
     ```ts
     // DELETE these lines:
     // TEMP no-op audit recorder; U8 SharedServicesModule overrides AUDIT_RECORDER with the real AuditService.
     {
       provide: AUDIT_RECORDER,
       useValue: { record: async () => {} },
     },
     ```
   - **Remove** `AUDIT_RECORDER` from the `exports` array (CommonModule no
     longer owns it; it is re-exported transitively by the global
     `SharedServicesModule`).
   - **Remove** the now-unused import line
     `import { AUDIT_RECORDER } from './interfaces/audit-recorder';`
     (tsc will flag it as unused — delete it to keep the build clean).

2. **`apps/api/src/shared-services/shared-services.module.ts`** (edit):
   - Keep `AuditService` and `{ provide: AUDIT_RECORDER, useExisting: AuditService }`
     in `providers`, and keep both in `exports` — **no change to provider/exports
     content.**
   - **Replace** the class-doc comment that references "last-write-wins" /
     "imported after CommonModule" with this exact comment (the ordering premise
     is gone):
     ```ts
     /**
      * @Global() module providing the real AuditService, FxService, I18nService.
      * It is the SINGLE owner of the AUDIT_RECORDER binding (useExisting:
      * AuditService). CommonModule imports this module so AuditInterceptor
      * resolves the real recorder. Acyclic: AuditService injects only REPO.AUDIT
      * (global DataSourceModule), nothing from CommonModule.
      */
     ```

3. **`apps/api/src/app.module.ts`** (edit):
   - The explicit ordering comment on `SharedServicesModule` ("MUST be after
     CommonModule so its AUDIT_RECORDER binding overrides…") is now false.
     **Replace** that comment with:
     ```ts
     // SharedServicesModule (@Global): single owner of AUDIT_RECORDER; also
     // imported by CommonModule so AuditInterceptor gets the real AuditService.
     ```
   - **Keep** `SharedServicesModule` in the `imports` array (it stays for its
     `@Global` exports of FxService/I18nService used by SystemModule). Order no
     longer matters; do not reorder.

4. **`apps/api/src/audit.service.ts` doc comment** (`shared-services/audit.service.ts`):
   - **Replace** the phrase "(overriding the CommonModule no-op fallback)" in the
     class doc with "(consumed by AuditInterceptor via CommonModule's import of
     SharedServicesModule)". No code change.

**Re-verification (must pass before re-returning):**
1. `npx tsc -b packages/contracts apps/api` clean (no unused-import error).
2. `npm run dev --workspace apps/api` boots with no errors; no circular-
   dependency warning from Nest.
3. Re-run smoke test step 6 EXACTLY as before: temporarily add
   `@Audit('test','system')` to `GET /health` with `MOCK_PERSIST=true`, hit the
   route, confirm the MockStore `audit_logs` count goes **0→1** (i.e. the real
   `AuditService.record()` fired). **Remove the temporary decorator before
   committing** and note it in the build note.
4. Re-confirm `/health`, `/config`, `/i18n/fr/auth` (200) and `/i18n/fr/nope`
   (404 envelope) still pass — the CommonModule edit must not regress them.

**Commit (amend-style, new commit on `somba/p1/u8`):**
`fix(api): make SharedServicesModule sole AUDIT_RECORDER owner; CommonModule consumes it`

**Build note:** update `docs/agents/builds/somba-phase1-foundations-U8.md` —
replace the `## Need guidance` section with a `## Guidance applied` section
recording the four edits and the now-passing step-6 result; set
`status: READY_FOR_REVIEW`.

**Dispatch:** SAME developer continues (mid-batch guidance answer, full context
retained — not a stuck-restart). Branch unchanged: `somba/p1/u8`.

---

## Build verification — batch 3 (U8)

**Date:** 2026-06-07 · **Verdict:** PASS.

Spot-checked `git show 7302d43` (guidance fix), `git show 97425ad` (U8 code),
and the on-branch build note + fixture.
- **Guidance resolution applied exactly (commit 7302d43):** all four prescribed
  edits present — CommonModule now `imports: [SharedServicesModule]` and the
  TEMP no-op `{provide: AUDIT_RECORDER, useValue:{record: async()=>{}}}` block
  is **deleted**; `AUDIT_RECORDER` removed from CommonModule `exports`;
  SharedServicesModule is sole owner (`useExisting: AuditService`); doc comments
  in `shared-services.module.ts` + `audit.service.ts` updated; stale "MUST be
  after CommonModule" ordering comment in `app.module.ts` replaced. No code
  added beyond the four edits.
- **Temp decorator gone:** `git show somba/p1/u8:.../system.controller.ts`
  contains **no** `@Audit`/`Audit` reference (clean).
- **Fixture reset:** `mock-data/audit_logs.json` == `[]` on branch.
- **Reported verification accepted:** tsc clean; boot clean with no
  circular-dep warning; audit smoke 0→1 fired through real `AuditService`;
  `/health` `/config` `/i18n` unregressed; 404 envelope correct.
- **Scope discipline:** only U8-owned files + the locked `app.module.ts` /
  `common.module.ts` edits the guidance authorized. No drift.

**Next move:** merge `somba/p1/u8` → `somba-phase1-foundations`; issue batch 4.

---

## Task assignment — batch 4

**Status:** READY_FOR_BUILD · **Date:** 2026-06-07

**Phase platform:** backend-only → `max_parallel: 1`. ONE developer, sequential.

**Unit:** **U6 only** (`tier: senior`). **NOT bundled.**
- U6 (Auth domain) is the **largest and most logic-dense unit in the phase**:
  eight `AuthService` methods (register, login, verifyOtp, resendOtp, refresh,
  logout, forgotPassword, resetPassword, firstPassword), argon2id hashing,
  rotating refresh tokens, OTP lifecycle, account-state gating, and the
  no-user-enumeration rule on forgot-password. It is sized to one full focused
  developer batch on its own. Do **not** bundle U7 or U10 into it.
- Dependencies satisfied: U6 `depends_on=U5, U3` — both merged into
  `somba-phase1-foundations`. U8 (now merged) supplies the global
  `AUDIT_RECORDER`/AuditService the U5 interceptor consumes; no U6 wiring
  needed for audit.
- U7 (Account domain) and U10 (Test harness) are **later batches** (batch 5,
  batch 6). U7 also depends on U5+U3 but is dispatched after U6 so the single
  backend developer is never parallelized against itself on shared
  `app.module.ts`. U10 depends on U6+U7+U8 and runs last.

**Why this batch now:** U5 (cross-cutting guards/pipe/filter/throttler) and U3
(fixtures + locale catalogues) are merged; U8's shared services are merged. U6
unblocks both U7 (independent domain) and U10 (needs U6). It is the critical
path, so it goes first.

**Branch:** `somba/p1/u6` (cut fresh from `somba-phase1-foundations` HEAD AFTER
the U8 merge lands — confirm `git log --oneline -1` shows the U8 merge before
cutting).

**Deliverables — execute EXACTLY:** plan **§8 (U6 — Auth domain)** in full.
- **Files you own (create):** everything under §8's "Files"
  (`apps/api/src/domains/auth/`): `auth.module.ts`, `auth.controller.ts`,
  `auth.service.ts`. Use `JwtService` directly (no passport / no separate
  `jwt.strategy.ts` — §8 resolves "use `JwtService`").
- **File you EDIT (the only cross-unit shared file):** `apps/api/src/app.module.ts`
  — add `AuthModule` to the `imports` array (per the §6 locked rule "U5/U6/U7/U8
  each EDIT `app.module.ts`"). Place `AuthModule` after `SystemModule` in the
  imports array. Do **not** touch any other module registration, and do **not**
  reorder existing entries.
- **Service contracts:** implement every `AuthService` method with the EXACT
  signature, error code, and HTTP status mapping listed in §8.1. Reuse:
  `REPO.USER / REPO.REFRESH_TOKEN / REPO.OTP / REPO.SELLER_PROFILE` and
  `INTEGRATION.SMS / INTEGRATION.EMAIL` (DI tokens from U4 DataSource/Integration
  modules); `newId()` from `apps/api/src/utils/ids` for new row ids; argon2id via
  the `argon2` package already in `apps/api/package.json`; `JwtService` for
  access-token sign and refresh-token-hash flows; TTLs from ConfigService
  (`OTP_TTL_SECONDS`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`). Do not invent helpers
  the plan didn't name; if a needed value/utility is absent, that is a STUCK.
- **Controller:** routes from `PATHS.auth` (contracts), guard/throttle/validation
  exactly per §8.2 (`@Public()` on all except logout `@UseGuards(jwt)` and
  first-password `@UseGuards(jwt)`+`MustSetPasswordGuard`; `@Throttle({auth:...})`
  on login/register; `@Throttle({otp:...})` on otp verify/resend/forgot;
  `@ZBody(zXxx)` per route). Return the service result raw (EnvelopeInterceptor
  wraps).
- **Module:** `AuthModule` imports `JwtModule.register({})` (sign opts per call),
  provides `AuthService`.

**Verification before you return (must pass):**
1. `npx tsc -b packages/contracts apps/api` clean.
2. `cp apps/api/.env.example apps/api/.env` (if absent) then
   `npm run dev --workspace apps/api` boots with no errors and no circular-dep
   warning; MockStore still logs table counts.
3. Manual curl sequence (per §8 verification), `MOCK_PERSIST=true`:
   register → verifyOtp (use returned `devOtp`) → login → refresh → logout —
   each returns the correct `{ok:true,data:...}` envelope.
4. Login as a suspended seed user returns `{ok:false,error:{code:'AUTH.ACCOUNT_SUSPENDED'}}`
   with HTTP 403. Login with wrong password → `AUTH.INVALID_CREDENTIALS` (401).
5. `forgotPassword` for a NON-existent identifier returns `{sent:true}` with no
   `devOtp` and no enumeration leak.
   Reset any mock-data fixtures you mutated during smoke testing back to their
   committed state before committing (note this in the build note).

**Commit (conventional, on `somba/p1/u6`):**
`feat(api): auth domain — register/login/otp/refresh/logout/password-reset/first-password`

**Build note:** `docs/agents/builds/somba-phase1-foundations-U6.md` — files
created/edited, per-method behaviour notes for any non-obvious flow, the §8
verification results (the curl sequence outputs), and the commit SHA. Set
`status: READY_FOR_REVIEW`.

### Return contract (iterative dispatch)
- **Done** → set the U6 build note `status: READY_FOR_REVIEW` and return to the
  architect (via PM). Do NOT start U7 or U10 — the architect issues batch 5
  after verifying U6.
- **Stuck / plan ambiguity / blocked** → write a `## Stuck` (or
  `## Need guidance`) section in
  `docs/agents/builds/somba-phase1-foundations-U6.md`, set `status: STUCK`, and
  return immediately. Do not improvise any decision the plan didn't make.

---

## Amendment A4 — ZBody/ZParam/ZQuery decorator data-arg fix (accepted from U6)

**Origin:** U6 build (batch 4). Wiring the first real `@ZBody` routes in
`auth.controller.ts` surfaced a latent U5 bug in
`apps/api/src/common/decorators/zod-param.decorator.ts`. The factory passed the
zod `schema` as the `createParamDecorator(factory)(data)` argument. NestJS
treats any object exposing a `.transform()` method as a pipe; zod schemas expose
`.transform()`, so Nest attempted to run the schema as a pipe and passed the
schema object (not the parsed body) as the parameter value — breaking every
`@ZBody`/`@ZParam`/`@ZQuery` route.

**Resolution (ACCEPTED, no rework):** change the trailing `})(schema)` to
`})(null)`. Validation is unchanged — `schema` is captured by the factory
closure and used for `safeParse` inline; only the (unused) `data` arg becomes
`null`. The decorator's public contract (`ZBody(schema)` etc.) is unchanged.
This is the canonical state going forward; U7/U10 inherit it.

---

## Task assignment — batch 5

**Bundle: [U7, U10]** — one developer, executed in order, two commits, one
build note. Both are backend-only (`apps/api/`), sequential, single-platform
(`max_parallel: 1` — no parallelism for backend units). They are bundled
because U10's `account.contract.spec.ts` and `auth.service.spec.ts` directly
exercise U7's `/me`/address endpoints and U6's `AuthService`; a second
developer on U10 would spend more time re-reading U7's output than writing
tests.

**This is the FINAL Phase-1 batch.** Every other unit is merged on the base
branch `somba-phase1-foundations`: U1–U5, U6 (auth domain), U8 (system domain
incl. `/health` `/config` `/i18n` controllers + `SharedServicesModule` with
`AuditService`/`FxService`/`I18nService`), and U9 (design tokens). Because U8's
controllers and shared services ARE present, `test/contract/system.contract.spec.ts`
is **fully in scope for U10 in this batch** (per §12 verbatim). After this batch
merges, all Phase-1 units are done and the architect runs final phase
verification → `READY_FOR_QA`.

**Pre-flight (developer, before any code):**
1. Branch from the merged `somba-phase1-foundations` tip (which now contains
   U6): `git checkout somba-phase1-foundations && git pull && git checkout -b somba/p1/u7-u10`.
2. Confirm `apps/api/src/common/decorators/zod-param.decorator.ts` ends with
   `})(null);` in all three factories (Amendment A4 — merged via U6). If it
   does not, STOP and report — your merge is wrong.

### Step 1 — U7 (Account domain), plan §9 (verbatim)
Build `apps/api/src/domains/account/{account.module.ts,account.controller.ts,account.service.ts}`
and EDIT `app.module.ts` to import `AccountModule`, exactly per §9.1–§9.2.
- `AccountService` methods, error codes, and HTTP statuses are fixed in §9.1
  (`getMe`, `updateMe`→`AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN` 409, `setLanguage`,
  `listAddresses`, `createAddress`→`ACCOUNT.MAX_ADDRESSES` 409 at >10 + default
  reassignment + `zoneId: null` in Phase 1, `updateAddress`/`deleteAddress`→
  `ACCOUNT.ADDRESS_NOT_FOUND` 404 on not-found/not-owned, soft-delete).
- `AccountController` guards/roles/routes/validation per §9.2 (global
  `JwtAuthGuard` + `@Roles(all six non-guest roles)`, routes from
  `PATHS.me`/`PATHS.meLanguage`/`PATHS.meAddresses`, `@CurrentUser()`,
  `@ZBody`/`@ZParam`). Reuse the U6/U5 patterns already merged — do not invent
  new guard/validation wiring.
- Verify §9 ("U7 verification") then **commit on `somba/p1/u7-u10`:**
  `feat(api): account domain — me, language, addresses crud`.

### Step 2 — U10 (Test harness), plan §11/§12 (verbatim) — FULL scope, no carve-out
Build the Jest/parity harness per §12.1–§12.4 exactly as written. All Phase-1
dependencies (U6 auth, U7 account from Step 1, U8 system + shared services) are
present on the branch, so EVERY §12 file is in scope. Do not omit or stub
anything; if a dependency seems missing, that is a STUCK — do not improvise.
- **In scope — all §12 files:** `jest.config.cjs`, `jest.parity.config.cjs`,
  `test/setup.ts`, `test/helpers/app-factory.ts`,
  `test/contract/system.contract.spec.ts`, `test/contract/auth.contract.spec.ts`,
  `test/contract/account.contract.spec.ts`, `test/unit/auth.service.spec.ts`,
  `test/unit/roles.guard.spec.ts`, `test/unit/envelope.interceptor.spec.ts`,
  `test/unit/idempotency.interceptor.spec.ts`.
- EDIT `apps/api/src/main.ts` to factor out and EXPORT `configureApp(app)`
  exactly per §12.1, and have both `main.ts` and `app-factory.ts` call it.
- `system.contract.spec.ts` — implement the §12.3 `system.contract` bullet
  verbatim: `GET /health` → 200 matches `zHealthRes`; `GET /config` → 200,
  `mode==='mock'`, `fxRate===2750`; `GET /i18n/fr/errors` → 200 object;
  `GET /i18n/xx/errors` → 404 `NOT_FOUND`. U8's controllers and shared services
  are merged, so these assertions run live in mock mode.
- Parity config (§12.2) verbatim: mock-mode suites green; live-mode
  data-dependent suites (including `/config` which reads fx via repo, and the
  auth/account suites) `describe.skip`-guarded by
  `process.env.DATA_SOURCE_MODE==='live'` with the
  `// TODO(P10): unskip when Sql repos land` comment. `/health` (no DB) stays
  live in both modes. This is the **designed** Phase-1 parity gate — live-mode
  TODO skips are correct, NOT a deviation.
- Required assertions: implement EVERY bullet in §12.3, including
  `system.contract`.
- Verify per §12 ("U10 verification"): `npm test --workspace apps/api` green
  (mock); `npm run test:parity --workspace apps/api` executes (mock green, live
  skipped with TODO); `npm run i18n:check` exits 0. Then **commit on the same
  branch `somba/p1/u7-u10`** with §12.4's exact wording:
  `test(api): parity harness (mock+live matrix), i18n completeness, auth/account/system unit + contract tests`.

### Sequencing note (for the architect's tracking, not the dev)
This is the LAST Phase-1 build batch. When it returns `READY_FOR_REVIEW` and the
architect verifies it, ALL Phase-1 units (U1–U10) are merged. There is no
batch 6. The architect's next action is final phase verification (build-verify
this batch's diff against §9/§12 + acceptance criteria §0, confirm cross-unit
integration across U1–U10), then set the plan `status: READY_FOR_QA` and brief
the PM to route to QA (`qa_cadence: per_module` — Phase 1 foundations is one
module).

### Build note(s) & return contract
- Write ONE build note for the bundle:
  `docs/agents/builds/somba-phase1-foundations-U7-U10.md`. Sections: files
  created/edited per unit, the §9 ("U7 verification") curl/output results, the
  `npm test` summary (suites/specs passed, which live suites skipped and why),
  both commit SHAs, and any §A4-style deviation (there should be none — if you
  find yourself needing one, that's a STUCK).
- **Done** → set the build note `status: READY_FOR_REVIEW` and return to the
  architect via PM. This is the final Phase-1 batch — there is nothing else to
  start.
- **Stuck / plan ambiguity** → write a `## Stuck` (or `## Need guidance`)
  section in the build note, set `status: STUCK`, and return immediately. Do
  not improvise any decision §9/§12 did not make.

---

## Fix plan round 2 — U10 test harness compile failures (batch 5)

**Status:** the architect ran the full mock-mode Jest suite in a clean worktree
on branch `somba/p1/u7-u10`. Result: **`Test Suites: 5 failed, 2 passed`,
`Tests: 8 passed`** — the suite is RED. The developer's "exit 0" claim was
masked by the 99%-disk output-capture failure; it is incorrect. Acceptance
criterion 9 (parity harness green in mock mode) is **NOT met**. U7 (account
domain) is correct and ships unchanged; only U10 test files need fixes.

**Tier:** `senior` (Sonnet). **Unit:** U10 only. **Branch:** continue on
`somba/p1/u7-u10` (do NOT cut a new branch; do NOT touch any U7 file). Commit
message: `fix(api): correct supertest default import + reflector mock typing in test harness`.

**Do NOT modify** any `src/` file, any U7 file, or `system.dto.ts` (the
round-1 zod addition is ratified — see "Deviation ruling" below). Only the
four spec files named here change.

### Root cause 1 — supertest import is not callable (23 × TS2349)

The harness uses `import * as request from 'supertest';`. Under the jest
inline tsconfig (`esModuleInterop: true`, supertest@7) the callable lives on
the default export, so the namespace import is not callable.

**Fix — in EACH of these 4 files**, replace the exact line
`import * as request from 'supertest';`
with
`import request from 'supertest';`

Files (line 1, except idempotency which is line 2):
1. `apps/api/test/contract/account.contract.spec.ts`
2. `apps/api/test/contract/auth.contract.spec.ts`
3. `apps/api/test/contract/system.contract.spec.ts`
4. `apps/api/test/unit/idempotency.interceptor.spec.ts`

No other change to these files. All `request(app.getHttpServer())` call sites
become valid once the import is a default import.

### Root cause 2 — reflector mock signature mismatch (3 × TS2345)

In `apps/api/test/unit/roles.guard.spec.ts` there are **three** identical
blocks (at lines 56, 75, 95) of the form:

```ts
jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: string) => {
```

`Reflector.getAllAndOverride` is overloaded; its implementation signature
types the first param as `unknown`, so `(key: string) => ...` is not
assignable.

**Fix — in all three blocks**, change the parameter type from `string` to
`unknown`:

replace `.mockImplementation((key: string) => {`
with    `.mockImplementation((key: unknown) => {`

The body comparisons (`if (key === 'roles')` / `if (key === 'capabilities')`)
remain unchanged — comparing an `unknown` to a string literal with `===` is
valid TS and the runtime behaviour is identical. `replace_all` is safe here
(all three occurrences are byte-identical).

### Verification the developer MUST run and paste real output for

Run from the repo root (contracts must be built first):

1. `npx tsc -b packages/contracts apps/api` → expect `EXIT 0`.
2. `npm test --workspace apps/api` → expect the final summary line
   `Test Suites: 7 passed, 7 total` and `Tests: <N> passed, <N> total`,
   `TEST_EXIT=0`. **Paste the verbatim Jest summary block** (the
   `Test Suites:` / `Tests:` lines) into the build note — no paraphrase. If
   the disk blocks output capture, redirect to a file on a path with space
   and `cat` it; the green summary is mandatory evidence this round.
3. `node scripts/i18n-check.mjs` → expect `EXIT 0` (already passing; re-confirm).

If after this round any suite still fails to compile or any assertion fails,
return STUCK with the verbatim failing block — do not patch around it.

### Deviation ruling (round 1, ratified here)

`packages/contracts/src/dto/system.dto.ts`: the developer added `zHealthRes`
and `zConfigRes` zod schemas and made `HealthRes`/`ConfigRes` their `z.infer<>`
aliases. **ACCEPTED and ratified.** Rationale: (a) §12.3 explicitly requires
`zXxx.parse(res.body.data)` shape assertions, which need real zod schemas;
(b) the `z.infer` types are structurally identical to the prior interfaces —
zero breaking change to any consumer; (c) the schemas are auto-exported via
the existing `export * from './dto/system.dto'` barrel, so no extra wiring is
needed. Strictly the developer should have raised this as a STUCK for a §2/§12
amendment rather than editing a U2 file; the change itself is correct and
stays. No further action on this file.

### Guidance resolution (mid-round) — EADDRINUSE from side-effectful `main.ts` import

**Reported by the fix-round developer after the two compile fixes landed
(`tsc` exit 0, i18n-check exit 0).** Jest now reaches runtime but reports
`Test Suites: 2 failed, 5 passed`; the failures are `EADDRINUSE :3001`.

**Diagnosis — CONFIRMED, and this is a §12.1 design gap I own, not a
developer error.** `apps/api/src/main.ts` calls `bootstrap()` unconditionally
at module load, and `bootstrap()` calls `app.listen(port)`. The test helper
`apps/api/test/helpers/app-factory.ts` does
`import { configureApp } from '../../src/main'`, so every contract spec that
imports the helper executes `main.ts`'s top-level `bootstrap()` → multiple
`app.listen(3001)` → port collision. §12.1 specified `configureApp` live in
`main.ts` and be consumed by `app-factory.ts`; it did not isolate the helper
from `main.ts`'s side effects. That gap is mine.

**Ruling — extract `configureApp` into a side-effect-free file; do NOT use the
`require.main === module` guard.** The guard works but leaves `app-factory.ts`
importing the bootstrap module, which stays fragile (any future importer of
`main.ts`, or any change to how Jest sets `require.main`, re-triggers the
listen). Extracting kills the side-effectful import at the root. The
"Do NOT modify any `src/` file" constraint from this fix round is **explicitly
amended to permit exactly the two `src/` edits below and the one new `src/`
file** — no other `src/` file may change.

**Edit 1 — NEW FILE `apps/api/src/app.setup.ts`.** Move the entire
`configureApp` function (and ONLY the imports it needs) here verbatim. Exact
content:

```ts
import type { INestApplication } from '@nestjs/common';
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe';
import { EnvelopeInterceptor } from './common/interceptors/envelope.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

/**
 * Applies all global pipes, interceptors, filters, and guards to the app.
 * Lives in its own side-effect-free module so the test harness can import it
 * without triggering bootstrap()/app.listen(). Consumed by both main.ts
 * (real server) and test/helpers/app-factory.ts (tests).
 */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalInterceptors(
    new EnvelopeInterceptor(),
    app.get(IdempotencyInterceptor),
    app.get(AuditInterceptor),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));
}
```

**Edit 2 — `apps/api/src/main.ts`.** (a) DELETE the `configureApp` function
definition and the seven now-unused imports it owned (`INestApplication`,
`ZodValidationPipe`, `EnvelopeInterceptor`, `IdempotencyInterceptor`,
`AuditInterceptor`, `AllExceptionsFilter`, `JwtAuthGuard`, `RolesGuard` — keep
any import still used by `bootstrap()`; `ConfigService`, `AppModule`,
`NestFactory`, `Env`, `reflect-metadata` all stay). (b) ADD at the top of the
import block: `import { configureApp } from './app.setup';`. (c) Leave
`bootstrap()` and its trailing `bootstrap();` call unchanged — `main.ts` is
still the real entrypoint and is never imported by tests after this.

**Edit 3 — `apps/api/test/helpers/app-factory.ts`.** Change the import line
`import { configureApp } from '../../src/main';`
to
`import { configureApp } from '../../src/app.setup';`
No other change to this helper.

**Why this is correct:** `app.setup.ts` has zero top-level side effects, so
importing it from the test harness cannot start a server. `main.ts` retains
its `bootstrap();` call for the real process. The middleware stack exercised in
tests is byte-identical (same `configureApp` body), preserving the §12.1
guarantee that tests run the exact same pipe/interceptor/filter/guard stack.

**Branch / commit for this guidance edit:** continue on `somba/p1/u7-u10-fix2`
(the branch already in flight). Commit message:
`fix(api): extract configureApp to app.setup.ts to remove side-effectful test import`.

### Branch ruling — `somba/p1/u7-u10-fix2`

The developer cutting `somba/p1/u7-u10-fix2` from `somba/p1/u7-u10` instead of
committing on `somba/p1/u7-u10` directly is **ACCEPTED**. It is a clean
linear descendant with no divergence. **Required merge chain after PASS** (PM
executes, fast-forward / no-ff as the PM prefers, in this order):
`somba/p1/u7-u10-fix2` → `somba/p1/u7-u10` → `somba-phase1-foundations`
(the phase branch). Do not merge fix2 straight to the phase branch; keep
`somba/p1/u7-u10` in the chain so the unit branch reflects final state.

---

## Fix plan round 3

**Inbox findings:** `reviews/somba-phase1-foundations.md` → `## QA verdict — Phase 1`
(HEAD `750427d`). Addresses **F1 (CRITICAL)**, **F2 (MINOR, OTP_MAX_ATTEMPTS
shadowed)**, **F3 (MINOR, no suspended/banned seed)**, **F4 (NIT, i18n path)**.

**Disposition summary (rulings):**
- **F1 — FIX (tier: senior).** Throttler scoping redesign. This is the round's core.
- **F2 — FOLD (tier: senior, rolled into the F1 edit).** Decouple the otp throttle
  limit from `OTP_MAX_ATTEMPTS` so the domain error surfaces first. Cheap, and it
  is meaningless to verify F1 without also confirming OTP_MAX_ATTEMPTS is reachable.
- **F3 — FOLD (tier: junior).** Add `usr_suspended1` + `usr_banned1` seed users +
  two contract assertions. Pure data + two copy-paste test blocks; no logic.
- **F4 — FOLD (tier: junior, bundled with F3).** One-line i18n path parity fix
  (4-up → 5-up + `SEED_FROM` anchor, matching MockStore). Trivial.

`max_parallel: 1` for this round — all edits are backend, and F1+F2 touch the
same three files that F3's contract test depends on (it asserts post-F1 behaviour).
**Serialize: senior item first (U-FIX3a), then junior items (U-FIX3b) on the same
branch after the senior commit lands.** Both are committed by one developer pass
each but the junior pass MUST start from the senior commit. To keep spawn overhead
low the PM may run them as a single developer-then-junior relay on the one branch
(see dispatch line at the end).

**Branch:** `somba/p1/fix3` (cut from `somba-phase1-foundations` at HEAD `750427d`).
**Build note:** `docs/agents/builds/somba-phase1-foundations-fix3.md` (single note,
both work units sectioned).

---

### Design decision — F1: correct `@nestjs/throttler` v6 named-throttler scoping

**Root cause (confirmed):** `@nestjs/throttler@6.0.0` named throttlers are
**opt-OUT**: every throttler declared in `forRoot([...])` applies to **every**
route unless that route (or its controller) carries `@SkipThrottle({ <name>: true })`.
A per-route `@Throttle({ auth: {...} })` only *overrides the limit of the `auth`
bucket on that route* — it does **not** deactivate the other buckets. With all of
`default`/`auth`/`otp` global and no skips anywhere, all three stack on every route
and the strictest (`otp` 5/min) governs everything, including `/health`.

**Chosen pattern (canonical, locked for the whole project):**
*One always-on global bucket (`default`), and the strict buckets (`auth`, `otp`)
are opt-IN per route via the pairing `@SkipThrottle(<the buckets not wanted>)` +
`@Throttle(<the one bucket wanted>)`.* Concretely:

1. **`default` (120/min) is the only globally-active bucket.** It applies to every
   route that does not explicitly skip it. `/health`, `/config`, `/i18n/*`, and all
   `/me*` account routes therefore get 120/min — correct (no liveness-probe flapping).
2. **`auth` and `otp` remain *declared* in `forRoot`** (so `@Throttle` can reference
   them by name) **but are skipped globally** by a single `@SkipThrottle({ auth: true,
   otp: true })` placed at **controller scope on every controller** — `SystemController`,
   `AccountController`, and `AuthController`. After this, no route sees `auth`/`otp`
   unless it re-enables exactly one of them.
3. **On the two auth-bucket routes** (`/auth/register`, `/auth/login`): override the
   controller skip with `@SkipThrottle({ auth: false, otp: true })` then
   `@Throttle({ auth: { limit: 10, ttl: 60_000 } })`. Net: `default` 120 + `auth` 10
   both apply; `auth` 10 is the effective cap. (Keeping `default` active here is fine —
   120 > 10, so `auth` is the binding limit; it also gives a global safety ceiling.)
4. **On the three otp-bucket routes** (`/auth/otp/verify`, `/auth/otp/resend`,
   `/auth/password/forgot`): override with `@SkipThrottle({ otp: false, auth: true })`
   then `@Throttle({ otp: { limit: 8, ttl: 60_000 } })` (limit 8, see F2 below).
   Net: `default` 120 + `otp` 8; `otp` 8 is the binding limit.
5. **`/auth/refresh`, `/auth/logout`, `/auth/password/reset`, `/auth/first-password`**:
   keep only the controller-level skip → they get `default` 120/min. No per-route
   throttle decorator (this matches their current state, which has none).

**Why this over a custom guard:** it uses only stock `@Throttle` / `@SkipThrottle`
decorators, adds zero new runtime code, and is fully unit-testable. A custom guard
would be more code to maintain for no benefit at this scale.

**F2 fold:** the otp throttle limit becomes **8/min** while `OTP_MAX_ATTEMPTS`
stays **5**. So the 6th wrong OTP returns the domain-specific `AUTH.OTP_MAX_ATTEMPTS`
(429) before the generic `RATE_LIMITED` (429) can trip at the 9th request. Both are
429s, but the body `error.code` differs — the regression test asserts the specific code.

---

### Work unit U-FIX3a — throttler rescope + OTP limit decouple  ·  tier: senior

**Files owned:** `apps/api/src/common/throttler.config.ts`,
`apps/api/src/domains/auth/auth.controller.ts`,
`apps/api/src/domains/system/system.controller.ts`,
`apps/api/src/domains/account/account.controller.ts`,
`apps/api/test/contract/throttler.contract.spec.ts` (NEW).

**Edit 1 — `apps/api/src/common/throttler.config.ts`.** No change to the bucket
array (all three named buckets stay declared). Replace the doc comment block
(lines 3–12) with the text below so the locked semantics are recorded at the
config site. The `ThrottlerModule.forRoot([...])` call (lines 13–17) is unchanged.

Replace the existing block comment with exactly:
```ts
/**
 * Named throttler buckets (§7.11) — LOCKED scoping semantics (Fix round 3 / F1):
 *
 *   default: 120 / 60s  — GLOBALLY ACTIVE on every route (opt-OUT).
 *   auth:    10  / 60s  — OPT-IN: login, register only.
 *   otp:     8   / 60s  — OPT-IN: otp verify/resend, password forgot.
 *                          (8 > OTP_MAX_ATTEMPTS=5 so AUTH.OTP_MAX_ATTEMPTS
 *                           surfaces before the generic RATE_LIMITED — F2.)
 *
 * @nestjs/throttler v6: EVERY named bucket applies to EVERY route unless the
 * route/controller carries @SkipThrottle({ <name>: true }). Therefore each
 * controller skips auth+otp at controller scope, and the specific auth/otp
 * routes re-enable exactly one bucket via @SkipThrottle({ <name>: false }) +
 * @Throttle({ <name>: { limit, ttl } }). DO NOT add a bucket here without
 * deciding its skip strategy or it will silently cap unrelated routes.
 */
```

**Edit 2 — `apps/api/src/domains/auth/auth.controller.ts`.**
- Update the import on line 10 from `import { Throttle } from '@nestjs/throttler';`
  to `import { Throttle, SkipThrottle } from '@nestjs/throttler';`.
- Add a **controller-level** decorator immediately above the existing
  `@Controller()` on line 36 (so it reads, top to bottom):
  ```ts
  @SkipThrottle({ auth: true, otp: true })
  @Controller()
  ```
- `/auth/register` (currently line 43 `@Throttle({ auth: { limit: 10, ttl: 60_000 } })`):
  replace that single decorator with these two lines, in this order:
  ```ts
  @SkipThrottle({ auth: false, otp: true })
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  ```
- `/auth/login` (currently line 51, same `@Throttle({ auth: ... })`): replace with:
  ```ts
  @SkipThrottle({ auth: false, otp: true })
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  ```
- `/auth/otp/verify` (currently line 59 `@Throttle({ otp: { limit: 5, ttl: 60_000 } })`):
  replace with:
  ```ts
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  ```
- `/auth/otp/resend` (currently line 67 `@Throttle({ otp: { limit: 5, ttl: 60_000 } })`):
  replace with:
  ```ts
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  ```
- `/auth/password/forgot` (currently line 90 `@Throttle({ otp: { limit: 5, ttl: 60_000 } })`):
  replace with:
  ```ts
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  ```
- `/auth/refresh`, `/auth/logout`, `/auth/password/reset`, `/auth/first-password`:
  **no per-route throttle decorators** — they inherit the controller-level
  `@SkipThrottle({ auth: true, otp: true })` and so see only `default` 120/min.
  Leave them exactly as they are (no additions).

**Edit 3 — `apps/api/src/domains/system/system.controller.ts`.**
- Add import: `import { SkipThrottle } from '@nestjs/throttler';` (place it directly
  below the existing `import { Controller, Get, Param } from '@nestjs/common';` line 1).
- Add a controller-level decorator immediately above `@Controller()` (line 11):
  ```ts
  @SkipThrottle({ auth: true, otp: true })
  @Controller()
  ```
- No route-level changes. `/health`, `/config`, `/i18n/*` now get only `default` 120/min.

**Edit 4 — `apps/api/src/domains/account/account.controller.ts`.**
- Add import: `import { SkipThrottle } from '@nestjs/throttler';` (place it on a new
  line directly below the closing of the `@nestjs/common` import block that ends on
  line 10).
- Add a controller-level decorator. The controller currently has `@Controller()`
  (line 28) then `@Roles(...)` (line 29) above the class. Insert the skip decorator
  **above `@Controller()`** so the order is:
  ```ts
  @SkipThrottle({ auth: true, otp: true })
  @Controller()
  @Roles('buyer', 'seller', 'rider', 'warehouse', 'sub_admin', 'super_admin')
  export class AccountController {
  ```
- No route-level changes. All `/me*` routes get `default` 120/min.

**Edit 5 — NEW `apps/api/test/contract/throttler.contract.spec.ts`.** Regression
lock for F1+F2. Mock mode only (mirror the existing contract specs' `isLive` skip
guard so the live matrix skips it — it is rate-limit behaviour, DB-independent but
keep the harness uniform). Use the exact file below:

```ts
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

// F1 regression: named throttler scoping. default=120/min global,
// auth=10/min opt-in, otp=8/min opt-in; non-auth routes never see the strict buckets.
describeSuite('Throttler scoping (F1/F2 regression)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp('mock');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health survives well past 5 req/min (default bucket = 120, not otp = 8)', async () => {
    for (let i = 0; i < 30; i++) {
      const res = await request(app.getHttpServer()).get('/health');
      expect(res.status).toBe(200);
    }
  });

  it('POST /auth/login is capped by the auth bucket (10), not the otp bucket (8)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'nobody@example.cd', password: 'WrongPass!' });
      statuses.push(res.status);
    }
    // First 10 reach the handler (401 invalid creds); the 11th+ are rate-limited.
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10).some((s) => s === 429)).toBe(true);
  });

  it('POST /auth/otp/verify is capped by the otp bucket (8)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post('/auth/otp/verify')
        .send({ identifier: 'nobody@example.cd', purpose: 'verify_email', code: '000000' });
      statuses.push(res.status);
    }
    // First 8 reach the handler (410 OTP_EXPIRED — no active otp); the 9th+ rate-limited.
    expect(statuses.slice(0, 8).every((s) => s === 410)).toBe(true);
    expect(statuses.slice(8).some((s) => s === 429)).toBe(true);
  });
});
```

**Important test-isolation note for the developer:** throttler state is per-process
and accumulates across requests within the 60s window. These three `it` blocks each
target a **different route**, so their counters are independent and do not interfere
within one suite run. Do **not** add other request-heavy `it` blocks to this file, and
do **not** reuse `/health`, `/auth/login`, or `/auth/otp/verify` elsewhere in this
file. If a future suite needs a fresh limiter it must boot its own app instance.
The existing `auth.contract.spec.ts` makes < 10 calls per auth route so it stays
under the new caps — no change needed there.

**Commit (U-FIX3a):**
`fix(api): rescope throttler buckets (default global, auth/otp opt-in) + decouple otp limit from OTP_MAX_ATTEMPTS (F1/F2)`

---

### Work unit U-FIX3b — suspended/banned seed users + i18n path parity  ·  tier: junior

Starts from the U-FIX3a commit on `somba/p1/fix3`. Pure data + one-line path fix +
two test assertions. No logic decisions.

**Files owned:** `mock-data/users.json`,
`apps/api/src/shared-services/i18n.service.ts`,
`apps/api/test/contract/auth.contract.spec.ts`.

**Edit 1 — `mock-data/users.json` (F3).** Append these **two** objects to the JSON
array (insert before the closing `]`, after the existing `usr_subadmin1` object;
remember to add a comma after the `usr_subadmin1` closing brace). Use these exact
values verbatim (the `passwordHash` is the same shared argon2id hash for the literal
password `Passw0rd!` already used by every other seed user, so login succeeds and the
status gate is what returns 403):

```json
  ,
  {
    "id": "usr_suspended1",
    "role": "buyer",
    "name": "Suspended Buyer",
    "email": "suspended@example.cd",
    "phone": "+243810000008",
    "passwordHash": "$argon2id$v=19$m=65536,t=3,p=4$0VR02n08swSu7ibl3YWCzA$8vMSKdKtjh3BK3s+wd0F/fmRGzOvc3ihPoo6WbQVrhw",
    "status": "suspended",
    "language": "fr",
    "emailVerified": true,
    "phoneVerified": true,
    "suspensionReason": "Violation des conditions d'utilisation",
    "mustSetPassword": false,
    "createdAt": "2026-05-04T08:00:00.000Z",
    "deletedAt": null
  },
  {
    "id": "usr_banned1",
    "role": "buyer",
    "name": "Banned Buyer",
    "email": "banned@example.cd",
    "phone": "+243810000009",
    "passwordHash": "$argon2id$v=19$m=65536,t=3,p=4$0VR02n08swSu7ibl3YWCzA$8vMSKdKtjh3BK3s+wd0F/fmRGzOvc3ihPoo6WbQVrhw",
    "status": "banned",
    "language": "fr",
    "emailVerified": true,
    "phoneVerified": true,
    "suspensionReason": null,
    "mustSetPassword": false,
    "createdAt": "2026-05-04T09:00:00.000Z",
    "deletedAt": null
  }
```
After this the boot log MockStore user count rises from 7 to 9 — update no other
fixture (no seller_profile / sub_admin_permission rows needed; both are buyers).

**Edit 2 — `apps/api/src/shared-services/i18n.service.ts` (F4).** Bring the repo-root
resolution to parity with MockStore (`mock-store.ts:29`), which is the strategy the
plan mandated reusing. Replace **lines 23–27** (the comment + `repoRoot` + `filePath`):

Current:
```ts
    // Resolve repo root using the same strategy as MockStore (mock-store.ts §6.7).
    // In dev (ts-node): __dirname = <repo-root>/apps/api/src/shared-services → 4 up to root
    // In dist (nest build): __dirname = <repo-root>/apps/api/dist/shared-services → 4 up to root
    const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
    const filePath = path.join(repoRoot, 'locales', locale, `${namespace}.json`);
```
Replace with:
```ts
    // Resolve repo root using the SAME strategy as MockStore (mock-store.ts:29).
    // __dirname = <repo-root>/apps/api/{src,dist}/shared-services → 4 up reaches
    // <repo-root>/apps; locales/ lives at repo root, so 4 up is correct here
    // (shared-services is one level shallower than datasource/mock which is 5 up).
    const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
    const filePath = path.join(repoRoot, 'locales', locale, `${namespace}.json`);
```

**RULING CORRECTION — F4 is a comment-only clarification, NOT a depth change.**
`shared-services` is at `apps/api/src/shared-services` = 4 levels below repo root,
whereas `datasource/mock` is at `apps/api/src/datasource/mock` = 5 levels. The
existing 4-up in `i18n.service.ts` is therefore **already correct** for its own
depth — QA's NIT assumed both should be 5-up, but they are at different depths.
The only defect is the **misleading comment** that claims "same strategy as
MockStore" while using a different (correct-for-its-depth) number. The edit above
fixes the comment to state the real reason. **Do not change the `path.resolve`
depth.** No env-anchoring is added in P1 (deferred; a shared `resolveRepoRoot()`
util is a P2 refactor, out of scope for this fix round). This keeps the NIT
closed without risking the working path resolution.

**Edit 3 — `apps/api/test/contract/auth.contract.spec.ts` (F3 assertions).** Inside
the existing `describe('login seeded users', ...)` block, after the
`login usr_buyer2 (pending_verification)` `it` (the one ending at line 91), add these
two `it` blocks:

```ts
    it('login usr_suspended1 (suspended) returns 403 AUTH.ACCOUNT_SUSPENDED', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'suspended@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.ACCOUNT_SUSPENDED');
    });

    it('login usr_banned1 (banned) returns 403 AUTH.ACCOUNT_BANNED', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'banned@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.ACCOUNT_BANNED');
    });
```
These two routes are `POST /auth/login` and the suite already calls login 4×; with
these added it is 6× — under the new auth cap of 10/min, so no throttler interference.

**Commit (U-FIX3b):**
`test(api): seed suspended/banned users + assert 403 state gates; clarify i18n root-resolution comment (F3/F4)`

---

### Required verification (developer runs ALL, pastes real exit codes into the build note)

Run from a clean `somba/p1/fix3` worktree after both units are committed:
1. `npm install` → expect EXIT 0.
2. `npx tsc -b packages/contracts apps/api` → expect **TSC_EXIT=0**.
3. `npm test --workspace apps/api` → expect **JEST_EXIT=0**; the new
   `throttler.contract.spec` (3 tests) green, and `auth.contract.spec` now shows
   the two new suspended/banned assertions green. Paste the `Test Suites:` /
   `Tests:` summary lines verbatim.
4. `node scripts/i18n-check.mjs` → expect **I18N_EXIT=0** (unchanged; i18n edit is
   comment-only so this must stay green).
5. **Live curl re-exercise of the F1 buckets** (boot mock: `npm run dev --workspace
   apps/api`, then in a second shell). Capture and paste:
   - `for i in $(seq 1 30); do curl -s -o /dev/null -w "%{http_code} " localhost:3000/health; done`
     → expect **thirty `200`s** (no `429`). This is the core F1 proof.
   - Hammer `POST /auth/login` 12× with a wrong-credential body
     (`{"identifier":"nobody@example.cd","password":"x"}`) → expect the first
     **10** to be `401` and the **11th–12th** `429` with body `error.code` ==
     `RATE_LIMITED`. Paste the status sequence.
   - Hammer `POST /auth/otp/verify` 10× with
     `{"identifier":"nobody@example.cd","purpose":"verify_email","code":"000000"}`
     → expect first **8** `410` (OTP_EXPIRED) then `429`. Paste the sequence.
   - **F2 proof — OTP_MAX_ATTEMPTS now reachable:** register a fresh user to get a
     live OTP, then POST `/auth/otp/verify` with a WRONG code 6× for that identifier
     → expect attempts 1–5 to return `400 AUTH.OTP_INVALID` and the **6th** to return
     `429` with body `error.code` == **`AUTH.OTP_MAX_ATTEMPTS`** (the domain code,
     not `RATE_LIMITED`, because 6 ≤ the otp cap of 8). Paste the 6-status sequence
     with the final `error.code`.
6. **Live curl re-exercise of F3 state gates:**
   - `POST /auth/login` `{"identifier":"suspended@example.cd","password":"Passw0rd!"}`
     → expect `403` `AUTH.ACCOUNT_SUSPENDED`.
   - `POST /auth/login` `{"identifier":"banned@example.cd","password":"Passw0rd!"}`
     → expect `403` `AUTH.ACCOUNT_BANNED`.
   - Confirm boot log shows **users 9** loaded.
7. Confirm `git status` clean except the owned files; `mock-data/` and `locales/`
   intentionally modified only at `mock-data/users.json`. MOCK_PERSIST=false.

### Return contract
Write `docs/agents/builds/somba-phase1-foundations-fix3.md` with: a `## U-FIX3a`
and a `## U-FIX3b` section; the two commit SHAs; the verbatim exit codes / Jest
summary / curl status sequences from steps 1–7 above; and set the note's YAML
`status: READY_FOR_REVIEW`. Then return to the architect (via PM). Do NOT open a
PR (SCRATCH — phase merges to `somba-phase1-foundations`, single project PR later).
If anything in this fix plan is ambiguous or a curl assertion does not hold, STOP
and return with a `## Stuck` section rather than improvising — especially if the
throttler counts differ from the expected sequences (that would mean the v6 skip
semantics need re-examination, which is an architect decision).
