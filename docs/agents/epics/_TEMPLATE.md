---
epic: <feature-or-project-slug>
project: <project-name>
mode: ONGOING | SCRATCH
status: DRAFT          # DRAFT | APPROVED | IN_PROGRESS | DONE
owner: project-manager
updated: <YYYY-MM-DD>
---

# <Epic title>

## Goal
One paragraph: what this epic delivers and why.

## Scope summary
- In scope:
- Out of scope:

## Phases
Each phase is a shippable slice with its own scope → plan → build → review → PR
cycle. Phases run sequentially; the architect re-reads shipped code before
planning the next.

| #  | Phase                    | Status   | Slug                              | Depends on | Notes |
| -- | ------------------------ | -------- | --------------------------------- | ---------- | ----- |
| 1  | _e.g. Schema + auth_     | PLANNED  | `myproj-phase-1-schema-auth`      | —          |       |
| 2  | _e.g. Customer flow_     | PLANNED  | `myproj-phase-2-customer-flow`    | Phase 1    |       |
| 3  | _e.g. Admin dashboard_   | PLANNED  | `myproj-phase-3-admin`            | Phase 1    |       |

Phase status: `PLANNED → ACTIVE → MERGED`.

## Cross-cutting concerns
- Permissions & integrations (architect owns):
- Performance budgets:
- Testing strategy:
- Deployment / environments:

## Decisions log
| Date | Decision | Rationale |
| ---- | -------- | --------- |
