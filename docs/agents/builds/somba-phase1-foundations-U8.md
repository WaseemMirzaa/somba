---
slug: somba-phase1-foundations
unit: U8
branch: somba/p1/u8
status: READY_FOR_REVIEW
updated: 2026-06-07
commits: 97425ad, 7302d43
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

## Guidance applied — AUDIT_RECORDER override fix (plan § Guidance resolution)

The architect confirmed the root cause (NestJS DI: a module-local provider always wins over a global one for consumers in that same module) and prescribed the canonical fix. The earlier "Do NOT touch CommonModule" constraint was explicitly amended.

### Four prescribed edits applied (commit 7302d43):

1. **`apps/api/src/common/common.module.ts`**
   - Removed `import { AUDIT_RECORDER } from './interfaces/audit-recorder'` (now unused).
   - Added `import { SharedServicesModule } from '../shared-services/shared-services.module'`.
   - Added `SharedServicesModule` to `@Module({ imports: [...] })` after `JwtModule.register({})`.
   - Deleted the entire TEMP no-op provider block (`provide: AUDIT_RECORDER, useValue: { record: async () => {} }`).
   - Removed `AUDIT_RECORDER` from the `exports` array (CommonModule no longer owns it).

2. **`apps/api/src/shared-services/shared-services.module.ts`**
   - Replaced class-doc comment: now describes `SharedServicesModule` as the SINGLE owner of `AUDIT_RECORDER`, with `CommonModule → SharedServicesModule` import as the acyclic path.
   - Updated inline provider comment to "Single owner of AUDIT_RECORDER".
   - Provider array and exports unchanged.

3. **`apps/api/src/app.module.ts`**
   - Replaced the stale "MUST be after CommonModule" ordering comment with: "SharedServicesModule (@Global): single owner of AUDIT_RECORDER; also imported by CommonModule so AuditInterceptor gets the real AuditService."

4. **`apps/api/src/shared-services/audit.service.ts`**
   - Replaced class-doc phrase "(overriding the CommonModule no-op fallback)" with "(consumed by AuditInterceptor via CommonModule's import of SharedServicesModule)".

### Re-verification results

**1. `npx tsc -b packages/contracts apps/api`**
PASS — clean, no errors, no unused-import warnings.

**2. API boot with no circular-dependency warning**
PASS — `npm run dev --workspace apps/api` booted on PORT=3001 (MOCK_PERSIST=true). Log shows:
- `CommonModule dependencies initialized` — no circular-dependency warning anywhere in the log.
- All MockStore tables loaded; `audit_logs (0 rows)` pre-test.

**3. Audit smoke test (step 6): `@Audit('test','system')` on GET /health, audit_logs count 0→1**
PASS — Temporarily added `@Audit('test', 'system')` to `SystemController.health()` and the `Audit` import. Hit `GET http://localhost:3001/health`. The `mock-data/audit_logs.json` file was flushed with one new row:
```json
{
  "id": "aud_eYM4jlI6U9CqSjIaIPOGd",
  "actorId": null,
  "action": "test",
  "entity": "system",
  "entityId": null,
  "before": null,
  "after": { "status": "ok", "uptimeSec": 31, "mode": "mock", "timestamp": "2026-06-07T16:38:31.844Z" },
  "reason": null,
  "createdAt": "2026-06-07T16:38:31.845Z"
}
```
The real `AuditService.record()` fired. Count: 0→1 confirmed.
Temporary `@Audit` decorator and `import { Audit }` import were removed before committing. `audit_logs.json` reset to `[]`.

**4. Regression: `/health`, `/config`, `/i18n/fr/auth` (200) and `/i18n/fr/nope` (404)**
PASS — All four endpoints verified unregressed after the CommonModule edit.

## Deviations from plan

None. The guidance resolution prescribed all four edits exactly; all were executed without addition or omission.

## Commits

1. `feat(api): system domain (/health /config /i18n) + audit/fx/i18n shared services` — SHA: 97425ad
2. `fix(api): make SharedServicesModule sole AUDIT_RECORDER owner; CommonModule consumes it` — SHA: 7302d43
Branch: somba/p1/u8
