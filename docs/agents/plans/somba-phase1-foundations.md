---
slug: somba-phase1-foundations
project: somba
mode: SCRATCH
phase: 1
title: Foundations — NestJS monorepo, contracts, dual-mode DI skeleton, auth/RBAC, i18n base, mock store + integration factory, /config + /health, seed mock-data
owner: architect
status: READY_FOR_BUILD
fix_round: 0
updated: 2026-06-07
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
