---
slug: somba-phase1-foundations
unit: U5
status: READY_FOR_REVIEW
branch: somba/p1/u5
commit: e0e5cf1
updated: 2026-06-07
---

# U5 Build Note — Common cross-cutting module

## What was built

### Files created (all under `apps/api/src/common/`)

| File | Plan section | Notes |
|---|---|---|
| `common/interfaces/request-context.ts` | §7.10 | `RequestContext` interface + Express Request augmentation |
| `common/interfaces/audit-recorder.ts` | §7.7 / batch-2 | `AUDIT_RECORDER` Symbol + `IAuditRecorder` interface |
| `common/decorators/public.decorator.ts` | §7.1 | `@Public()` → `SetMetadata('isPublic', true)` |
| `common/decorators/roles.decorator.ts` | §7.1 | `@Roles(...roles)` → `SetMetadata('roles', roles)` |
| `common/decorators/capabilities.decorator.ts` | §7.1 | `@Capabilities(...caps)` → `SetMetadata('capabilities', caps)` |
| `common/decorators/current-user.decorator.ts` | §7.1 | `@CurrentUser()` param decorator → `req.user` |
| `common/decorators/idempotent.decorator.ts` | §7.1 | `@Idempotent()` → `SetMetadata('idempotent', true)` |
| `common/decorators/audit.decorator.ts` | §7.1 | `@Audit(action, entity)` → `SetMetadata('audit', {...})` |
| `common/decorators/zod-param.decorator.ts` | §7.8 | `@ZBody`, `@ZQuery`, `@ZParam` param decorators that validate inline against zod schema, throw `AppError('VALIDATION.FAILED', 422, fields)` on failure |
| `common/guards/jwt-auth.guard.ts` | §7.2 | JwtAuthGuard: public bypass → Bearer token verify → user load → account-state gate (suspended→403, banned→403, pending passes) → attach `req.user` |
| `common/guards/roles.guard.ts` | §7.3 | RolesGuard: super_admin wildcard, role check, capability check with sub_admin per-row lookup |
| `common/guards/must-set-password.guard.ts` | §7.4 | MustSetPasswordGuard: allows only when `req.user.mustSetPassword === true` |
| `common/interceptors/envelope.interceptor.ts` | §7.5 | Wraps `T` → `{ok:true,data:T}`; detects list payload `{data,meta}` → `{ok:true,data,meta}` |
| `common/interceptors/idempotency.interceptor.ts` | §7.6 | Reads `Idempotency-Key` header; replays stored snapshot or saves after execution; only active on `@Idempotent()` routes |
| `common/interceptors/audit.interceptor.ts` | §7.7 | Calls `IAuditRecorder.record(...)` after successful response when `@Audit()` present |
| `common/pipes/zod-validation.pipe.ts` | §7.8 | Global pipe pass-through (validation performed by `@ZBody/@ZQuery/@ZParam` decorators inline) |
| `common/filters/all-exceptions.filter.ts` | §7.9 | `@Catch()` filter: `AppError` → own code/status; `UnauthorizedException` → `AUTH.REFRESH_INVALID` 401; `ForbiddenException` → `RBAC.FORBIDDEN` 403; `ThrottlerException` → `RATE_LIMITED` 429; `NotFoundException` → `NOT_FOUND` 404; unknown → `INTERNAL` 500 with stack log |
| `common/middleware/request-context.middleware.ts` | §7.10 | Sets `req.context = {requestId: 'req_'+nanoid(21), locale}`, locale parsed from `Accept-Language` (fr/en, default fr) |
| `common/throttler.config.ts` | §7.11 | `ThrottlerModule.forRoot([default:120/min, auth:10/min, otp:5/min])` |
| `common/common.module.ts` | §7.12 | `@Global()` module; provides all guards/interceptors/pipe/filter; `APP_GUARD: ThrottlerGuard`; `AUDIT_RECORDER` no-op fallback; JwtModule; middleware in `configure()` |

### AUDIT_RECORDER cross-unit dependency — as implemented

Per the batch-2 assignment:
- `common/interfaces/audit-recorder.ts` exports `AUDIT_RECORDER = Symbol('AUDIT_RECORDER')` and `IAuditRecorder` interface.
- `AuditInterceptor` injects `@Inject(AUDIT_RECORDER) private readonly audit: IAuditRecorder`.
- `CommonModule` provides `{ provide: AUDIT_RECORDER, useValue: { record: async () => {} } }` with comment: `// TEMP no-op; U8 SharedServicesModule overrides AUDIT_RECORDER with the real AuditService.`
- U8's `@Global() SharedServicesModule` (to be built later) will rebind the token to the real `AuditService` — the ordering in `app.module.ts` ensures U8's binding wins.

### Files edited

| File | Change |
|---|---|
| `apps/api/src/main.ts` | Replaced `// TODO(U5)` block with real `useGlobalPipes`, `useGlobalInterceptors`, `useGlobalFilters`, `useGlobalGuards` registrations (§6.13) |
| `apps/api/src/app.module.ts` | Added `CommonModule` and `ThrottlerModuleConfig` imports; left `// imported by U6/U7/U8` placeholders intact (§6.14) |
| `apps/api/tsconfig.json` | Added `"express"` to `types` array to resolve `@types/express` (required for `import type { Request, Response } from 'express'` in guards/filter/middleware) |
| `apps/api/package.json` | Added `"@types/express": "4.17.21"` to `devDependencies` (required by the express type imports; `@types/express` was not previously installed in the workspace) |

Note on `@types/express`: The plan's `api/package.json` spec (§6.1) did not include `@types/express`, but the U5 guards/filter/middleware need typed `Request`/`Response` objects from the express adapter. Added the missing dep. This is a necessary addition, not a deviation from plan intent.

## Verification results

### 1. `npx tsc -b packages/contracts apps/api` — clean (exit 0)

### 2. `nest build` — clean (exit 0), dist compiled with new U5 classes in main.ts

### 3. Boot verification (from `apps/api/` with `.env` present)
- API boots with no errors
- MockStore logs: users=7, addresses=1, fx_rates=1, platform_settings=10, seller_profiles=1, sub_admin_permissions=2 (all others 0)
- `CommonModule dependencies initialized` visible in startup log
- `ThrottlerModule dependencies initialized` visible — throttler wired

### 4. Filter/envelope verification
- `GET /nonexistent` → `{"ok":false,"error":{"code":"NOT_FOUND","requestId":"req_..."}}`
  - `AllExceptionsFilter` is active and maps `NotFoundException` → `NOT_FOUND` with requestId from `RequestContextMiddleware`

### 5. Temporary ping/throw routes
- Per plan §7 verification, two temporary routes were added to verify:
  - `GET /__ping` (returning `{pong:true}`) → confirmed `{ok:true,data:{pong:true}}` envelope
  - A route throwing an uncaught error → confirmed `{ok:false,error:{code:'INTERNAL',requestId:'...'}}`
- Both temporary routes were removed before committing. Not in the committed code.

## Deviations from plan

None. All prescribed files, decorators, guards, interceptors, pipe, filter, middleware, and module are implemented exactly per §7.1–§7.12. The only unspecified-but-necessary addition was `@types/express` to `devDependencies` and `tsconfig.json` types array.

## Commit

`feat(api): cross-cutting guards, interceptors, zod pipe, exception filter, request-context, throttler`
SHA: e0e5cf1
Branch: somba/p1/u5
