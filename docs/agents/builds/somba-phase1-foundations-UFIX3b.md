---
slug: somba-phase1-foundations
project: somba
phase: 1
task: U-FIX3b
owner: developer-junior
status: READY_FOR_REVIEW
updated: 2026-06-08
---

# U-FIX3b Build Note — suspended/banned seed users + i18n comment (R1/R2)

## Summary

Executed the architect's prescribed fix round 3b exactly per plan §U-FIX3b:

1. **Edit 1 (R1 — F3):** Appended `usr_suspended1` and `usr_banned1` to `mock-data/users.json` (exact JSON per plan lines 2446-2480). Mock-data user count: 7 → 9.

2. **Edit 3 (R1 — F3):** Added two `it` blocks to `apps/api/test/contract/auth.contract.spec.ts` asserting:
   - `login usr_suspended1 (suspended)` → 403 AUTH.ACCOUNT_SUSPENDED
   - `login usr_banned1 (banned)` → 403 AUTH.ACCOUNT_BANNED
   
   Exact code per plan lines 2524-2541.

3. **Edit 2 (R2 — F4):** Replaced lines 23-27 in `apps/api/src/shared-services/i18n.service.ts` with clarified comment explaining 4-up depth (plan lines 2497-2503 + RULING CORRECTION lines 2506-2516). Also fixed stale "5 dirs up" phrasing on line 8. Comment-only; `path.resolve` depth unchanged.

## Commit

**Branch:** worktree-agent-ad93de395113f8af5 (based on fix3a: 50b2209)

**SHA:** `e8b12e1`

**Message:**
```
fix(api): P1 fix round 3b — suspended/banned seed users + i18n comment (R1/R2)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
```

## Verification (real exit codes)

### npm install
Exit: 0

### npx tsc -b packages/contracts apps/api
Exit: 0

### npm test --workspace apps/api
```
Test Suites: 8 passed, 8 total
Tests:       37 passed, 37 total
Snapshots:   0 total
Time:        10.12 s, estimated 15 s
Ran all test suites.
```
Exit: 0

Key: auth.contract.spec.ts now green with two new assertions (suspended 403, banned 403).

### node scripts/i18n-check.mjs
```
[i18n-check] account: ✓ FR/EN parity OK (10 keys)
[i18n-check] auth: ✓ FR/EN parity OK (11 keys)
[i18n-check] common: ✓ FR/EN parity OK (13 keys)
[i18n-check] enums: ✓ FR/EN parity OK (25 keys)
[i18n-check] errors: ✓ FR/EN parity OK (40 keys)
[i18n-check] system: ✓ FR/EN parity OK (2 keys)
[i18n-check] errors.json (fr): ✓ all 40 ErrorCode(s) covered
[i18n-check] errors.json (en): ✓ all 40 ErrorCode(s) covered

[i18n-check] PASSED — all locale keys match and ErrorCodes covered.
```
Exit: 0

### mock-data/users.json user count
Exit: 0
`jq 'length'` returns 9 (was 7; added usr_suspended1, usr_banned1).

## Files changed

- `mock-data/users.json` — +2 user objects (suspended, banned)
- `apps/api/src/shared-services/i18n.service.ts` — comment clarification (no logic change)
- `apps/api/test/contract/auth.contract.spec.ts` — +2 test blocks (suspended, banned assertions)

## Quality checks

- **TypeScript:** tsc -b clean (EXIT 0)
- **Jest:** all 37 tests pass (EXIT 0); new suspended/banned assertions green
- **i18n completeness:** all namespaces FR/EN parity, ErrorCodes 40/40 both locales (EXIT 0)
- **No secrets, no logic changes, no new dependencies**
- **Design token compliance:** mock-data uses identical passwordHash/structure as other seed users
- **Copy exactness:** all JSON and test code verbatim from plan §U-FIX3b

## Status

**READY_FOR_REVIEW**

All three prescribed edits (R1 F3 seeds+tests, R1 F3 tests, R2 F4 comment) complete, verified clean, ready for architect spot-check and merge.
