---
slug: somba-web-foundation
project: somba
mode: SCRATCH
owner: architect
status: READY_FOR_BUILD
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
