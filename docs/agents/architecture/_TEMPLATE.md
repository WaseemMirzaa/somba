---
project: <project-slug>
mode: SCRATCH
status: ARCH_DRAFT     # ARCH_DRAFT | ARCH_APPROVED
owner: architect
updated: <YYYY-MM-DD>
---

# <Product> — Architecture Specification

Based on the approved requirements at
`docs/agents/requirements/<project-slug>.md`.

## 1. High-level architecture
Prose description of the system shape: clients, servers, services, data
store, the boundaries between them, and the deployment surface. One short
ASCII diagram is welcome.

## 2. Project structure
For each platform (frontend / backend / mobile), the folder layout and where
each type of code lives.

```
frontend/
  src/
    ...
backend/
  src/
    ...
mobile/
  lib/
    ...
```

**Naming conventions:**
- ...

## 3. Data layer
- **DB choice:**
- **ORM / query layer:**
- **Migrations strategy:**
- **Seeding strategy:**

## 4. Database schema
Canonical SQL or schema-tool format. Every table, every column with type,
every relationship, indexes, constraints.

```sql
-- example
CREATE TABLE users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT NOT NULL UNIQUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 5. API contracts
For REST: every endpoint with method, path, request shape, response shape,
auth requirement, error model. For GraphQL: operations and types. For RPC:
service definitions.

| Method | Path             | Auth | Request | Response | Errors |
| ------ | ---------------- | ---- | ------- | -------- | ------ |
| POST   | `/auth/login`    | none | `{email,password}` | `{token,user}` | 401, 422 |

## 6. Integrations
| Service | Shape (SDK/REST/webhook) | Auth | Retry/backoff | Notes |
| ------- | ------------------------ | ---- | ------------- | ----- |
|         |                          |      |               |       |

## 7. Platform permissions
### Mobile (iOS)
- `Info.plist` entries: ...
### Mobile (Android)
- `AndroidManifest.xml` entries: ...
- Runtime requests: ...
### Web
- **CSP:**
- **Cookies (SameSite / Secure / HttpOnly):**
- **CORS allowed origins:**
- **OAuth scopes:**

## 8. State management & client architecture
- **Web state:** (e.g. TanStack Query + Zustand)
- **Mobile state:** (e.g. Riverpod)
- **Caching strategy:**
- **Offline / optimistic UI policy:**

## 9. Security baseline
- Auth model (sessions / JWT / OAuth)
- Password hashing
- Input validation (zod / joi / etc.)
- Secret management
- Rate limiting
- Audit logging

## 10. Testing strategy
- Unit:
- Integration:
- End-to-end:
- Tooling:

## 11. CI / CD & deployment
- Environments: dev / staging / production
- Pipeline:
- Rollback strategy:

## 12. Phase breakdown
Phases for the epic, ordered by dependency. Each phase is a shippable slice
that ships its own PR. Detailed plans for each phase come later, one at a
time, through the standard task flow.

| # | Phase | Slug | Depends on | Shipping outcome |
| - | ----- | ---- | ---------- | ---------------- |
| 1 |       |      | —          |                  |
| 2 |       |      | Phase 1    |                  |

## 13. Approval
Approved by Waseem on <YYYY-MM-DD>.
