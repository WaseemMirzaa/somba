---
slug: somba-phase1-foundations
project: somba
phase: 1
owner: architect
status: QA_REPORTED
updated: 2026-06-08
---

# Phase 1 — Foundations · architect build-verification log

## Build verification — batch 2 (U5: common/ cross-cutting)

**Date:** 2026-06-07 · **Branch:** `somba/p1/u5` · **Commits:** `e0e5cf1` (code)
+ `5cde691` (build note) · **Verdict: PASS.**

### Verified
- All §7 files present and matching spec. Spot-checked diffs on
  `jwt-auth.guard.ts`, `roles.guard.ts`, `all-exceptions.filter.ts`,
  `envelope.interceptor.ts`, `common.module.ts`, and the shared edits to
  `main.ts` + `app.module.ts`.
- `JwtAuthGuard`: public bypass, Bearer verify with `JWT_ACCESS_SECRET`, user
  load, account-state gate (`suspended`/`banned` → `AppError` 403,
  `pending_verification` passes), `PublicUser` projection strips
  `passwordHash`. Token missing/invalid → `UnauthorizedException`. Matches
  §7.2 locked rule.
- `RolesGuard`: super_admin wildcard, role membership check, `sub_admin`
  per-row capability union via `findCapabilities`. Matches §7.3.
- `AllExceptionsFilter`: every §7.9 mapping present (AppError /
  Unauthorized→AUTH.REFRESH_INVALID / Forbidden→RBAC.FORBIDDEN /
  Throttler→RATE_LIMITED / NotFound→NOT_FOUND / unknown→INTERNAL), requestId
  from `req.context`, stack logged, message never leaked.
- `EnvelopeInterceptor`: list `{data,meta}` detection + `ok===false`
  pass-through + default wrap. Matches §7.5.
- `CommonModule`: `@Global`, `APP_GUARD: ThrottlerGuard`, AUDIT_RECORDER no-op
  fallback with exact TEMP comment + token exported, middleware registered in
  `configure()`. Matches §7.12 and batch-2 AUDIT_RECORDER instruction.
- Shared edits append-only; U6/U7/U8 placeholders intact.
- Dev verification (tsc -b clean, nest build clean, boot OK, 404 envelope with
  requestId, ping/throw smoke tests done-and-removed) consistent with diff.

### Deviation ruling
- `@types/express@4.17.21` added to `apps/api` devDependencies + `"express"`
  added to `tsconfig.json` `types`. **ACCEPTED** as permanent plan amendment
  A3 (recorded in `plans/somba-phase1-foundations.md`). Required for typed
  `Request`/`Response` imports in guards/filter/middleware; not re-exported by
  `@nestjs/platform-express` under the narrowed `types` array. Correct fix.

### Next move
- **Merge** `somba/p1/u5` → `somba-phase1-foundations` (no-PR phase merge).
- **Batch 3 issued:** U8 (System domain + AuditService/FxService/I18nService),
  `tier: senior`, branch `somba/p1/u8` cut after the U5 merge. See
  `## Task assignment — batch 3` in the plan. Remaining after U8: U6, U7, U10.

---

## Build verification — batch 4 (U6 Auth domain)

**Verdict:** PASS — merge `somba/p1/u6` → `somba-phase1-foundations`.

**Plan adherence (§8):** auth.service.ts matches §8.1 contracts — argon2id
hashing (register/OTP/refresh-token), OTP 6-digit / TTL / max-attempts lockout
(`AUTH.OTP_EXPIRED` 410, `AUTH.OTP_MAX_ATTEMPTS` 429, `AUTH.OTP_INVALID` 400 with
attempt increment), rotating refresh (verify-by-scan + revoke-old + issue-new,
`AUTH.REFRESH_INVALID` 401), account-state gates (suspended 403 / banned 403 /
pending_verification 403), `devOtp` gated by `isProduction`. Controller wiring,
guards, throttle, and `@ZBody` validation per §8.2. tsc clean; 11 smoke flows
green (dev-reported). Spot-check confirms; no re-run needed.

**Deviation 1 — zod-param.decorator.ts `(schema)`→`(null)`:** ACCEPTED as
**Amendment A4**. Latent U5 bug: zod schemas expose `.transform()`, which Nest
detects as a pipe, so passing `schema` as the `createParamDecorator` data arg
broke every `@ZBody` route. `schema` is closure-captured for inline `safeParse`;
`null` is the correct data arg. Public contract unchanged. Canonical going
forward.

**Deviation 2 — root `/package.json` + `package-lock.json` residue:** REJECTED /
DISCARD. The `@types/express` dep is already correctly placed in
`apps/api/package.json` (line 34) via Amendment A3. The working-tree change is
redundant npm-install pollution (root dep duplication + multi-line JSON reformat
of `workspaces`/`engines` + 90 lines of lock churn) and is NOT on any branch.
Instruction to PM: `git checkout -- package.json package-lock.json` in the main
checkout before merge.

**Next:** batch 5 = bundle [U7, U10] on `somba/p1/u7-u10`, after U6 merge.

---

## Build verification — batch 5 (bundle [U7, U10])

**Date:** 2026-06-07 · **Branch:** `somba/p1/u7-u10` (HEAD `e2549d7`) ·
**Verdict:** FAIL — U10 test harness does not compile. Fix plan round 2 issued.

### What was verified
- **U7 account domain — PASS.** `account.service.ts` matches §9.1 exactly: all
  7 methods, error codes correct (`AUTH.EMAIL_TAKEN`/`AUTH.PHONE_TAKEN` 409,
  `ACCOUNT.MAX_ADDRESSES` 409, `ACCOUNT.ADDRESS_NOT_FOUND` 404), max-10 cap,
  default-reassignment on create+update, soft-delete, ownership checks
  (`addr.userId !== userId`), `zoneId: null` (P2/P3), hash stripped via
  `toPublicUser`. Controller routes + `@Roles` match §9.2. U7 ships unchanged.
- **`configureApp` extraction (main.ts) — PASS.** Clean extraction; identical
  middleware stack; `bootstrap()` delegates; matches §12 intent (tests exercise
  same pipes/interceptors/filters/guards).
- **Contracts deviation (`system.dto.ts`) — ACCEPTED/ratified.** Additive zod
  schemas; `z.infer` types structurally identical; auto-exported via existing
  `export *` barrel. Ruling recorded in Fix plan round 2.
- **i18n check — PASS** (developer reported EXIT 0; independent of Jest).

### Test suite (architect ran it — the gap the developer could not verify)
Clean worktree on `somba/p1/u7-u10`: `npm install` EXIT 0 →
`npx tsc -b packages/contracts` EXIT 0 → `npm test --workspace apps/api`:
```
Test Suites: 5 failed, 2 passed, 7 total
Tests:       8 passed, 8 total
TEST_EXIT=1
```
FAIL: roles.guard.spec, auth/system/account.contract.spec, idempotency.spec.
PASS: envelope.interceptor.spec, auth.service.spec.

Two root causes, both ts-jest compile errors (not assertion failures):
1. 23× TS2349 — `import * as request from 'supertest'` not callable under
   `esModuleInterop`; needs default import (4 files).
2. 3× TS2345 — `reflector.getAllAndOverride` mock typed `(key: string)` vs
   overload's `unknown` (roles.guard.spec, 3 blocks).

Acceptance criterion 9 (parity harness green in mock mode) NOT met. Exact
corrections in `plans/somba-phase1-foundations.md` → "Fix plan round 2".

### Next
Fix round 2 (U10 only, `tier: senior`) on the same branch. After green Jest
summary is pasted into the build note, re-verify, merge, then phase-level §0
check + QA handoff.

---

## Build verification — fix round 2 (bundle [U7, U10]) · re-run by architect

**Date:** 2026-06-08 · **Branch:** `somba/p1/u7-u10-fix2` (HEAD `5a4bf11`) ·
**Verdict: PASS.** Worktree `/tmp/fix2-worktree`, architect re-ran all gates
(prior round had a false "exit 0", so every gate was executed independently,
not trusted from the build note).

### Architect re-run (real exit codes, captured to file then asserted)
- `npx tsc -b packages/contracts apps/api` → **TSC_EXIT=0**.
- `npm test --workspace apps/api` → **JEST_EXIT=0** — `Test Suites: 7 passed,
  7 total` / `Tests: 32 passed, 32 total`. (Previously 5 failed/8 passed.)
  All five formerly-broken suites now green: roles.guard, idempotency,
  auth/system/account.contract.
- `node scripts/i18n-check.mjs` → **I18N_EXIT=0** — FR/EN parity OK across all
  6 namespaces; all 40 ErrorCodes covered in both locales.
- Dev boot `npm run dev --workspace apps/api` → **CLEAN_BOOT**: "Nest
  application successfully started"; MockStore loaded (users 7, seller_profiles
  1, sub_admin_permissions 2, all other entities present). The transient
  `EADDRINUSE :::3000` seen on the first attempt was a leftover process from a
  prior killed run, not a code defect — confirmed by clearing port 3000 and
  re-booting clean.
- Live endpoint probes (mock mode): `/health`→200 `{ok:true,data:{status:"ok",
  mode:"mock",...}}`; `/config`→200 `{ok:true,data:{mode:"mock",profile:
  "development",version:"0.1.0",supportedLocales:["fr","en"],...}}`;
  `/i18n/fr/errors`→200 localized FR; `/i18n/en/enums`→200 localized EN. All
  match the §0 envelope contract exactly.

### Spot-check — `git show caa7cb3` (guidance resolution adherence)
Matches the guidance resolution **exactly**:
- New side-effect-free `apps/api/src/app.setup.ts` exports `configureApp`
  (identical middleware stack: ZodValidationPipe → Envelope/Idempotency/Audit
  interceptors → AllExceptionsFilter → Jwt/Roles guards).
- `main.ts` retains `bootstrap()`/`app.listen()` and now imports
  `configureApp` from `./app.setup` (no longer the export site).
- `test/helpers/app-factory.ts` imports `configureApp` from
  `../../src/app.setup` (was `../../src/main`) — kills the side-effectful test
  import that was loading `bootstrap()` into the Jest process. Root cause
  resolved, not patched.
- Earlier commit `dc95283` correctly fixed the supertest default import + the
  reflector overload-typing in the test harness (the two compile errors from
  round 1).

### Phase-1 §0 acceptance check (from verified branch state)
| # | Criterion | Verdict |
|---|-----------|---------|
| 1 | `npm install` / workspaces resolve | **MET** — install clean in worktree; tsc -b resolves all packages. |
| 2 | API boots mock; `/health` + `/config` envelopes | **MET** — clean boot + live 200 probes match exact shape. |
| 3 | `packages/contracts` builds + exports DTOs/zod/ErrorCode/enums/i18n keys/paths | **MET** — tsc -b contracts EXIT 0; consumed by api + tests. |
| 4 | Repo + Integration factory bind mock from flag; live resolves stubs | **MET** — mock bound and booting; Sql/Real are `NOT_IMPLEMENTED` stubs (P10/P11) per design. |
| 5 | `/mock-data/*.json` loads into MockStore on boot w/ resolvers | **MET** — boot log shows all entities loaded (users 7, seller_profiles 1, etc.). |
| 6 | Auth E2E mock (register→OTP→login→refresh→logout→reset→first-pwd), state gate, JWT, RBAC | **MET** — auth.service + auth/account contract specs green; flow + state-gate + cross-user 404 + PublicUser-no-hash all asserted. |
| 7 | Envelope/idempotency/zod/all-exceptions/request-context/throttler wired + active | **MET** — envelope + idempotency specs green; filter/guard mappings verified batch 2; live 200 envelopes confirm. |
| 8 | i18n base `/locales/{fr,en}`, enums.json, errors.json; `/i18n/:locale/:ns` | **MET** — live i18n endpoints return localized JSON FR+EN. |
| 9 | Parity harness runs (mock+live matrix); Phase-1 endpoints pass mock; live `skip`+TODO | **MET (designed-partial)** — Jest+supertest harness green in mock (32/32); live matrix `skip` with P10 TODO **as designed** per criterion-9 wording (Sql repos are stubs in P1). |
| 10 | i18n completeness all Phase-1 namespaces | **MET** — i18n-check EXIT 0, FR/EN parity + 40/40 ErrorCodes both locales. |

**Tally: 9/10 fully met + criterion 9 designed-partial (live-matrix skip is
per-spec, not a gap).** No deviations outstanding. Amendments A3/A4 already
ratified in prior rounds; the round-2 `app.setup.ts` extraction is canonical.

### Merge instruction to PM (no-PR phase merges — SCRATCH)
Execute the chain, fast-forward/no-ff per repo convention:
1. `somba/p1/u7-u10-fix2` → `somba/p1/u7-u10`
2. `somba/p1/u7-u10` → `somba-phase1-foundations`
Then remove the verification worktree: `git worktree remove /tmp/fix2-worktree
--force` from the main repo. Discard the stray `package-lock.json` working-tree
churn in the worktree (not part of the fix; do **not** carry it into the merge).

### Next — Phase-1 → QA
Plan + this review set to **READY_FOR_QA**, `qa_cadence: per_module` (Phase 1 is
a complete foundational module). QA brief handed to PM below.

---

## QA verdict — Phase 1

**Verdict:** QA_REPORTED
**Build round reviewed:** initial (HEAD `750427d`, branch `somba-phase1-foundations`, all U1–U10 merged)
**Date:** 2026-06-08

### How it was verified
Every gate run independently (not trusted from build notes):
- `npx tsc -b packages/contracts apps/api` → **EXIT 0**.
- `npm test --workspace apps/api` → **7 suites / 32 tests passed, EXIT 0**.
- `npm run test:parity --workspace apps/api` → **5 passed / 2 skipped (live data suites), EXIT 0** — live matrix skip is by design (P10 TODO).
- `node scripts/i18n-check.mjs` → **EXIT 0** — FR/EN parity across all 6 namespaces; 40/40 ErrorCodes covered both locales.
- Booted `apps/api/dist/main.js` in **mock**, **production-profile**, and **live** modes and exercised every Phase-1 flow live via `curl` (not just the suite).
- MOCK_PERSIST=false throughout; verified `mock-data/` + `locales/` untouched (`git status` clean); all API processes killed.
- Disk at 96% — output capture worked via `/tmp` redirects; no environment-induced failures.

### Per-criterion result (§0)
| # | Criterion | Result |
|---|-----------|--------|
| 1 | npm install / workspaces resolve | **PASS** — tsc -b resolves all packages clean. |
| 2 | API boots mock; `/health` + `/config` envelopes | **PASS (with caveat F1)** — boot clean; `/health` `{ok:true,data:{status:"ok",mode:"mock",...}}`, `/config` `{mode:"mock",profile,version,supportedLocales:["fr","en"],currencyDisplay:["USD","CDF"],fxRate:2750}`. Caveat: `/health` is throttled to 5 req/min (F1). |
| 3 | contracts builds + exports | **PASS** — consumed by api + tests; tsc clean. |
| 4 | Repo + Integration factory bind mock from flag; live resolves stubs | **PASS** — live boot resolves Sql/Real `NOT_IMPLEMENTED` stubs (data endpoints → INTERNAL 500, `/health` 200). Factory wiring is real. |
| 5 | `/mock-data/*.json` loads into MockStore on boot | **PASS** — users 7, seller_profiles 1, sub_admin_permissions 2, platform_settings 10, fx_rates 1, all deferred tables `[]`. |
| 6 | Auth E2E mock + state gate + JWT + RBAC | **PASS (with gaps F4/F5)** — register→otp→tokens, login, refresh rotation, old-refresh & post-logout refresh rejected (REFRESH_INVALID 401), first-password gate (rider 200 / buyer 409), pending-verification 403, wrong-pwd 401, email-taken 409 all verified live. Gaps: suspended/banned not live-exercisable (no seed, F5); OTP_MAX_ATTEMPTS unreachable live due to throttler (F4, F1). |
| 7 | Envelope/idempotency/zod/all-exceptions/request-context/throttler wired + active | **PARTIAL — throttler mis-scoped (F1, CRITICAL).** Envelope, zod (422 VALIDATION.FAILED + field map), all-exceptions (INTERNAL/NOT_FOUND/REFRESH_INVALID/RBAC.FORBIDDEN/RATE_LIMITED), request-context (requestId on every failure), idempotency (unit test) all verified. Throttler is active but globally mis-scoped. |
| 8 | i18n base + `/i18n/:locale/:namespace` | **PASS** — FR/EN catalogues returned; bad locale + bad namespace → 404. |
| 9 | Parity harness runs (mock+live); mock green; live skip+TODO | **PASS (designed-partial)** — mock 32/32 green; live data suites skip with P10 TODO as specified. |
| 10 | i18n completeness all P1 namespaces | **PASS** — i18n-check EXIT 0. |

**Tally: 8/10 clean, 2 criteria (2, 7) impaired by the throttler defect F1; criterion 6 has two designed/seed gaps (F4, F5).**

### Per-flow result (live curl)
- register (buyer email + phone) → devOtp returned (non-prod) — **PASS**
- otp verify (correct) → tokens; (wrong) → OTP_INVALID 400 w/ attempt increment — **PASS**
- login (valid) → tokens; (wrong pwd) → INVALID_CREDENTIALS 401 — **PASS**
- /me → PublicUser, **no passwordHash** — **PASS**
- refresh rotation; old-refresh reuse → REFRESH_INVALID 401 — **PASS**
- logout → {ok:true}; refresh-after-logout → REFRESH_INVALID 401 — **PASS**
- forgot (existing) → sent:true+devOtp; (non-existent) → sent:true, no devOtp, no enumeration — **PASS**
- first-password (rider mustSetPassword=true) → 200; (buyer false) → MUST_SET_PASSWORD 409 — **PASS**
- account-state gate: pending_verification → 403 PENDING_VERIFICATION — **PASS**; suspended/banned → **NOT EXERCISABLE** (no seed, F5)
- /me/language → 200 — **PASS**
- /me/addresses: list, create, default reassignment (old default→false), zoneId:null — **PASS**; not-owned/nonexistent PUT → ACCOUNT.ADDRESS_NOT_FOUND 404 — **PASS**; max-cap (10) → **NOT EXERCISABLE live** (throttler trips first, F1)
- /health, /config, /i18n/{fr,en}/{ns} + 404s — **PASS**
- error envelope + requestId on every failure path — **PASS**
- throttler buckets — **active but MIS-SCOPED (F1)**
- idempotency interceptor — **PASS (unit; no src @Idempotent route in P1 per §7.6)**
- RBAC role/capability guard — **PASS (roles.guard.spec; account @Roles enforced live; no @Capabilities src route in P1)**
- devOtp absent when APP_PROFILE=production — **PASS** (register + forgot both omit devOtp; /config profile=production)
- DI mode-switch (live → Sql stub NOT_IMPLEMENTED → INTERNAL) — **PASS**

### Findings (all severities)

1. **[CRITICAL] Throttler globally mis-scoped — every route silently capped at 5 req/min by the `otp` bucket.**
   - **Where:** `apps/api/src/common/throttler.config.ts`, `apps/api/src/common/common.module.ts:40-44` (global `APP_GUARD: ThrottlerGuard`), interacts with `apps/api/src/domains/auth/auth.controller.ts` `@Throttle` decorators.
   - **What it does today:** `ThrottlerModule.forRoot([{default,120},{auth,10},{otp,5}])` registers three **named** throttlers. In `@nestjs/throttler` v6, ALL named throttlers apply to EVERY route unless explicitly skipped. There is no `@SkipThrottle` anywhere in the codebase. A per-route `@Throttle({ auth: {limit:10} })` overrides only the *auth* bucket on that route — the `otp` (5/min) and `default` (120/min) buckets still apply. Result: the strictest bucket (`otp`=5/min) governs **every** route in the app.
   - **Why it fails:** Verified live — `GET /health` returns `429 RATE_LIMITED` after the 5th request in a minute; `POST /auth/login` 429s after 5 requests (its documented limit is 10/min, so the auth bucket is unreachable). This breaks acceptance criterion 7 ("throttler buckets demonstrably active" — they are active but NOT as designed) and degrades criterion 2 (`/health` is a liveness/monitoring probe and must not be rate-limited at 5/min; load balancers and uptime checks will flap). It also makes the §1/§7.11 design (default 120, auth 10, otp 5 as *independent opt-in* buckets) false.
   - **Root cause:** Misunderstanding of `@nestjs/throttler` v6 multi-throttler semantics: named buckets are opt-OUT (apply everywhere) not opt-IN. The plan (§7.11) and the developer both assumed `@Throttle({bucket})` scopes a route to only that bucket; it does not.
   - **Recommended fix (for the architect):** Make the strict buckets opt-in. Cleanest options: (a) keep only `default` (120/min) registered globally and apply `auth`/`otp` as route-level throttlers that *replace* rather than stack — in v6 this means adding `@SkipThrottle({ default: true, otp: true })` alongside `@Throttle({ auth: {...} })` on auth routes, and `@SkipThrottle({ default: true, auth: true })` + `@Throttle({ otp: {...} })` on otp routes, and `@SkipThrottle({ auth: true, otp: true })` on every non-auth route (verbose, error-prone); OR (b) **preferred** — register only the `default` bucket globally, drop `auth`/`otp` from the global config, and implement a small custom guard or use two additional explicitly-named `@Throttle` configs that are *only* referenced where wanted, ensuring non-decorated routes see only `default`. Architect should decide the canonical pattern (this needs a design decision, not a one-line point-fix) and add a regression test asserting `GET /health` survives ≥100 calls/min while `POST /auth/login` 429s at >10/min and an otp route 429s at >5/min.

2. **[MINOR] OTP `AUTH.OTP_MAX_ATTEMPTS` (429) path is unreachable via the live API.**
   - **Where:** `apps/api/src/domains/auth/auth.service.ts` (verifyOtp max-attempts logic) vs `@Throttle({otp:{limit:5}})` on `/auth/otp/verify`.
   - **What:** OTP max-attempts is 5 (`OTP_MAX_ATTEMPTS`), and the otp throttler is also 5/min. The throttler (`RATE_LIMITED` 429) trips on the same request count as max-attempts, so a client always hits `RATE_LIMITED` before the service can return `AUTH.OTP_MAX_ATTEMPTS`. The code path exists and is unit-tested at the service layer (`auth.service.spec`), so the contract is satisfied; only the live ordering is shadowed.
   - **Root cause:** OTP throttle limit (5) == OTP max-attempts (5); whichever fires first wins, and the throttler is upstream. Tightly coupled to F1.
   - **Recommended fix (for the architect):** After F1 is fixed (so otp bucket no longer shadows everything), consider setting the otp throttle limit slightly above `OTP_MAX_ATTEMPTS` (e.g. 8–10/min) so the domain-specific `AUTH.OTP_MAX_ATTEMPTS` surfaces before the generic `RATE_LIMITED`. Low impact — both are correct protections; this is about returning the more specific error code. Architect may defer to P2.

3. **[MINOR] No suspended/banned seed user — two account-state error paths cannot be exercised live or by contract test.**
   - **Where:** `mock-data/users.json` (7 seed users: all `active` except `usr_buyer2` `pending_verification`).
   - **What:** The login/guard account-state gates for `AUTH.ACCOUNT_SUSPENDED` (403) and `AUTH.ACCOUNT_BANNED` (403) have no seed fixture to trigger them. Plan verification §14.3 and batch-4 §4 call for "login as a suspended seed user," but no such seed exists. The code paths are present (verified in batch-2 guard review + auth.service unit logic) and `pending_verification` IS exercised live, but suspended/banned are only ever reachable by mutating a user at runtime.
   - **Root cause:** Seed table §5.2 defines no suspended/banned row.
   - **Recommended fix (for the architect):** Add two seed users (e.g. `usr_suspended1` status `suspended` with `suspensionReason`, `usr_banned1` status `banned`) to `mock-data/users.json`, and add `auth.contract.spec` assertions that login as each → 403 with the correct code. Cheap, raises live coverage of criterion 6. Architect decides whether to fold into Phase 1 or defer (the guard logic itself is already proven).

4. **[NIT] i18n path resolution uses a fixed `../../../../` relative depth from `__dirname`.**
   - **Where:** `apps/api/src/shared-services/i18n.service.ts:26` (`path.resolve(__dirname, '..','..','..','..')`).
   - **What:** Repo-root resolution assumes a fixed 4-level depth for both `src` (ts-node) and `dist` (nest build) layouts. It works today (verified — `/i18n/fr/errors` returns localized JSON in dist mode), and it mirrors the MockStore strategy the plan mandated reusing. But it is brittle to any future change in build output nesting or to running from a different cwd/container layout.
   - **Root cause:** Path-relative root resolution rather than an env-anchored root (`SEED_FROM`-style) for the locales dir.
   - **Recommended fix (for the architect):** Optionally anchor the locales directory to a config value (parallel to `SEED_FROM`) or a single shared `resolveRepoRoot()` util used by both MockStore and I18nService, so the depth assumption lives in one place. Defer-able; no current defect.

### Acceptance criteria checklist
- [x] 1 — workspaces resolve / tsc clean
- [~] 2 — API boots mock; /health + /config envelopes correct **but /health is rate-limited at 5/min (F1)**
- [x] 3 — contracts build + export
- [x] 4 — DI factory binds mock; live resolves stubs
- [x] 5 — mock-data loads into MockStore
- [~] 6 — auth E2E + JWT + RBAC met; **suspended/banned not seed-exercisable (F3), OTP_MAX_ATTEMPTS live-shadowed (F2)** — code paths proven via unit tests
- [~] 7 — envelope/idempotency/zod/filter/context wired & active; **throttler active but mis-scoped (F1)**
- [x] 8 — i18n base + endpoint
- [x] 9 — parity harness (mock green, live skip+TODO)
- [x] 10 — i18n completeness

**Final verdict: QA_REPORTED** — 1 CRITICAL (throttler mis-scoping breaks /health and the documented auth limit), 0 MAJOR, 2 MINOR, 1 NIT. The CRITICAL needs an architect design decision on the throttler scoping pattern (not a developer point-fix). Everything else in the foundation is solid: contracts, DI dual-mode, auth flows, envelope/error handling, i18n, and the test harness are all verified working.
