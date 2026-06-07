---
slug: somba-phase1-foundations
project: somba
phase: 1
unit: U1
owner: developer
status: READY_FOR_REVIEW
updated: 2026-06-07
branch: worktree-agent-a658f961a5c02ed6c
commit: 02a69ae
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
