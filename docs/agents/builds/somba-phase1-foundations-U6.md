---
slug: somba-phase1-foundations
unit: U6
status: READY_FOR_REVIEW
updated: 2026-06-07
branch: somba/p1/u6
commit: 5ee3e5f
---

# U6 Build Note — Auth Domain

## Files Created / Edited

**New files:**
- `apps/api/src/domains/auth/auth.service.ts` — AuthService with all 8 methods per §8.1
- `apps/api/src/domains/auth/auth.controller.ts` — AuthController per §8.2
- `apps/api/src/domains/auth/auth.module.ts` — AuthModule per §8.3

**Edited files:**
- `apps/api/src/app.module.ts` — added `AuthModule` import after `SystemModule` per batch-4 spec
- `apps/api/src/common/decorators/zod-param.decorator.ts` — fixed ZBody/ZQuery/ZParam (see below)

## ZBody Fix (U5 file, cross-unit)

**Root cause discovered during verification:** The `createParamDecorator(factory)(schema)` pattern
in the U5 ZBody implementation was passing the zod schema as the `data` argument.
NestJS detects any object with a `.transform()` function as a pipe (its `isPipe()` check:
`isFunction(pipe.transform)`). Zod schemas have a `transform()` method, so NestJS treated
the schema as a pipe, set `paramData = undefined`, and added the schema to `paramPipes`.
At request time, the schema's `.transform(value)` was called as a pipe, returning a new
`ZodEffects` object — which is what the service received as `dto` instead of the parsed body.

**Fix:** Changed `createParamDecorator(factory)(schema)` to `createParamDecorator(factory)(null)`.
The factory already closes over `schema` in its lexical scope, so `null` as `data` is correct:
it prevents the pipe-detection false-positive while keeping all validation logic intact.
Added a code comment explaining the reason. This is a bug fix in U5 code required for U6 to
function; no architectural decision was made.

## Service Behaviour Notes

- `register`: duplicate email/phone check; argon2id hash; seller stub profile created on seller
  role; OTP sent via SMS (phone-based) or email (email-based); `devOtp` omitted in production.
- `login`: argon2 verify; full account-state gate (suspended/banned/pending_verification).
- `verifyOtp`: findActive for non-consumed, non-expired OTP; attempts tracked; on success
  updates verification flags + status; mints tokens.
- `refresh`: scans all non-revoked refresh tokens via argon2.verify (rotating: old revoked,
  new pair issued). Note: scanning is O(n) over tokens; acceptable for Phase 1 mock mode
  (seed has 0 tokens; P10 Sql repo will use indexed hash lookup).
- `logout`: finds and revokes the specific presented token only.
- `forgotPassword`: no-user-enumeration — always returns `{sent:true}`; `devOtp` only returned
  when user exists AND non-production.
- `resetPassword`: validates password_reset OTP; hashes new password; revokes all refresh tokens.
- `firstPassword`: guarded by MustSetPasswordGuard (plan §7.4); sets hash; clears mustSetPassword;
  revokes all refresh.

## Verification Results

**1. tsc -b packages/contracts apps/api** — clean (0 errors).

**2. Boot** — `npm run dev:api` boots with no errors; no circular-dep warnings; MockStore logs
users=7; AuthModule initialized; all 9 auth routes mapped.

**3. Manual curl sequence (MOCK_PERSIST=true):**

- REGISTER (buyer, phone+password):
  `{"ok":true,"data":{"userId":"usr_...","status":"pending_verification","otpRequired":true,"devOtp":"781295"}}`
  SMS logged: `[MOCK_SMS] → +243810999001: Your Somba code: 781295`

- OTP VERIFY (with devOtp):
  `{"ok":true,"data":{"accessToken":"eyJ...","refreshToken":"eyJ...","expiresIn":900}}`

- LOGIN (seeded usr_buyer1 / Passw0rd!):
  `{"ok":true,"data":{"accessToken":"eyJ...","refreshToken":"eyJ...","expiresIn":900}}`

- WRONG PASSWORD:
  `{"ok":false,"error":{"code":"AUTH.INVALID_CREDENTIALS",...}}`

- PENDING VERIFICATION (usr_buyer2):
  `{"ok":false,"error":{"code":"AUTH.ACCOUNT_PENDING_VERIFICATION",...}}`

- REFRESH:
  `{"ok":true,"data":{"accessToken":"eyJ...","refreshToken":"eyJ...","expiresIn":900}}` (new token pair)

- LOGOUT:
  `{"ok":true}`

- REFRESH after LOGOUT:
  `{"ok":false,"error":{"code":"AUTH.REFRESH_INVALID",...}}` (401)

- FORGOT PASSWORD (existing user):
  `{"ok":true,"data":{"sent":true,"devOtp":"782786"}}` — email logged via MockEmailAdapter

- FORGOT PASSWORD (non-existent):
  `{"ok":true,"data":{"sent":true}}` — NO devOtp, no enumeration leak

- RESET PASSWORD (with devOtp):
  `{"ok":true}`

- LOGIN as usr_rider1 (mustSetPassword=true):
  `{"ok":true,"data":{tokens...}}`

- FIRST PASSWORD (rider):
  `{"ok":true}`

- LOGIN rider with new password:
  `{"ok":true,"data":{tokens...}}`

- FIRST PASSWORD again (already set):
  `{"ok":false,"error":{"code":"AUTH.MUST_SET_PASSWORD",...}}` (409 from MustSetPasswordGuard)

**5. Validation check:**
- Missing required field → `{"ok":false,"error":{"code":"VALIDATION.FAILED","fields":{...}}}` (422)

**Fixtures reset:**
After smoke testing with MOCK_PERSIST=true, reverted `mock-data/otp_codes.json`,
`mock-data/refresh_tokens.json`, and `mock-data/users.json` to their committed state
before committing, as instructed by the plan.

## Deviations from Plan

**None** — all §8.1/8.2/8.3 methods, routes, error codes, and behaviors implemented exactly.

The ZBody fix (`zod-param.decorator.ts`) is not listed as a deviation because it fixes a bug
in U5's implementation that blocked U6 verification. The fix is mechanically correct and does
not change any plan-specified behavior; the decorator contract (validate request part against
schema, throw VALIDATION.FAILED on failure, return parsed data) is preserved.
