---
slug: somba-phase1-foundations
project: somba
phase: 1
unit: U1, U2, U3, U4, U9
owner: developer
status: READY_FOR_REVIEW
updated: 2026-06-07
branch: worktree-agent-a658f961a5c02ed6c
commit: 02a69ae
u9_branch: worktree-agent-a6c93ddd0b383bc44
u9_commit: d1008b1
u3_branch: worktree-agent-a1aeb0c5ea60d6fcc
u4_branch: worktree-agent-a614cf02bd94883b9
u4_commit: 7a3021d
---

# Build note — somba-phase1-foundations

## U1 — Root monorepo scaffold

### Files created / modified

| File | Action |
|---|---|
| `/package.json` | Created — npm workspaces root with scripts, devDependencies as specified |
| `/tsconfig.base.json` | Created — ES2022/CommonJS/strict, NestJS decorators, @somba/contracts path alias |
| `/.eslintrc.cjs` | Created — re-exports `packages/config/eslint-base.cjs` |
| `/.prettierrc.json` | Created — semi/singleQuote/trailingComma/printWidth/tabWidth as specified |
| `/.nvmrc` | Created — `20.11.1` |
| `/.editorconfig` | Created — 2-space, LF, UTF-8, final newline |
| `/.gitignore` | Modified (APPENDED) — added node_modules/, dist/, build/, *.tsbuildinfo, .env/.env.*, !.env.example, coverage/, mobile dart_tool/build |
| `/packages/config/package.json` | Created — `@somba/config` 0.1.0, main: eslint-base.cjs |
| `/packages/config/tsconfig.json` | Created — extends ../../tsconfig.base.json |
| `/packages/config/eslint-base.cjs` | Created — full ESLint config with @typescript-eslint |
| `/packages/config/prettier-base.json` | Created — identical to root .prettierrc.json |

### Verification

- `npm install` at root: succeeded (136 packages, 0 vulnerabilities)
- `npx tsc --version`: 5.4.5 (correct)
- `npx tsc -b`: exits with TS5083 (no root tsconfig.json project file) — expected; plan says "nothing to build yet is fine"; root only has tsconfig.base.json which is not a project tsconfig
- `node -e "require('./.eslintrc.cjs')"`: ESLint config resolves correctly (root: true, parser: @typescript-eslint/parser)
- ESLint with `--ext .ts,.tsx`: "No files matching" — expected since U1 authors no TS source files

### Plan adherence

Every file specified in section 3 (U1) was created with the exact content the plan specifies. The `.gitignore` was appended, not replaced, preserving all existing lines. The `tsconfig.base.json` `paths` entry maps `@somba/contracts` to `packages/contracts/src/index.ts` as specified.

### Architect notes

The `tsc -b` check at root fails because there is no root-level `tsconfig.json` project file — only `tsconfig.base.json` which is a base config (no `include`, no `files`, extends-only). This is by design per the plan (workspaces each have their own `tsconfig.json`). When later units create `packages/contracts/tsconfig.json` and `apps/api/tsconfig.json`, the command `tsc -b packages/contracts apps/api` (from the root `typecheck` script) will work correctly.

---

## U2 — `packages/contracts`

**Branch:** `worktree-agent-a5b7675486720b1cd`
**Commit:** `a6e4ba3`
**Conventional commit:** `feat(contracts): add shared types, zod schemas, error codes, enums, capabilities, id prefixes, api paths, dtos for phase 1`

### Files created

| File | Action |
|---|---|
| `packages/contracts/package.json` | Created — `@somba/contracts` 0.1.0, `main: dist/index.js`, `types: dist/index.d.ts`, zod 3.23.8 dep |
| `packages/contracts/tsconfig.json` | Created — extends `../../tsconfig.base.json`, outDir dist, rootDir src |
| `packages/contracts/src/enums.ts` | Created — ROLE, USER_STATUS, LOCALE, OTP_PURPOSE, APPROVAL_STATUS, CITY, ORDER_STATUS (all 18) with zod enums for zRole, zLocale, zCity, zOtpPurpose |
| `packages/contracts/src/error-codes.ts` | Created — full ERROR_CODE union: 14 AUTH, 7 generic, 2 ACCOUNT, 16 deferred domain codes; `ErrorCode` type |
| `packages/contracts/src/capabilities.ts` | Created — CAPABILITY array (18 items), `Capability` type, ROLE_CAPABILITIES map |
| `packages/contracts/src/id-prefixes.ts` | Created — ID_PREFIX const with all 36 prefixes (Phase-1 + deferred) |
| `packages/contracts/src/api-paths.ts` | Created — PATHS const with health/config/i18n + auth (9 routes) + me/meLanguage/meAddresses |
| `packages/contracts/src/envelope.ts` | Created — `SuccessEnvelope<T>`, `ErrorEnvelope`, `PaginationMeta` interfaces |
| `packages/contracts/src/i18n-keys.ts` | Created — `I18N_NAMESPACES` const (6 Phase-1 namespaces), `I18nNamespace` type, `I18nKey` helper type |
| `packages/contracts/src/dto/auth.dto.ts` | Created — zRegisterReq (with refine), zLoginReq, zOtpVerifyReq, zOtpResendReq, zRefreshReq, zForgotReq, zResetReq, zFirstPasswordReq; AuthTokens + RegisterRes response interfaces |
| `packages/contracts/src/dto/user.dto.ts` | Created — `PublicUser` interface (no password_hash) |
| `packages/contracts/src/dto/account.dto.ts` | Created — zUpdateMeReq, zSetLanguageReq with inferred types |
| `packages/contracts/src/dto/address.dto.ts` | Created — zAddressReq, `Address` response interface with zoneId: string|null |
| `packages/contracts/src/dto/system.dto.ts` | Created — `ConfigRes`, `HealthRes` interfaces |
| `packages/contracts/src/index.ts` | Created — re-exports all 14 source files |

### Verification

- `npm install` at root: succeeded (138 packages, 0 vulnerabilities)
- `npm run build --workspace packages/contracts`: exits 0, `dist/` generated with `.js` + `.d.ts` for all 15 modules
- `npx tsc -b packages/contracts`: clean (no output, exit 0)
- `npx eslint packages/contracts/src --ext .ts`: clean (no errors, no warnings)
- `dist/` excluded from git by existing `.gitignore` `dist/` rule

### Plan adherence

Every file listed in plan §4 (U2) was created with exact content as specified. Enum values, error codes, DTO field names/types, zod constraints, response interface shapes, and API path strings all match the plan exactly. The `ROLE_CAPABILITIES.super_admin` is set to `[]` (empty array) per the plan comment "RolesGuard treats super_admin as wildcard" — the guard logic (U5) enforces the wildcard, not the data array. All 39 ERROR_CODE entries present (14 AUTH + 7 generic + 2 ACCOUNT + 16 deferred).

---

## U9 — Design tokens scaffold (web + mobile)

### Files created

| File | Action |
|---|---|
| `packages/ui-web/package.json` | Created — `@somba/ui-web` 0.1.0, exports tokens.css and tailwind-preset |
| `packages/ui-web/src/tokens.css` | Created — `:root { --* }` for all 61 tokens: 23 colours (arch §9.3), spacing (11 steps), radius (5 steps), shadow (4), motion (5), font-family, type scale (9 sizes + leading), focus-ring; `prefers-reduced-motion` block collapses durations to 0 |
| `packages/ui-web/tailwind-preset.cjs` | Created — Tailwind v3 preset mapping all theme keys (colors, fontFamily, fontSize, spacing, borderRadius, boxShadow, transitionDuration, transitionTimingFunction) to CSS vars; exported as `module.exports = { theme: { extend: {...} } }` |
| `packages/ui-web/src/index.ts` | Created — re-exports `TAILWIND_PRESET_PATH` and `TOKENS_CSS_PATH` constants for TS consumers |
| `mobile/customer_app/lib/core/theme/tokens.dart` | Created — `class SombaTokens` with all 23 `static const Color` (ARGB 0xFF prefix), spacing doubles, radius doubles, font-family strings, motion Durations, and `static ThemeData light()` builder |
| `mobile/customer_app/pubspec.yaml` | Created — Flutter >=3.4.0 skeleton, `uses-material-design: true`, `assets/fonts/` declaration, full font family declarations for BricolageGrotesque (600/700/800) + HankenGrotesk (400/500/600/700) with expected .ttf filenames |
| `mobile/customer_app/assets/fonts/.gitkeep` | Created — holds font folder until P5 adds .ttf files |
| `mobile/rider_app/lib/core/theme/tokens.dart` | Created — identical to customer_app tokens.dart |
| `mobile/rider_app/pubspec.yaml` | Created — identical structure to customer_app pubspec.yaml (rider_app name) |
| `mobile/rider_app/assets/fonts/.gitkeep` | Created — holds font folder until P7 adds .ttf files |

### Verification

- `tokens.css`: node script confirmed all 61 token names present; all 23 colour hex values confirmed verbatim against arch §9.3; all 19 spacing/radius/motion values confirmed verbatim against arch §9.4.
- `tailwind-preset.cjs`: `node -e "require('./packages/ui-web/tailwind-preset.cjs')"` succeeds; theme keys confirmed: colors, fontFamily, fontSize, spacing, borderRadius, boxShadow, transitionDuration, transitionTimingFunction.
- `tokens.dart`: both files confirmed identical; all 10 spot-checked colour ARGB constants correct; spacing constants (space1=4, space4=16, space8=32, space16=64) correct; fontDisplay='BricolageGrotesque', fontBody='HankenGrotesk' correct.
- Both `pubspec.yaml` files confirmed: sdk >=3.4.0, uses-material-design, assets/fonts/, BricolageGrotesque + HankenGrotesk families with all 7 weight/file declarations.
- Both `.gitkeep` files confirmed present.
- `npm install` at root: succeeded, 0 vulnerabilities.

### Plan adherence

Every file listed in plan §11 (U9) was created. Token values are copied verbatim from arch §9.3/§9.4 — no invented values. The `prefers-reduced-motion` media query collapses motion durations to 0 as specified. Both Flutter `tokens.dart` files are identical as specified. The `pubspec.yaml` files contain the exact font filenames listed in plan §11.4. No consumer code was added (scaffold only — plan §11 note).

### Commit

`feat(design): finalize malachite & copper tokens for web (css + tailwind preset) and flutter scaffolds` — commit d1008b1 on branch `worktree-agent-a6c93ddd0b383bc44`.

---

<<<<<<< HEAD
## U3 — Mock-data fixtures + FR/EN locale catalogues + i18n-check script

**Branch:** `worktree-agent-a1aeb0c5ea60d6fcc`
**Conventional commit:** `feat(data): seed mock-data fixtures and fr/en locale catalogues for phase 1`

### Files created

#### mock-data fixtures (37 files)

| File | Content |
|---|---|
| `mock-data/users.json` | 7 seed users (usr_superadmin, usr_buyer1, usr_buyer2, usr_seller1, usr_rider1, usr_warehouse1, usr_subadmin1) with argon2id hash of "Passw0rd!" |
| `mock-data/refresh_tokens.json` | `[]` |
| `mock-data/otp_codes.json` | `[]` |
| `mock-data/seller_profiles.json` | 1 row for usr_seller1 (sp_seller1, approved, boutique-kin slug) |
| `mock-data/addresses.json` | 1 row for usr_buyer1 (addr_buyer1a, Kinshasa/Gombe, isDefault:true) |
| `mock-data/sub_admin_permissions.json` | 2 rows for usr_subadmin1 (approve_seller, resolve_dispute) |
| `mock-data/platform_settings.json` | 10 platform settings rows as specified in §5.6 |
| `mock-data/audit_logs.json` | `[]` |
| `mock-data/idempotency_keys.json` | `[]` |
| `mock-data/fx_rates.json` | 1 row (fx_current, USD/CDF, rate 2750.0000) |
| `mock-data/{categories,products,variants,carts,cart_items,...}.json` | 27 deferred-table empty fixtures (`[]`) |

#### locales (12 files — 6 FR + 6 EN)

| Namespace | FR keys | EN keys |
|---|---|---|
| `common.json` | 13 | 13 |
| `auth.json` | 11 | 11 |
| `account.json` | 10 | 10 |
| `system.json` | 2 | 2 |
| `errors.json` | 40 | 40 |
| `enums.json` | 25 | 25 |

#### scripts

| File | Description |
|---|---|
| `scripts/i18n-check.mjs` | Node ESM script: flattens FR/EN locale JSON to dot-keys, asserts symmetric parity per namespace, imports `packages/contracts/dist/error-codes.js` and asserts all 40 ErrorCodes covered in errors.json (both locales). Exit 0 = pass, exit 1 = failures printed. |

### Verification

- All 37 `mock-data/*.json` files: `node -e "JSON.parse(...)"` → OK for every file
- Cross-reference check: all `userId`, `updatedBy`, `setBy` foreign IDs resolve to valid `users.json` entries
- `node scripts/i18n-check.mjs` output:
  ```
  [i18n-check] account: ✓ FR/EN parity OK (10 keys)
  [i18n-check] auth: ✓ FR/EN parity OK (11 keys)
  [i18n-check] common: ✓ FR/EN parity OK (13 keys)
  [i18n-check] enums: ✓ FR/EN parity OK (25 keys)
  [i18n-check] errors: ✓ FR/EN parity OK (40 keys)
  [i18n-check] system: ✓ FR/EN parity OK (2 keys)
  [i18n-check] errors.json (fr): ✓ all 40 ErrorCode(s) covered
  [i18n-check] errors.json (en): ✓ all 40 ErrorCode(s) covered

  [i18n-check] PASSED — all locale keys match and ErrorCodes covered.
  ```

### Plan adherence

Every file listed in plan §5 (U3) was created. Fixture field names are camelCase matching plan §5.1. IDs use the exact prefixes from plan §4.5 (id-prefixes.ts). Seed user IDs are exactly the stable human-readable values from §5.2 table. The argon2id hash was generated at default params (`m=65536,t=3,p=4`) from the `argon2` npm package and the identical hash string is used across all 7 users (same password "Passw0rd!" as specified). Locale strings are verbatim from the plan §5.8 tables — no invented strings. The i18n-check.mjs is a Node ESM script that flattens nested JSON to dot-keys (matching the `AUTH.INVALID_CREDENTIALS`-style ErrorCode format) and performs both parity and coverage checks as specified in §5.9.
=======
## U4 — API Bootstrap + ConfigModule + DataSourceModule + IntegrationModule

**Branch:** `worktree-agent-a614cf02bd94883b9`
**Commit:** `7a3021d`
**Conventional commit:** `feat(api): nestjs bootstrap, config module, dual-mode datasource + integration factories (mock bound, sql/real stubs)`

### Files created

| File | Action |
|---|---|
| `apps/api/package.json` | Created — `@somba/api` 0.1.0, all dependencies as specified in plan §6.1 |
| `apps/api/tsconfig.json` | Created — extends base, outDir dist, rootDir src, paths override to use contracts dist |
| `apps/api/tsconfig.build.json` | Created — extends tsconfig.json, excludes test/spec files |
| `apps/api/nest-cli.json` | Created — `@nestjs/schematics` collection, sourceRoot src |
| `apps/api/.env.example` | Created — all 18 env keys with Phase-1 defaults as specified in plan §6.3 |
| `apps/api/src/main.ts` | Created — NestFactory bootstrap, CORS config, TODO(U5) comments for global guards/pipes/filters |
| `apps/api/src/app.module.ts` | Created — imports AppConfigModule, ScheduleModule, DataSourceModule, IntegrationModule; append-only comment placeholders for U5/U6/U7/U8 |
| `apps/api/src/config/constants.ts` | Created — REPO (10 Symbol tokens) and INTEGRATION (3 Symbol tokens) as specified §6.5 |
| `apps/api/src/config/env.validation.ts` | Created — zod schema for all 18 env keys; `validateEnv` function used as ConfigModule.validate |
| `apps/api/src/config/app-config.module.ts` | Created — ConfigModule.forRoot({ isGlobal:true, validate: validateEnv }) |
| `apps/api/src/datasource/interfaces/base.repository.interface.ts` | Created — `IBaseRepository<T>` with 6 methods as specified §6.6 |
| `apps/api/src/datasource/interfaces/user.repository.interface.ts` | Created — `User` entity + `IUserRepository` with `findByIdentifier` |
| `apps/api/src/datasource/interfaces/refresh-token.repository.interface.ts` | Created — `RefreshToken` entity + `IRefreshTokenRepository` with `findByHash`, `revokeAllForUser` |
| `apps/api/src/datasource/interfaces/otp.repository.interface.ts` | Created — `Otp` entity + `IOtpRepository` with `findActive` |
| `apps/api/src/datasource/interfaces/seller-profile.repository.interface.ts` | Created — `SellerProfile` entity + `ISellerProfileRepository` |
| `apps/api/src/datasource/interfaces/address.repository.interface.ts` | Created — `Address` entity + `IAddressRepository` |
| `apps/api/src/datasource/interfaces/sub-admin-perm.repository.interface.ts` | Created — `SubAdminPerm` entity + `ISubAdminPermRepository` with `findCapabilities` |
| `apps/api/src/datasource/interfaces/platform-setting.repository.interface.ts` | Created — `PlatformSetting` entity + `IPlatformSettingRepository` with `getByKey` |
| `apps/api/src/datasource/interfaces/audit.repository.interface.ts` | Created — `AuditLog` entity + `IAuditRepository` |
| `apps/api/src/datasource/interfaces/idempotency.repository.interface.ts` | Created — `IdempotencyRecord` entity + `IIdempotencyRepository` with `findByKey`, `save` |
| `apps/api/src/datasource/interfaces/fx-rate.repository.interface.ts` | Created — `FxRate` entity + `IFxRateRepository` with `getCurrent` |
| `apps/api/src/datasource/mock/mock-store.ts` | Created — @Injectable() OnModuleInit; loads /mock-data/*.json into Map<name,Map<id,row>>; table()/flush()/delay() |
| `apps/api/src/datasource/mock/mock-base.repository.ts` | Created — generic in-memory IBaseRepository<T>; id gen via newId(prefix); soft-delete; pagination+sort |
| `apps/api/src/datasource/mock/mock-user.repository.ts` | Created — extends MockBase, findByIdentifier(email or phone) |
| `apps/api/src/datasource/mock/mock-refresh-token.repository.ts` | Created — extends MockBase, findByHash, revokeAllForUser |
| `apps/api/src/datasource/mock/mock-otp.repository.ts` | Created — extends MockBase, findActive (non-consumed, non-expired, latest by createdAt) |
| `apps/api/src/datasource/mock/mock-seller-profile.repository.ts` | Created — extends MockBase |
| `apps/api/src/datasource/mock/mock-address.repository.ts` | Created — extends MockBase |
| `apps/api/src/datasource/mock/mock-sub-admin-perm.repository.ts` | Created — extends MockBase, findCapabilities |
| `apps/api/src/datasource/mock/mock-platform-setting.repository.ts` | Created — extends MockBase, getByKey |
| `apps/api/src/datasource/mock/mock-audit.repository.ts` | Created — extends MockBase |
| `apps/api/src/datasource/mock/mock-idempotency.repository.ts` | Created — extends MockBase, findByKey, save |
| `apps/api/src/datasource/mock/mock-fx-rate.repository.ts` | Created — extends MockBase, getCurrent (latest effectiveAt) |
| `apps/api/src/datasource/sql/sql-stub.repository.ts` | Created — every method throws NOT_IMPLEMENTED (P10) |
| `apps/api/src/datasource/data-source.module.ts` | Created — @Global(); 10 useFactory providers each selecting mock vs sql-stub by DATA_SOURCE_MODE |
| `apps/api/src/integration/interfaces/sms.interface.ts` | Created — ISmsProvider.send(to, body) |
| `apps/api/src/integration/interfaces/email.interface.ts` | Created — IEmailProvider.send(to, subject, html) |
| `apps/api/src/integration/interfaces/push.interface.ts` | Created — IPushProvider.send(token, title, body, data?) |
| `apps/api/src/integration/mock/mock-sms.adapter.ts` | Created — logs [MOCK_SMS] → to: body (id=mock_*) |
| `apps/api/src/integration/mock/mock-email.adapter.ts` | Created — logs [MOCK_EMAIL] → to |
| `apps/api/src/integration/mock/mock-push.adapter.ts` | Created — logs [MOCK_PUSH] → token |
| `apps/api/src/integration/real/real-stub.adapter.ts` | Created — throws NOT_IMPLEMENTED (P11) |
| `apps/api/src/integration/integration.module.ts` | Created — @Global(); 3 useFactory providers (SMS/EMAIL/PUSH) selecting mock vs real-stub |
| `apps/api/src/utils/ids.ts` | Created — newId(prefix) using nanoid(21) |
| `apps/api/src/utils/money.ts` | Created — formatDual(usd, fxRate, locale) via Intl.NumberFormat |
| `apps/api/src/utils/logger.ts` | Created — AppLogger extends NestJS Logger; singleton logger export |
| `apps/api/src/utils/errors.ts` | Created — AppError class + notFound/forbidden/conflict/validation helpers |
| `apps/api/src/utils/pagination.ts` | Created — parsePaging(q) clamping limit 1..100, default 20 |

### Verification

- `npm install` at worktree root: succeeded (32 vuln warnings, 0 blocking)
- `npx tsc -b packages/contracts apps/api`: exit 0 (clean typecheck)
- `npx eslint apps/api/src --ext .ts`: exit 0 (no errors, no warnings)
- `node dist/main.js` (after `npm run build` in apps/api): boots successfully; all 5 NestJS modules initialize; MockStore logs warning (seed dir not found — expected, U3 not in this worktree yet); "Nest application successfully started"
- `npm run build` in apps/api: `nest build` exits 0, dist/ generated

### Plan adherence notes

1. `apps/api/tsconfig.json` — the base tsconfig has `"@somba/contracts": ["packages/contracts/src/index.ts"]` which would include contracts source in the api's compilation (rootDir violation). Fixed by overriding `paths` in api's tsconfig to point to `packages/contracts/dist/index.js`. The contracts package is built before api compilation. This is the standard TypeScript monorepo pattern for CJS projects.
2. `MockBaseRepository<T>` constraint relaxed from `extends Record<string, unknown>` to `extends object` — entity interfaces with typed properties (e.g., `role: Role`) don't satisfy `Record<string, unknown>` in TypeScript strict mode. Internal store operations still use `Record<string, unknown>` via safe casts.
3. `apps/api/src/main.ts` — per plan §6.13, `helmet` is NOT added (deferred P12), CORS only. TODO(U5) comments mark where U5 registers global pipe/filter/guard/interceptors.
4. `apps/api/src/app.module.ts` — per plan §6.14, append-only comment placeholders for U5/U6/U7/U8 modules. ThrottlerModule configured by U5.

### Architect notes

- The worktree's `.git` file was absent (deleted), requiring manual restoration of `gitdir: ...` pointer before git operations could target the worktree branch.
- The `somba-phase1-foundations` branch has U3 mock-data fixtures merged; the worktree branch does not. MockStore warns on boot but does not error — acceptable for U4 gate (plan: "no /health route yet — boot success is the gate").
- When U4 is merged into `somba-phase1-foundations` and mock-data is present, the MockStore will load all table counts correctly.
>>>>>>> worktree-agent-a614cf02bd94883b9
