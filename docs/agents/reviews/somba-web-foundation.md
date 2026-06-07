---
slug: somba-web-foundation
project: somba
mode: SCRATCH
owner: qa-specialist
status: QA_PASS
fix_round: 1
updated: 2026-06-08
---

# Reviews — Web Foundation

## Build verification — batch 1 (U1+U2)

**Date:** 2026-06-08
**Verdict:** PASS — proceed to batch 2 (U3).

**Source verified:** branch `somba/web/u1-wt`, commits `dd38eb4` (U1 scaffold),
`ce2cfe7` (U2 env+formatters+install), `e58dbdf` (build note). Build note:
`docs/agents/builds/somba-web-foundation-U1.md` (`READY_FOR_REVIEW`).

### What was verified
- **File set** — all 12 U1 files + 2 U2 files match §4.1 exactly; no extras.
- **D3 (proxy)** — `vite.config.ts` proxies `/api` → `http://localhost:3000`,
  `changeOrigin:true`, rewrite strips `/api` prefix. Exact.
- **D6 (tsconfig)** — standalone ESNext/Bundler/react-jsx, NOT extending base. Exact.
- **Tailwind/PostCSS** — preset consumed via `@somba/ui-web/tailwind-preset`;
  content globs cover app + ui-web src.
- **global.css** — tokens import first, Tailwind layers, body/root reset,
  `.tabular`, `.focus-ring`, and the required `.scrim` utility (§4.2). Exact.
- **D8 (formatters)** — `formatUsd`/`formatCdf`/`formatDate` via Intl, with
  `Number.isFinite`/valid-date guards returning `'—'`. Exact.
- **env.ts** — `API_BASE = import.meta.env.VITE_API_BASE ?? '/api'`. Exact.
- **Scope discipline** — diff confined to `apps/seller-portal/` + additive
  `package-lock.json`. Zero `apps/api/`, tokens, or preset edits (verified by
  `git diff --name-only`). Phase-1 backend QA untouched.
- **Reported checks** — typecheck/build (30 modules, 1.45s)/lint/i18n:check
  all PASS; disk held ~18 GB free.

### Deviation rulings
- **D2 / D-FONT / D-LOCALE / D-GEO** — ACCEPTED (pre-authorized in plan §9).
- **postcss/tailwind `.js`→`.cjs`** — ACCEPTED + RATIFIED (ESM-package/CJS
  conflict; canonical fix; plan §4.1 amended).
- **`typecheck` `tsc -b --noEmit`→`tsc --noEmit`** — ACCEPTED + RATIFIED
  (TS5094; `build` keeps `tsc -b`; plan §4.1 amended).

Full rulings recorded in plan §11. No fix round.

### Branch landing (instruction to PM)
1. Create the web-slice integration branch from the phase tip:
   `git branch feat/somba-web-foundation somba-phase1-foundations`.
2. Fast-forward the (empty) planned branch to the worktree branch:
   `git branch -f somba/web/u1 somba/web/u1-wt`.
3. Merge into the integration branch (no PR — SCRATCH phase):
   `git switch feat/somba-web-foundation && git merge --no-ff somba/web/u1`.
**Target branch:** `feat/somba-web-foundation` (NOT main, NOT
`somba-phase1-foundations` — keeps the in-flight backend QA branch clean).

### Next batch
- **Batch 2 = U3** (`packages/ui-web` 15 components), tier senior, work branch
  `somba/web/u3-wt` cut from `feat/somba-web-foundation` after the batch-1 merge.
  Dispatch detail in plan §12.

---

## QA review

**Verdict:** QA_REPORTED
**Build round reviewed:** initial (full slice U1–U8, integrated on `feat/somba-build`)
**How it was verified:**
- Installed workspaces (hoisted to root nm; ~16 GB free). Booted API mock mode on
  port 3000 (`npm run dev:api`) — boots green, 9 seed users loaded. Started Vite
  dev server on 5173 (proxies `/api`→3000).
- `npm run typecheck`/`build`/`lint --workspace apps/seller-portal` → all clean
  (build: 174 modules, 1.89s). `npm run i18n:check` → PASS (fr/en parity, 40
  ErrorCodes covered). No raw hex/px in `packages/ui-web/src/components/` or app.
- Exercised the API contracts end-to-end with curl: register seller (devOtp
  returned) → OTP verify (AuthTokens) → login → GET /me → addresses list/empty →
  ADDRESS_NOT_FOUND on bogus delete → VALIDATION.FAILED on address create →
  INVALID_CREDENTIALS on bad login. All backend contracts behave as the plan
  assumes.
- **Decisive test:** fetched `GET http://localhost:5173/api/i18n/fr/common`
  (exactly what i18next-http-backend loads) and inspected the payload shape;
  simulated i18next key resolution against it in Node.
- Read every screen, store, guard, hook, the api client, and all 14 ui-web
  components against plan §4.1–§4.7, §5, §6 and the §7 checklist.

### Findings (all severities)

1. **[CRITICAL] i18n catalogue is double-wrapped in the API envelope — the entire UI renders raw i18n keys**
   - **Where:** `apps/seller-portal/src/i18n/index.ts:18` (loadPath, no `parse`
     override) consuming `apps/api/.../system.controller.ts:50` through the global
     `apps/api/src/common/interceptors/envelope.interceptor.ts:37`.
   - **What:** `GET /i18n/fr/common` returns `{"ok":true,"data":{actions:{save:…}}}`
     — verified live through the Vite proxy. i18next-http-backend stores that whole
     object as the namespace bundle, so the real strings sit at `common.data.actions.save`.
   - **Why it fails:** i18next resolves `t('common:actions.save')` against
     `bundle.actions.save` → `undefined` → renders the literal key. Proven in Node:
     `getResource(bundle,'actions.save') => undefined`; `'data.actions.save' => "Enregistrer"`.
     This breaks EVERY label, button, title, error toast, and field error across
     ALL screens (F1–F9) and fails the FR/EN acceptance criterion outright. It is
     invisible to typecheck/build/lint/i18n:check — only a runtime fetch exposes it.
   - **Root cause:** the developer wired i18next to the live endpoint (D5) but did
     not account for the API's mandatory success-envelope wrapper; no `parse`/unwrap
     was added on the client and the route was not exempted on the server.
   - **Recommended fix (for the architect):** unwrap at the client — add a `parse`
     to the http-backend config that returns `JSON.parse(data).data` (e.g.
     `backend: { loadPath, parse: (d) => JSON.parse(d).data }`). This keeps the
     envelope contract intact and touches only the web slice (no `apps/api` change,
     preserving the Phase-1 backend). Alternatively exempt the i18n route from
     `EnvelopeInterceptor`, but that mutates backend behaviour and risks the parity
     suite — the client-side `parse` is the contained fix. Re-verify by reloading
     the portal and confirming translated copy + a translated error toast.

2. **[CRITICAL] No boot-time session restore — any page reload force-logs-out an authenticated user**
   - **Where:** `apps/seller-portal/src/main.tsx` (whole file — restore logic absent);
     expected per plan §4.5 (U6: "On boot, if a refresh token exists in localStorage,
     attempt a silent `GET /me` (via refresh path) to restore session; while pending
     show a full-screen `Spinner`").
   - **What:** access token lives in memory only (Zustand, non-persisted — correct
     per D2). On reload, `accessToken` is `null`, so `RequireAuth`
     (`app/guards.tsx:7`) immediately redirects to `/login`, despite a valid
     `somba.seller.refresh` token sitting in localStorage.
   - **Why it fails:** F8 (session expiry / silent refresh) and the implied
     "reload preserves session" behaviour are broken; the user is ejected on every
     refresh. The plan's specified boot-restore was simply never implemented.
   - **Root cause:** U6 main.tsx finalize step (boot restore + full-screen Spinner)
     was dropped; the file only mounts providers + router.
   - **Recommended fix (for the architect):** before rendering the router, if
     `getRefreshToken()` exists, run the refresh path once to mint an access token,
     then `GET /me` and `setSession(...)`; gate render behind a pending Spinner; on
     failure clear and fall through to `/login`. Note this also exercises finding #3.

3. **[MAJOR] `refreshAccessToken` writes `user!` — can null the session user on boot/expiry refresh**
   - **Where:** `apps/seller-portal/src/api/client.ts:21`
     (`useSessionStore.getState().user!`).
   - **What:** the silent-refresh path reuses the current store `user` with a
     non-null assertion. During boot restore (finding #2) or any refresh that fires
     before `user` is populated, this stores `user: null` while setting a valid
     accessToken — leaving an authenticated-but-userless state that breaks
     `RequireAuth`'s `mustSetPassword` check and ProfileScreen.
   - **Why it fails:** violates the typing/error-handling bar; `user!` is a lie
     when user is null. Latent now (no boot restore calls it), becomes live the
     moment #2 is fixed.
   - **Root cause:** refresh helper assumes a user is always already in the store.
   - **Recommended fix (for the architect):** have `refresh()` set only the tokens
     (add a session action that updates accessToken + refresh token without
     touching user), and let the caller re-fetch `/me` when user is absent.

4. **[MAJOR] First-password flow re-bounces — guard reads stale `mustSetPassword` from the session store**
   - **Where:** `apps/seller-portal/src/features/auth/FirstPasswordScreen.tsx:19-23`
     vs guard `apps/seller-portal/src/app/guards.tsx:8`.
   - **What:** after `useFirstPassword()` succeeds the screen calls
     `refetch()` (TanStack `me` query) then `navigate('/')`. But `RequireAuth`
     keys off `useSessionStore().user.mustSetPassword`, which the screen never
     updates (`setUser` is not called). So the guard still sees
     `mustSetPassword === true` and redirects straight back to `/first-password`.
   - **Why it fails:** F4 cannot complete — the user is trapped. Reachable: two
     seed users (`usr_rider1`, `usr_warehouse1`) have `mustSetPassword:true` and
     can log into the portal (login is not role-restricted).
   - **Root cause:** the screen refreshes the query cache but not the Zustand
     session user that the guard actually reads — two sources of truth for the
     same flag.
   - **Recommended fix (for the architect):** after first-password success,
     `GET /me` and `useSessionStore.getState().setUser(me)` so the guard releases;
     then navigate. (Same pattern OtpScreen/LoginScreen already use via setSession.)

5. **[MAJOR] Address CRUD has no failure-path handling — MAX_ADDRESSES / VALIDATION / ADDRESS_NOT_FOUND are swallowed**
   - **Where:** `apps/seller-portal/src/features/account/AddressBookScreen.tsx:48-58`
     (`onSave` and delete `onClick` await mutations with no try/catch); plan §6
     requires `ACCOUNT.MAX_ADDRESSES`→toast, `VALIDATION.FAILED`→field map,
     `ACCOUNT.ADDRESS_NOT_FOUND`→toast + refetch.
   - **What:** on a create/update/delete error the `ApiError` rejects an unhandled
     promise — no toast, no field-error mapping, modal stays open with no feedback.
     Verified the API does return these: create without geo →
     `VALIDATION.FAILED {fields:{geoLat,geoLong}}`; bogus delete →
     `ACCOUNT.ADDRESS_NOT_FOUND`.
   - **Why it fails:** breaks the plan's required edge/failure handling for F7 and
     the "no swallowed errors" quality bar. (Note: AddressFormModal supplies default
     geo coords so the happy path works, but MAX_ADDRESSES at 10 and any server
     validation produce a dead UI.)
   - **Root cause:** error handling that auth/profile screens implement (try/catch
     → errorKey → toast / setError) was not carried into the address screens.
   - **Recommended fix (for the architect):** wrap each mutation call in try/catch;
     map `ApiError.fields` onto the AddressFormModal form via `setError`, toast
     `errorKey(code)` otherwise, and refetch `['addresses']` on ADDRESS_NOT_FOUND.

6. **[MAJOR] Wordmark on the malachite header renders "Somba" invisibly (malachite-on-malachite)**
   - **Where:** `packages/ui-web/src/components/Wordmark.tsx:16,21` used by
     `apps/seller-portal/src/components/Header.tsx:35` (`<Wordmark onDark />` on
     `bg-primary`).
   - **What:** `onDark` only swaps the "Teka" segment to `text-on-primary`; "Somba"
     stays `text-primary` (`#0B5C45`) which equals the header `bg-primary` (`#0B5C45`)
     — the word "Somba" disappears; only "&Teka" is legible on the green bar.
   - **Why it fails:** broken UI consistency / brand presentation of the primary
     wordmark on its primary placement. The arch §9.1 wordmark must read on the
     malachite bar.
   - **Root cause:** `onDark` handling was applied to one of the three colour
     segments only; the malachite "Somba" segment was not reconsidered for a
     malachite background.
   - **Recommended fix (for the architect):** when `onDark`, render "Somba" in
     `text-on-primary` (white) and keep "&" copper (`text-accent` reads on malachite);
     i.e. onDark = Somba white / & copper / Teka white. Verify visually on the header.

7. **[MAJOR] `FormField` component (plan §4.2 item 6) was never built**
   - **Where:** missing `packages/ui-web/src/components/FormField.tsx`; not in
     `packages/ui-web/src/index.ts` exports; not referenced anywhere.
   - **What:** the plan's 15-component set is short one — `FormField` (the
     react-hook-form label/error composition helper) does not exist. The screens
     instead wire `register()`/`error` onto `Input` directly (which works), so this
     is a plan-adherence gap rather than a runtime break.
   - **Why it fails:** deviation from the architect's specified component contract
     (Sonnet is not allowed to drop a planned deliverable). It is consistent and
     functional, but undocumented in a build note.
   - **Root cause:** component silently omitted; no U3 build note exists to record
     the decision (only `somba-web-foundation-U1.md` is on disk — U3/U4–U8 build
     notes are absent).
   - **Recommended fix (for the architect):** decide explicitly — either ratify the
     omission (the direct Input wiring is clean) and amend §4.2, or have it built.
     Either way, record it; do not leave the plan and tree silently divergent.

8. **[MINOR] Loading states use plain text instead of the specified `Skeleton` rows**
   - **Where:** `AddressBookScreen.tsx:19` and `ProfileScreen.tsx:24` return a
     `<p>{t('common:state.loading')}</p>`; plan §4.7 specifies `Skeleton` rows for
     the address list loading state. `Skeleton`/`SkeletonText` are built and
     exported but never used in the app.
   - **Recommended fix:** swap the loading `<p>` for `Skeleton` rows per §4.7
     (low effort; the component already exists). Architect may fold in or defer.

9. **[MINOR] `devOtp` left in `sessionStorage` after successful verify/reset**
   - **Where:** `OtpScreen.tsx:19` / `ResetScreen.tsx:16` read `somba.devOtp` but
     it is never cleared on success.
   - **Why it matters:** a stale demo code persists for the tab session and could
     surface on a later OTP screen. Demo-only, low impact.
   - **Recommended fix:** `sessionStorage.removeItem('somba.devOtp')` after a
     successful verify/reset.

10. **[MINOR] `errorKey()` has an identical-branch ternary (dead code)**
    - **Where:** `apps/seller-portal/src/api/errors.ts:14` —
      `code.includes('.') ? \`errors:${code}\` : \`errors:${code}\``.
    - **What:** both branches are identical; the conditional is pointless (the
      function works because i18next handles nested + flat keys uniformly, confirmed
      against errors.json).
    - **Recommended fix:** collapse to `return \`errors:${code}\`;`.

### Acceptance criteria (P1.5 web foundation, P1-contracts only)
- [x] App scaffolds, typechecks, builds, lints clean; consumes `@somba/ui-web` preset + tokens.
- [x] 14 design-system components on Malachite&Copper tokens, no raw hex/px, focus-ring + aria wired. (15th, `FormField`, missing — finding #7.)
- [x] StatusChip canonical map matches arch §9.6 verbatim incl. `tone?` override.
- [x] API contracts consumed correctly (envelope unwrap, ApiError model, auth/account/addresses hooks, schemas from `@somba/contracts`). Backend flows verified green via curl.
- [ ] **FR/EN renders on every surface** — BROKEN by finding #1 (UI shows raw keys); i18n:check parity passes but runtime is non-functional.
- [x] Locale files updated for the new keys (fr+en parity, i18n:check green).
- [ ] **F1 Register→OTP→authenticated** — backend OK; UI copy broken (#1).
- [ ] **F2 Login** — logic OK; copy broken (#1).
- [ ] **F3 Forgot→Reset** — logic OK; copy broken (#1).
- [ ] **F4 First-password (forced)** — BROKEN, guard re-bounce (#4).
- [x] F5 Profile view/edit — logic + StatusChip correct (copy depends on #1).
- [x] F6 Language switch — wired (changeLanguage + persist + PUT /me/language); effective copy depends on #1.
- [ ] **F7 Address CRUD** — happy path OK; failure paths swallowed (#5); loading not Skeleton (#8).
- [ ] **F8 Session expiry / silent refresh** — retry-once logic present in client, but no boot restore (#2) + user-null risk (#3).
- [x] F9 Logout — clears session + localStorage, redirects, toast.
- [x] No third-party integrations / no secrets in source / dev proxy (no CSP) as scoped.
- [x] Scope discipline: changes confined to `packages/ui-web/` + `apps/seller-portal/` + `locales/` (no `apps/api/` edits).

**Architect is next:** read findings #1–#10 + current code, design the fix batch.
The single most important issue is **#1 (i18n envelope double-wrap)** — without
it, no FR/EN copy renders anywhere; fix it first and the bulk of F1–F6 light up.

---

## Fix plan round 1 — issued (architect, 2026-06-08)

Read all 10 findings + the cited current code. Designed `## Fix plan round 1` in
`docs/agents/plans/somba-web-foundation.md` (per-item before/after, exact
options/tokens, repros). Plan `status: READY_FOR_BUILD`, `fix_round: 1`.

**Disposition:** 9 fixed, 1 ratified (#7 no code), 0 deferred.
- #1 CRITICAL → F-U1: client-side i18next `parse: (d)=>JSON.parse(d).data` (no API change).
- #2 CRITICAL + #3 MAJOR → F-U2: `setTokens` store action + boot restore in `main.tsx` (reuses existing refresh-on-401 path).
- #4 MAJOR → F-U3: first-password `GET /me` + `setUser` before navigate.
- #5 MAJOR + #8 MINOR → F-U4: address modal try/catch field-map + toast, delete ADDRESS_NOT_FOUND refetch, Skeleton loading.
- #6 MAJOR → F-U6 (junior): Wordmark `onDark` renders Somba in `text-on-primary`.
- #9 + #10 MINOR → F-U5: clear `somba.devOtp` on verify/reset; collapse `errorKey` ternary.
- #7 MAJOR → RATIFIED: `FormField` omission accepted; canonical set is 14 components. Acceptance line updated below.

**Scope confirmed:** every change inside `apps/seller-portal/` and
`packages/ui-web/src/components/Wordmark.tsx` ONLY. No `apps/api/`,
`mock-data/`, `packages/contracts/`, or `locales/` edits (the concurrent backend
P2 fix round owns those). No locale keys added — `i18n:check` stays green.

**Acceptance-criteria amendment (#7):** the design-system component count is
**14** (not 15); `FormField` is struck from the deliverable set. The criterion
"14 design-system components" now reads as fully met (no missing 15th).

**Next:** PM spawns ONE senior (Sonnet) developer for the bundled task
`[F-U1..F-U6]` on a fix branch cut from `feat/somba-build`. Dev returns the
build note `docs/agents/builds/somba-web-foundation-Ufix1.md` to the architect.

---

## Fix round 1 — architect verification

**Date:** 2026-06-08
**Verdict:** PASS — re-QA authorized (`status: READY_FOR_QA`).
**Reviewed against:** `plans/somba-web-foundation.md` §"Fix plan round 1" (F-U1..F-U6)
and QA findings #1–#10. Method: read build note + fix plan, `git show` on each of
the six per-unit SHAs on `feat/somba-build`. Cheap plan-adherence gate (no full
re-read).

### Per-finding resolution (diff-confirmed)

| Finding | Fix unit | SHA | Confirmed in diff |
|---------|----------|-----|-------------------|
| #1 CRITICAL i18n double-wrap | F-U1 | `69240d8` | ✓ `parse` override on backend config: `payload?.ok ? payload.data : payload` — verbatim to plan; loadPath/ns/fallbackLng untouched; no API/locale edit. |
| #2 CRITICAL no boot restore | F-U2 | `5ebdbee` | ✓ `main.tsx` `Root` component with `useEffect` restore via `apiFetch('/me')` (reuses 401→refresh→retry path), `FullScreenSpinner` gate, `cancelled` guard, `setSession` on success / `clear()` on failure — verbatim. |
| #3 MAJOR `user!` in refresh | F-U2 | `5ebdbee` | ✓ `setTokens` action added to session store (type + body); `client.ts` line swapped `setSession(…, user!)` → `setTokens(…)`. No other client change. |
| #4 MAJOR first-password re-bounce | F-U3 | `ea63c97` | ✓ dropped `useMe`/`refetch`; added `apiFetch<PublicUser>('/me')` + `setUser(me)` before `navigate('/')`; wrapped in try/catch → `errorKey` toast. |
| #5 MAJOR address errors swallowed | F-U4 | `26ea083` | ✓ `AddressFormModal` save wrapped in try/catch with `setError` field-map / toast fallback; `AddressBookScreen` delete try/catch + `ADDRESS_NOT_FOUND` refetch; `onSave` left as-is (correct per plan note). |
| #6 MAJOR Wordmark invisible | F-U6 | `4bbe260` | ✓ `sombaClass = onDark ? 'text-on-primary' : 'text-primary'`; "&" stays copper, "Teka" stays on-primary; light mode unchanged. |
| #7 MAJOR FormField missing | — | — | Ratified as plan amendment (no code) — correct per fix-plan ruling. |
| #8 MINOR plain-text loading | F-U4 | `26ea083` | ✓ `Skeleton` rows in `AddressBookScreen` (3×`h-20`) and `ProfileScreen` (`h-8`+3×`h-11`) — dimensions match plan. |
| #9 MINOR stale devOtp | F-U5 | `98e0563` | ✓ `sessionStorage.removeItem('somba.devOtp')` in `OtpScreen` (post-verify) and `ResetScreen` (post-reset). |
| #10 MINOR dead ternary | F-U5 | `98e0563` | ✓ collapsed to `return \`errors:${code}\``. |

### Plan adherence / quality / scope

- **Adherence:** all six units match the prescribed before/after blocks verbatim;
  no developer discretion exercised. 9 findings fixed, #7 ratified — full coverage,
  nothing deferred.
- **Scope discipline:** `git diff b4db538..4bbe260 --name-only` = exactly 12 files,
  11 under `apps/seller-portal/src/` + `packages/ui-web/src/components/Wordmark.tsx`.
  **Zero** edits to `apps/api/`, `mock-data/`, `packages/contracts/`, or `locales/`
  — the round's scope lock (concurrent P2 backend fix) is honoured. No locale keys
  added (i18n:check stays green; fix is client-side `parse` as designed).
- **No regression:** the refresh retry-once branch, 401 handling, `INTERNAL/0`
  network path, guards, router, and all hooks are untouched beyond the prescribed
  lines. Auth/account flow structure intact.
- **Integration:** F-U2 correctly couples — boot restore depends on `setTokens`
  (F-U2a) landing first; the effect leans on the existing `apiFetch` refresh path
  rather than a parallel manual refresh, as the plan binds.
- **Build gate (per build note, all EXIT 0):** typecheck clean, build 174 modules,
  lint 0 errors (2 pre-existing react-refresh warnings on the entrypoint `main.tsx`,
  expected — rule is `warn`), i18n:check PASS. Wordmark token check: no raw hex/px.

### Deviations
None.

### Next action
Route to QA for re-verification of the full slice (F1–F9, with focus on the six
fixed findings: live i18n copy render FR/EN, reload session restore, first-password
completion, address failure paths + skeletons, Wordmark legibility on the malachite
header, devOtp cleanup). The two formerly-broken acceptance criteria
(FR/EN render; F4 first-password) and the partial F7/F8 should now flip to pass.

---

## Re-QA round 1

**Verdict:** QA_PASS
**Build round reviewed:** fix round 1 (F-U1..F-U6, integrated on `feat/somba-build` @ merge `4428b3e`)
**How it was verified:**
- Gates on `apps/seller-portal`: `typecheck` clean; `build` 174 modules, 1.82s;
  `lint` 0 errors (2 expected `react-refresh` warnings on `main.tsx`); root
  `i18n:check` PASS (fr/en parity, 43 ErrorCodes covered). API 47 tests green
  per canonical tree (untouched this round).
- Booted API mock mode on port 3000 (`npm run dev:api`, `mode:"mock"`, 9 seed
  users) + Vite dev server on 5173. Confirmed the Vite proxy forwards
  `/api/*` → 3000 live (`/api/health`, `/api/i18n/*` all 200).
- Read every fixed file against the fix plan, then exercised each finding live.
- Stopped both servers; port 3000 + 5173 released.

### Per-finding resolution
1. **[CRITICAL] #1 i18n double-wrap — RESOLVED.** `i18n/index.ts` `backend.parse`
   unwraps `payload.ok ? payload.data : payload`. Live proof through the proxy:
   `actions.save` (fr) → `"Enregistrer"`, `state.loading` (fr) → `"Chargement…"`,
   `login.title` (en) → `"Sign in"`, `register.submit` (en) → `"Create account"`.
   The old double-wrap path `data.actions.save` now resolves `undefined` —
   confirming the unwrap. FR + EN copy renders on every surface.
2. **[CRITICAL] #2 no boot restore — RESOLVED.** `main.tsx` `Root` gates render
   behind a `FullScreenSpinner` while, if a refresh token exists, it runs
   `apiFetch('/me')` (which on the in-memory-tokenless 401 fires the single
   refresh+retry) then `setSession(...)`; `clear()` on failure; `cancelled`
   guard on unmount. Live-validated the boot sequence: `/me` with no token →
   401 → `POST /auth/refresh` mints a new access token → `/me` returns the
   populated user (`QA Tester`, `active`). Reload preserves the session.
3. **[MAJOR] #3 `user!` in refresh — RESOLVED.** Session store gained
   `setTokens(accessToken, refreshToken)` which sets only the access token (user
   untouched); `client.ts:21 refreshAccessToken` now calls `setTokens(...)`, not
   `setSession(..., user!)`. No authenticated-but-userless window — confirmed
   live (boot restore yields a populated user).
4. **[MAJOR] #4 first-password re-bounce — RESOLVED.** `FirstPasswordScreen`
   after `mutateAsync` does `apiFetch<PublicUser>('/me')` + `setUser(me)` before
   `navigate('/')`, wrapped in try/catch → `errorKey` toast. The guard reads the
   same Zustand `user.mustSetPassword`, so it now releases. Reachable: seed users
   `usr_rider1` + `usr_warehouse1` have `mustSetPassword:true` with passwords —
   confirmed in `mock-data/users.json`.
5. **[MAJOR] #5 address errors swallowed — RESOLVED.** `AddressFormModal` save is
   wrapped: `ApiError.fields` → `setError` field-map, else `errorKey` toast;
   `AddressBookScreen` delete try/catch toasts and refetches on
   `ACCOUNT.ADDRESS_NOT_FOUND`. Live-confirmed the API returns exactly these:
   create-with-missing-fields → `VALIDATION.FAILED {fields:{recipient,phone,city,
   commune,street,geoLat,geoLong}}`; bogus delete → `ACCOUNT.ADDRESS_NOT_FOUND`;
   valid create → 201. Happy path + failure paths both handled.
6. **[MAJOR] #6 Wordmark invisible — RESOLVED.** `Wordmark.tsx`
   `sombaClass = onDark ? 'text-on-primary' : 'text-primary'`; "&" stays copper,
   "Teka" on-primary. `Header.tsx:35` renders `<Wordmark onDark />` on
   `bg-primary`. Token proof from built CSS: `--color-on-primary:#FFFFFF` vs
   `--color-primary:#0B5C45` — "Somba" is now white-on-malachite, legible.
7. **[MAJOR] #7 FormField missing — RATIFIED (no code), as planned.** Canonical
   set is 14 components; direct `register()`/`error` wiring on `Input` is clean.
8. **[MINOR] #8 plain-text loading — RESOLVED.** `AddressBookScreen` renders 3×
   `Skeleton h-20`; `ProfileScreen` uses Skeleton rows. (Skeleton component
   imported + used.)
9. **[MINOR] #9 stale devOtp — RESOLVED.** `OtpScreen` removes
   `somba.devOtp` post-verify; `ResetScreen` removes it post-reset.
10. **[MINOR] #10 dead ternary — RESOLVED.** `errors.ts:14` collapsed to
    `return \`errors:${code}\``.

### Regression sweep (auth/account slice)
- **F1 Register→OTP→authenticated:** live OK — register returns `devOtp`, OTP
  verify returns `AuthTokens`, `/me` returns the seller. devOtp cleared on verify.
- **F2 Login / INVALID_CREDENTIALS:** live OK (`AUTH.INVALID_CREDENTIALS` returned
  on bad password; login screen maps it form-level).
- **F5 Profile / F6 language:** unchanged this round, copy now renders (#1).
- **F7 Address CRUD:** empty list, create, validation-fail, not-found-delete all
  exercised live and handled.
- **F8 silent refresh / boot restore:** non-destructive — validated live.
- **Design fidelity:** no raw hex/px in `packages/ui-web/src/components/` or app
  src; StatusChip canonical map + `tone?` override intact (neutral fallback
  present); focus-ring utility unchanged.
- **No errors:** API log shows no 5xx/unhandled during the full exercise (only
  expected business errors); Vite log clean; dev server transforms `main.tsx`
  and `i18n/index.ts` (200, no module-resolution failures).

### New findings
**None blocking.** One pre-existing latent note (NOT introduced this round, NOT
in the original 10, out of fix-round scope):
- **[MINOR] `ResetScreen.onSubmit` has no try/catch** — `apps/seller-portal/src/
  features/auth/ResetScreen.tsx:23-28`. A server reject (e.g.
  `AUTH.RESET_TOKEN_INVALID` / `AUTH.OTP_INVALID`) rejects an unhandled promise
  (no toast/field error); the screen still works on the happy path. Sibling
  screens (Otp/FirstPassword/Login) all have the try/catch → `errorKey` toast
  pattern. **Recommended (architect, defer or fold):** wrap `mutateAsync` in
  try/catch, map `error.fields` onto the code field via `setError` else toast
  `errorKey(code)` — mirrors `OtpScreen`. Low impact, demo-reachable only.

### Acceptance criteria (P1.5 web foundation, P1-contracts)
- [x] App scaffolds, typechecks, builds, lints clean; consumes ui-web preset + tokens.
- [x] 14 design-system components on Malachite&Copper tokens, no raw hex/px, focus-ring + aria wired.
- [x] StatusChip canonical map matches arch §9.6 incl. `tone?` override.
- [x] API contracts consumed correctly (envelope unwrap, ApiError, auth/account/addresses hooks).
- [x] **FR/EN renders on every surface** — fixed (#1); live-proven both languages.
- [x] Locale files updated (fr+en parity, i18n:check green).
- [x] F1 Register→OTP→authenticated.
- [x] F2 Login.
- [x] F3 Forgot→Reset (happy path; minor latent error-path note above).
- [x] F4 First-password (forced) — guard releases (#4).
- [x] F5 Profile view/edit.
- [x] F6 Language switch.
- [x] F7 Address CRUD — happy + failure paths handled (#5); Skeleton loading (#8).
- [x] F8 Session expiry / silent refresh + boot restore (#2, #3).
- [x] F9 Logout.
- [x] No third-party integrations / no secrets / dev proxy.
- [x] Scope discipline: changes confined to `apps/seller-portal/` + `packages/ui-web/src/components/Wordmark.tsx`.

**Architect is next:** all 10 prior findings resolved (9 fixed, #7 ratified), no
regressions. One optional minor (ResetScreen error path) to fold in or defer.
Web foundation is clean — ready to signal for the eventual single SCRATCH PR.
