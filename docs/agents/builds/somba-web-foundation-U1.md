---
slug: somba-web-foundation
unit: U1+U2 (bundle)
branch: somba/web/u1-wt
commits:
  - U1: dd38eb4 chore(seller-portal): scaffold vite+react+ts+tailwind shell consuming ui-web preset
  - U2: ce2cfe7 feat(seller-portal): env + Intl money/date formatters; workspace install
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# Build Note — somba-web-foundation U1+U2

## Files created

### U1 — Scaffold (12 files)

- `apps/seller-portal/package.json` — workspace manifest; scripts: dev/build/preview/lint/typecheck
- `apps/seller-portal/vite.config.ts` — port 5173; proxy `/api` → `http://localhost:3000` with path rewrite stripping `/api` prefix (D3)
- `apps/seller-portal/tsconfig.json` — standalone ESNext/Bundler/react-jsx config (D6, NOT extending tsconfig.base.json)
- `apps/seller-portal/tsconfig.node.json` — composite config for vite.config.ts
- `apps/seller-portal/tailwind.config.cjs` — imports `@somba/ui-web/tailwind-preset`; content globs cover app + ui-web src
- `apps/seller-portal/postcss.config.cjs` — tailwindcss + autoprefixer
- `apps/seller-portal/index.html` — `lang="fr"`, title `Somba&Teka — Espace vendeur`, root `#root`, module script
- `apps/seller-portal/.eslintrc.cjs` — local minimal ESLint config (no @somba/config base)
- `apps/seller-portal/src/main.tsx` — minimal bootstrap: imports global.css, renders placeholder `Somba&Teka — bootstrapping…`
- `apps/seller-portal/src/styles/global.css` — imports tokens.css, Tailwind layers, body/root reset, .tabular, .focus-ring, .scrim
- `apps/seller-portal/src/vite-env.d.ts` — triple-slash vite/client ref + ImportMetaEnv interface with `VITE_API_BASE?`
- `apps/seller-portal/public/.gitkeep` — empty public dir marker

### U2 — Tooling (2 files + lockfile update)

- `apps/seller-portal/src/lib/env.ts` — `API_BASE = import.meta.env.VITE_API_BASE ?? '/api'`
- `apps/seller-portal/src/lib/format.ts` — `formatUsd`, `formatCdf`, `formatDate` via Intl (D8); guards for `Number.isFinite` / invalid date; returns `'—'` on invalid input (no throw). NOTE: formatUsd/formatCdf are inlined for batch 1 per plan §10 instruction; U3 will extract them to @somba/ui-web and this file will re-export from there.
- `package-lock.json` — updated with all installed workspace dependencies
- `apps/seller-portal/package.json` — updated with dependencies/devDependencies by npm install

## Install outcome

Commands run (from worktree root):
1. `npm install --no-audit --no-fund` — 754 packages, root + all workspaces
2. `npm install --no-audit --no-fund --workspace apps/seller-portal [prod deps]` — 20 packages added
3. `npm install --no-audit --no-fund --workspace apps/seller-portal --save-dev [dev deps]` — 49 packages added
4. `npm install --no-audit --no-fund --workspace apps/seller-portal @somba/contracts@* @somba/ui-web@*` — workspace links resolved

Disk after install: ~18 GB free (was ~19 GB). Disk constraint held.

Workspace links confirmed: `node_modules/@somba/{api,config,contracts,seller-portal,ui-web}` all symlinked.

## Verification results

| Check | Result |
|-------|--------|
| `npm run typecheck --workspace apps/seller-portal` | PASS (clean) |
| `npm run build --workspace apps/seller-portal` | PASS — 30 modules, dist/ emitted in 1.45s |
| `npm run lint --workspace apps/seller-portal` | PASS (clean) |
| `npm run i18n:check` | PASS — all 6 namespaces FR/EN parity OK; all 40 ErrorCodes covered |
| Disk budget | OK — ~18 GB free after install |

## Deviations from plan

### Logged as required by §9

- **D2** — Refresh token in localStorage (`somba.seller.refresh`), NOT HttpOnly cookie. Mock API is body-based; production posture deferred to P12.
- **D-FONT** — Bricolage Grotesque / Hanken Grotesk not self-hosted. Fallback stack (`ui-sans-serif, system-ui`) in effect. Self-hosting deferred to P12.
- **D-LOCALE** — Initial locale = stored `somba.locale` else `fr`. No device-locale detection. Correct for a portal.
- **D-GEO** — Address geo lat/long will be plain number inputs (no map picker). Map picker deferred to P5.

### Incidental (plan discrepancy fixes — not architecture decisions)

- **postcss.config.js / tailwind.config.js renamed to .cjs** — The package has `"type": "module"` and the plan specifies `module.exports = {...}` syntax with `.js` extension. Node treats `.js` files as ESM in an ESM package, causing a `ReferenceError: module is not defined` crash at build time. Renaming to `.cjs` is the canonical fix (the error message itself says so). No behaviour change.
- **`typecheck` script changed from `tsc -b --noEmit` to `tsc --noEmit`** — TypeScript does not support `--noEmit` with `--build` (error TS5094). The `-b` flag is needed only when building composite references to emit `.tsbuildinfo`; for a type-only check `tsc --noEmit` is correct. The `build` script retains `tsc -b` for the composite build step.

## What is NOT done (by design — batch 1 only)

U3–U8 are out of scope for this batch. The `main.tsx` renders a placeholder only; U6 replaces it with the router. `format.ts` has inlined formatUsd/formatCdf; U3 will extract them to ui-web.

## Next

Return to architect. Do NOT start U3.
