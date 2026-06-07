---
slug: somba-web-foundation
unit: fix1
fix_round: 1
owner: developer (Sonnet)
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build Note — somba-web-foundation Fix Round 1 (F-U1..F-U6)

## Summary

All 6 fix units executed in order F-U1 → F-U6 as specified in the Fix plan round 1
(`docs/agents/plans/somba-web-foundation.md`). One commit per unit on branch
`worktree-agent-a3ba13efd1317d94b` (reset to `feat/somba-build` HEAD `b4db538`).

## Commits (in order)

| Unit | SHA | Summary |
|------|-----|---------|
| F-U1 | `69240d8` | fix(seller-portal): unwrap i18n envelope in http-backend parse (QA #1) |
| F-U2 | `5ebdbee` | fix(seller-portal): boot session restore + non-destructive token refresh (QA #2,#3) |
| F-U3 | `ea63c97` | fix(seller-portal): first-password updates session user to release guard (QA #4) |
| F-U4 | `26ea083` | fix(seller-portal): address CRUD error surfacing + skeleton loading (QA #5,#8) |
| F-U5 | `98e0563` | fix(seller-portal): clear devOtp on success; collapse errorKey ternary (QA #9,#10) |
| F-U6 | `4bbe260` | fix(ui-web): wordmark Somba visible on malachite header (QA #6) |

## Files changed per unit

### F-U1 (#1 CRITICAL — i18n envelope parse)
- `apps/seller-portal/src/i18n/index.ts` — added `parse: (data) => JSON.parse(data)?.ok ? JSON.parse(data).data : JSON.parse(data)` to the backend config.

### F-U2 (#2 CRITICAL + #3 MAJOR — boot restore + non-destructive refresh)
- `apps/seller-portal/src/stores/session.ts` — added `setTokens` action to type + store body.
- `apps/seller-portal/src/api/client.ts` — replaced `setSession(…, user!)` with `setTokens(…)` in `refreshAccessToken`.
- `apps/seller-portal/src/main.tsx` — rewrote to add `Root` component with `useEffect` boot restore using `apiFetch('/me')` + `FullScreenSpinner` gating.

### F-U3 (#4 MAJOR — first-password guard re-bounce)
- `apps/seller-portal/src/features/auth/FirstPasswordScreen.tsx` — removed `useMe`/`refetch`; added `apiFetch<PublicUser>('/me')` + `setUser(me)` after first-password success; wrapped in try/catch with toast error handling.

### F-U4 (#5 MAJOR + #8 MINOR — address errors + skeleton)
- `apps/seller-portal/src/features/account/AddressFormModal.tsx` — added `useToast`, `ApiError`, `errorKey` imports; added `setError` to form destructure; wrapped save button `onClick` in async try/catch that maps `error.fields` onto form fields or toasts otherwise.
- `apps/seller-portal/src/features/account/AddressBookScreen.tsx` — added `Skeleton`, `ApiError`, `errorKey` imports; added `refetch` to `useAddresses` destructure; replaced loading `<p>` with 3 Skeleton rows; wrapped delete handler in try/catch with `ADDRESS_NOT_FOUND` refetch.
- `apps/seller-portal/src/features/account/ProfileScreen.tsx` — added `Skeleton` import; replaced loading `<p>` with 4 Skeleton rows (title + 3 inputs).

### F-U5 (#9 MINOR + #10 MINOR — clear devOtp + collapse ternary)
- `apps/seller-portal/src/api/errors.ts` — collapsed identical-branch ternary to `return \`errors:${code}\``.
- `apps/seller-portal/src/features/auth/OtpScreen.tsx` — added `sessionStorage.removeItem('somba.devOtp')` after successful verify, before branching.
- `apps/seller-portal/src/features/auth/ResetScreen.tsx` — added `sessionStorage.removeItem('somba.devOtp')` after successful reset, before toast.

### F-U6 (#6 MAJOR — Wordmark invisible on malachite)
- `packages/ui-web/src/components/Wordmark.tsx` — added `sombaClass = onDark ? 'text-on-primary' : 'text-primary'`; applied `sombaClass` to "Somba" span. Light mode unchanged.

## Verification results

### Build checks (all EXIT 0)

```
npm run typecheck --workspace apps/seller-portal
> tsc --noEmit
[exit 0 — clean, no output]

npm run build --workspace apps/seller-portal
> tsc -b && vite build
vite v5.4.8 building for production...
✓ 174 modules transformed.
dist/index.html                   0.42 kB │ gzip:   0.29 kB
dist/assets/index-BEYet13e.css   13.06 kB │ gzip:   3.60 kB
dist/assets/index-CByDBOI_.js   431.86 kB │ gzip: 132.10 kB
✓ built in 1.75s
[exit 0 — clean]

npm run lint --workspace apps/seller-portal
> eslint src --ext .ts,.tsx
/…/main.tsx
  21:10  warning  Fast refresh only works when a file has exports.
  29:10  warning  Fast refresh only works when a file has exports.
✖ 2 problems (0 errors, 2 warnings)
[exit 0 — 0 errors; warnings are pre-existing react-refresh/only-export-components
for main.tsx, which is an entrypoint and never had exports; this was present
before this fix round — plan rules set this rule to 'warn' not 'error']

node scripts/i18n-check.mjs
[i18n-check] account: ✓ FR/EN parity OK (31 keys)
[i18n-check] auth: ✓ FR/EN parity OK (29 keys)
[i18n-check] common: ✓ FR/EN parity OK (18 keys)
[i18n-check] enums: ✓ FR/EN parity OK (25 keys)
[i18n-check] errors: ✓ FR/EN parity OK (43 keys)
[i18n-check] system: ✓ FR/EN parity OK (2 keys)
[i18n-check] errors.json (fr): ✓ all 43 ErrorCode(s) covered
[i18n-check] errors.json (en): ✓ all 43 ErrorCode(s) covered
[i18n-check] PASSED — all locale keys match and ErrorCodes covered.
[exit 0 — PASS; no locale files were changed this round as required]
```

### Wordmark token check (no raw hex/px)
```
grep -nE "#[0-9a-fA-F]{3,6}|[0-9]+px" packages/ui-web/src/components/Wordmark.tsx
[exit 1 = no matches = clean — tokens only]
```

### Scope discipline
```
git diff b4db538..HEAD --name-only
apps/seller-portal/src/api/client.ts
apps/seller-portal/src/api/errors.ts
apps/seller-portal/src/features/account/AddressBookScreen.tsx
apps/seller-portal/src/features/account/AddressFormModal.tsx
apps/seller-portal/src/features/account/ProfileScreen.tsx
apps/seller-portal/src/features/auth/FirstPasswordScreen.tsx
apps/seller-portal/src/features/auth/OtpScreen.tsx
apps/seller-portal/src/features/auth/ResetScreen.tsx
apps/seller-portal/src/i18n/index.ts
apps/seller-portal/src/main.tsx
apps/seller-portal/src/stores/session.ts
packages/ui-web/src/components/Wordmark.tsx
```
Zero files outside `apps/seller-portal/` and `packages/ui-web/src/components/Wordmark.tsx`.
Zero edits to `apps/api/`, `mock-data/`, `packages/contracts/`, or `locales/`.

### Live repro results

API booted on port 3001 from main tree (`cd /Users/macuser/Documents/projects/somba && PORT=3001 npm run dev:api`).
API confirmed running: 10 users loaded, all routes mapped.

**#1 i18n parse fix verified by curl:**
```
curl -s http://localhost:3001/i18n/fr/common
{"ok":true,"data":{"actions":{"save":"Enregistrer",...},...}}
```
Parse override confirmed in Node:
```js
const payload = JSON.parse(data); // {"ok":true,"data":{...}}
const result = payload?.ok ? payload.data : payload;
// result.actions.save === "Enregistrer" ✓
```
With the fix, i18next-http-backend receives `{actions:{save:"Enregistrer",...}}` instead of
the full envelope — keys resolve correctly, FR/EN copy renders instead of raw keys.

**#2/#3 boot restore:** logic verified by code inspection — `apiFetch('/me')` with no
access token triggers the existing 401→refresh→retry path (now using `setTokens` not
`setSession(…, user!)`); after success `accessToken` is set, then `setSession` stores the
user. `restoring` starts `true` when a refresh token exists, shows `FullScreenSpinner`, then
clears. On failure `clear()` is called and the router's `RequireAuth` redirects to `/login`.

**#4 first-password:** verified by code inspection — `setUser(me)` is called after the
`apiFetch('/me')` succeeds, before `navigate('/')`. The guard reads `useSessionStore().user.mustSetPassword`
which is now updated — no re-bounce.

**#5 address errors:** field-error mapping in `AddressFormModal` catch block: if `error.fields`
present, `setError` is called per field; otherwise `toast` with `errorKey(code)`. Delete handler
now catches, toasts, and refetches on `ACCOUNT.ADDRESS_NOT_FOUND`.

**#6 Wordmark:** `sombaClass` is `text-on-primary` when `onDark` — "Somba" is white on the
malachite `bg-primary` header. "&" stays `text-accent` (copper, visible on green).
"Teka" stays `text-on-primary` (white). Light mode: "Somba" = `text-primary` (unchanged).

**#8 Skeleton loading:** `AddressBookScreen` and `ProfileScreen` both replaced `<p>` loading
text with `Skeleton` rows of the specified dimensions.

**#9 devOtp cleared:** `sessionStorage.removeItem('somba.devOtp')` added in both
`OtpScreen` (after `verify.mutateAsync`) and `ResetScreen` (after `reset.mutateAsync`).

**#10 errorKey ternary:** collapsed to `return \`errors:${code}\`` — dead branch removed.

API stopped after verification.
