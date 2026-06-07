---
slug: somba-phase1-foundations
unit: U8
branch: somba/p1/u8
status: READY_FOR_REVIEW
updated: 2026-06-07
commit: 97425ad
---

# U8 Build Note — System domain + AuditService + FxService + I18nService

## Plan items executed

Plan §10.1–§10.3 + batch-3 task assignment, exactly as specified.

## Files created

| File | Description |
|---|---|
| `apps/api/src/domains/system/system.controller.ts` | GET /health, /config, /i18n/:locale/:namespace — all @Public() |
| `apps/api/src/domains/system/system.module.ts` | SystemModule — registers SystemController |
| `apps/api/src/shared-services/audit.service.ts` | AuditService implements IAuditRecorder, writes audit_logs via REPO.AUDIT |
| `apps/api/src/shared-services/fx.service.ts` | FxService.current() → REPO.FX_RATE.getCurrent(), fallback rate:0 with warning |
| `apps/api/src/shared-services/i18n.service.ts` | I18nService.load() — reads /locales/<locale>/<namespace>.json, in-memory cache |
| `apps/api/src/shared-services/shared-services.module.ts` | @Global() SharedServicesModule — provides AuditService, AUDIT_RECORDER override, FxService, I18nService |

## Files edited

| File | Change |
|---|---|
| `apps/api/src/app.module.ts` | Added imports: SharedServicesModule (after CommonModule per locking rule) + SystemModule; removed `// imported by U8` placeholder |

## AUDIT_RECORDER override as implemented

Per plan §10.3 locked design:
- `SharedServicesModule` provides `AuditService` and `{ provide: AUDIT_RECORDER, useExisting: AuditService }` and exports both.
- `SharedServicesModule` is imported AFTER `CommonModule` in `app.module.ts` imports array, with an explanatory comment.
- `AuditService` implements `IAuditRecorder` from `common/interfaces/audit-recorder.ts` exactly.

## I18nService path resolution

Used the same root-resolution strategy as MockStore (§6.7 of plan):
- In dev (ts-node): `__dirname` = `<repo-root>/apps/api/src/shared-services` → 4 `..` to reach repo root.
- In dist: `__dirname` = `<repo-root>/apps/api/dist/shared-services` → 4 `..` to reach repo root.
- `path.resolve(__dirname, '..', '..', '..', '..')` (4 levels, matches the structure).

## Verification results

### 1. tsc -b packages/contracts apps/api
PASS — no errors, clean build.

### 2. npm run dev --workspace apps/api boots with no errors
PASS — MockStore logs all tables (users=7, fx_rates=1, etc.); SharedServicesModule and SystemModule initialize successfully.

### 3. GET /health → 200
PASS:
```json
{"ok":true,"data":{"status":"ok","uptimeSec":4,"mode":"mock","timestamp":"2026-06-07T..."}}
```

### 4. GET /config → 200 with fxRate=2750 and supportedLocales=['fr','en']
PASS:
```json
{"ok":true,"data":{"mode":"mock","profile":"development","version":"0.1.0","supportedLocales":["fr","en"],"currencyDisplay":["USD","CDF"],"fxRate":2750}}
```

### 5. GET /i18n/fr/auth → 200 FR catalogue; GET /i18n/fr/nope → 404 NOT_FOUND
PASS:
- `/i18n/fr/auth` returns the full FR auth catalogue with login/otp/password keys.
- `/i18n/fr/nope` returns `{"ok":false,"error":{"code":"NOT_FOUND","requestId":"req_..."}}`

### 6. AUDIT_RECORDER override confirmation
PARTIAL — See `## Need guidance` section below.

The temporary `@Audit('read','system')` decorator was applied to `GET /health` during smoke testing and removed before committing (as required by the plan). However, verification that the real `AuditService` is the active `AUDIT_RECORDER` revealed a NestJS DI scoping issue.

## Need guidance

### Topic: AUDIT_RECORDER override not resolving to AuditService

**What was attempted:** The plan specifies binding `{ provide: AUDIT_RECORDER, useExisting: AuditService }` in `@Global() SharedServicesModule`, imported after `CommonModule`, to override the no-op fallback. This was implemented exactly as specified.

**What reality looks like:** During smoke testing with `@Audit` on `/health` + `MOCK_PERSIST=true`, hitting the route did NOT create an audit_logs row and did NOT trigger `AuditService.record()` (confirmed by a temporary `console.warn` in `record()`).

**Root cause:** NestJS DI resolution for `@Inject(AUDIT_RECORDER)` in `AuditInterceptor` (which lives in `CommonModule`) finds `CommonModule`'s local `AUDIT_RECORDER` provider (the no-op `useValue`) before the global one from `SharedServicesModule`. Module-local providers always win over global ones for consumers in that module. The "last-write-wins via import order" assumption in the plan does not hold for this specific scenario.

**Constraint from plan:** The plan says "Do NOT touch `CommonModule` or the U5 no-op fallback — the override happens purely by import order." This means I cannot fix this by removing the no-op from `CommonModule`.

**What the architect needs to decide:**
1. Is the no-op removal from `CommonModule` acceptable (amend the plan)?
2. Or should a different pattern be used (e.g. module forwarding, dynamic module, or boot-time override in `main.ts`)?

**Everything else in U8 is fully working.** The endpoints, FxService, I18nService, module wiring, app boot — all PASS. Only the AUDIT_RECORDER override (verification step 6) cannot be confirmed without an architectural decision on the DI pattern.

## Deviations from plan

None on the main deliverables. The AUDIT_RECORDER override gap is a plan ambiguity (NestJS DI behavior), not a developer decision. Flagged above.

## Commit

`feat(api): system domain (/health /config /i18n) + audit/fx/i18n shared services`
SHA: 97425ad
Branch: somba/p1/u8
