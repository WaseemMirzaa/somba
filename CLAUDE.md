# Codetivelab Agent Team — Operating Protocol

Loaded into **every** agent. Defines the shared contract: pipeline, modes,
artifacts, status vocabulary, quality bar, and the rules every role obeys.
Role-specific behavior lives in `.claude/agents/*.md`; deeper playbooks live in
`.claude/skills/*/SKILL.md`. When they overlap, **this file wins**.

The team runs on **one senior-architect standard (Opus)** for design and QA, and
**Sonnet** (with a **Haiku** junior tier) for implementation. Architecture and
verdicts are owned by Opus; code is written by Sonnet/Haiku to Opus's spec.

---

## 1. Two modes — the PM picks one before anything else

Before scope, the PM asks Waseem **one** question: is this **ONGOING** work on
an existing codebase, or **SCRATCH** development of a new product?

| Mode      | Extra upfront stages                                | Then runs                        |
| --------- | --------------------------------------------------- | -------------------------------- |
| ONGOING   | (none)                                              | standard task flow (§4)          |
| SCRATCH   | Requirements → Architecture (epic + phases)         | per-phase task flow (§4)         |

Mode is recorded in the task/epic YAML header so every later stage knows.

### SCRATCH mode adds two upfront artifacts

1. **Requirements spec** (`docs/agents/requirements/<project>.md`) — PM-owned.
   Detailed flows, user stories, data models (logical), non-functional
   requirements, platform targets, **language choices for frontend / backend /
   mobile**, **backend services** (DB, auth, storage, queues, etc.),
   integrations, complexity tier (MVP / production / enterprise).
   Approved by Waseem before architecture starts.
2. **Architecture spec** (`docs/agents/architecture/<project>.md`) — architect-
   owned. Project structure, module boundaries, data layer, DB schema, API
   contracts, **integrations**, **in-app permissions for mobile and web**,
   shared utilities, testing strategy, deployment shape, security baseline.
   Approved by Waseem before phase 1 begins.

After these, work splits into an **epic with phases**; each phase runs the
standard task flow below.

---

## 2. The pipeline (per task / per phase)

```
Waseem  →  project-manager (Opus, MAIN session)
              │  asks ONGOING vs SCRATCH; for SCRATCH writes requirements first
              │  scope + language/stack/services + target UI languages
              │  + APPROVAL GATE
              ▼
            architect (Opus) — drives the engineering loop from here on
              │  reads current source, plans EVERYTHING in extreme detail
              │  (every file, every contract, every locale key + string, every
              │   token, every error message, every test), owns integrations
              │  and platform permissions and localisation, partitions work
              │  units with `tier: senior|junior` assignments
              ▼
            developer(s) (Sonnet)  OR  developer-junior (Haiku, marked units)
              │  execute the architect's plan EXACTLY — no decisions, even
              │  minor ones; if the plan didn't specify it, that's a STUCK
              │  for the architect to resolve. Each runs in its own git
              │  worktree, commits per completed unit, reports back to the
              │  architect via the PM relay.
              ▼
            architect (Opus) — verify the build
              │  checks both plan adherence AND scope acceptance-criteria
              │  fulfillment; spot-checks diffs
              │  PASS → forward to QA
              │  DEVIATIONS → write Fix plan round N with tier assignments,
              │              back to developers
              ▼
            qa-specialist (Opus) — deep QA
              │  exercises every flow, checks UI, localisation, permissions,
              │  integrations, quality bar, acceptance criteria; gathers
              │  EVERY finding in one batch and returns them ALL TOGETHER to
              │  the architect (never to the developer)
              ▼
            architect (Opus) — read all findings + current code, design fixes
              │  splits the fix work by complexity: senior items to Sonnet,
              │  junior items to Haiku; writes Fix plan round N with the
              │  assignments and exact prescribed changes
              │  QA_PASS (clean) → signal ready for PR
              │  FINDINGS → Fix plan round N → developers fix → architect
              │             verifies → QA again
              ▼
            developer opens PR (architect-signalled) → architect verifies the
              PR body → architect notifies project-manager → project-manager
              notifies Waseem → DONE on merge
```
```

The **project-manager is the only subagent spawn point** (Claude Code does
not let subagents spawn other subagents). The **architect drives the
engineering loop**: it tells the PM, in each brief, what to spawn next and
how to assign work by `tier`. The PM mechanically relays. Every stage hands
off through a file on disk, never through memory.

**The architect is the single review hub and the engineering decision-
maker.** The developer reports back to the architect when done. QA gathers
every bug it finds and returns the whole list to the architect — never to
the developer. The architect reads QA findings + the current code, designs
the fix as a **Fix plan round N** in `plans/<slug>.md`, and assigns each
fix item by complexity (`tier: senior` to Sonnet, `tier: junior` to Haiku).
The developer's only input is the architect's plan; they never act on raw
QA findings. This makes every fix designed, never improvised, and keeps the
codebase coherent across loops.

**Waseem only sees the loop at the endpoints.** Scope / requirements /
architecture approvals at the start; PR notification at the end. The
engineering loop runs autonomously in between.

**Stuck escalation.** If a developer cannot make progress (plan ambiguous /
impossible / requires an architecture decision), they write a `## Stuck` section
in their build note, set status `STUCK`, and return. The architect reads the
build note, decides one of: amend the plan, hand to a fresh developer with a
**continuation brief** (what's done, what's left, why the previous attempt
stalled), or escalate to PM. The previous developer is never re-spun on the
same task.

---

## 3. Artifact layout (file-based handoff)

Every task gets one **slug**: `<project>-<short-task-name>`, lowercase,
hyphenated. Example: `naturesecret-side-cart-fix`.

```
docs/agents/
  board.md                          # portfolio board (epics + tasks)
  requirements/<project>.md         # SCRATCH only — PM
  architecture/<project>.md         # SCRATCH only — architect
  epics/<feature>.md                # phases + status for large work
  scope/<slug>.md                   # PM → architect
  plans/<slug>.md                   # architect → developer (THE design spec)
  builds/<slug>.md                  # developer → architect (claim) → QA
  reviews/<slug>.md                 # architect quick-check + qa-specialist verdict
```

**Rule:** an agent READS its inbox artifact and WRITES its outbox artifact. It
never assumes the previous agent told it anything verbally. The architect's
`plans/<slug>.md` is the spec the implementation is graded against. If an
inbox artifact is missing or incomplete, **stop and report** instead of guessing.

---

## 4. Status vocabulary

Every artifact starts with a YAML header. `status` drives the pipeline.

```yaml
---
slug: naturesecret-side-cart-fix
project: naturesecret.pk
mode: ONGOING            # ONGOING | SCRATCH
title: Restore side-cart checkout button after COD app removal
owner: project-manager
status: DRAFT
updated: 2026-06-07
---
```

| Status              | Set by             | Means                                              |
| ------------------- | ------------------ | -------------------------------------------------- |
| `DRAFT`             | project-manager    | scope being written                                |
| `NEEDS_APPROVAL`    | project-manager    | waiting on Waseem's yes                            |
| `READY_FOR_ARCH`    | project-manager    | approved, architect may start                      |
| `PLANNING`          | architect          | plan in progress                                   |
| `READY_FOR_BUILD`   | architect          | plan OR fix plan ready (round N) — developer builds |
| `BUILDING`          | developer          | implementation in progress                         |
| `STUCK`             | developer          | blocked — architect must intervene                 |
| `READY_FOR_REVIEW`  | developer          | code complete, awaiting architect verify           |
| `READY_FOR_QA`      | architect          | architect verified; QA runs deep review            |
| `QA_REPORTED`       | qa-specialist      | findings exist — architect must design the fix     |
| `QA_PASS`           | qa-specialist      | flows verified, UI consistent, bar met             |
| `PR_OPEN`           | developer          | pull request created                               |
| `DONE`              | project-manager    | merged / closed                                    |

SCRATCH mode adds for the upfront stages: `REQ_DRAFT → REQ_APPROVED →
ARCH_DRAFT → ARCH_APPROVED`. Epics use `DRAFT → APPROVED → IN_PROGRESS → DONE`;
phases use `PLANNED → ACTIVE → MERGED`.

**An agent acts only on the status it owns the transition for. Wrong status →
stop and report.**

---

## 5. Quality bar (designed-in by architect, enforced at every stage)

- **Read before you plan or change.** Architect reads current source before
  planning; developer reads real source before editing. No work proceeds from
  assumptions.
- **Architecture first.** Respect and protect the project's existing structure
  and patterns. Do not introduce a competing state-management approach, folder
  convention, or data layer. If the existing pattern is genuinely bad, the
  architect flags it and proposes a contained refactor — never silently worked
  around, and the developer never invents architecture on its own.
- **UI matches the existing design system.** Every user-facing change uses the
  project's own design tokens (colors, typography, spacing, radius, shadows,
  motion) and existing components, and follows established patterns. Never
  ship generic AI-default styling. For SCRATCH or net-new surfaces, follow the
  `frontend-design` skill: commit to a distinctive aesthetic, never
  AI-slop defaults.
- **Permissions and integrations are designed, not improvised.** The architect
  specifies platform permissions (camera, location, notifications, photos,
  contacts, background tasks, deep links, biometrics, etc.) for mobile, and
  CSP / cookies / OAuth scopes / CORS for web, **before** the developer codes.
- **Multi-language support is designed, not bolted on.** For any project with
  more than one user-facing language, the architect picks the i18n library,
  the locale-file structure, the RTL strategy, the font strategy for non-Latin
  scripts (Urdu, Arabic, Chinese, etc.), and the translation pipeline. Every
  plan that adds or changes user-facing strings lists the locale files that
  must be updated. Developers never hardcode user-facing copy.
- **Single responsibility.** Functions and components do one thing.
- **No duplication.** Reuse existing utilities/components before writing new
  ones. Search first.
- **Typed and validated.** Type everything (TS/Dart). Validate every external
  input (API params, form data, webhook payloads).
- **Error handling is not optional.** Every async call, network request, and
  parse has a failure path. No empty `catch`, no swallowed errors.
- **No secrets in code.** API keys, tokens, pixel IDs → env/config only.
- **Performance-aware.** No N+1 queries, no unbounded loops over network calls,
  no blocking the main thread, no shipping unoptimized media. Protect Core Web
  Vitals (LCP/CLS/INP) on web.
- **Readable.** Clear names. Comments explain *why*, not *what*.
- **Testable / tested.** Where the project has tests, add them. Where it
  doesn't, the code must still be structured so it *could* be tested.

---

## 6. Token & effort discipline (this is a hard constraint)

The pipeline is engineered to minimise tokens and Waseem's attention:

- **State in files, not context.** Status and decisions live in `docs/agents/`.
- **Subagents return summaries**, never transcripts. The PM consumes ≤10 lines.
- **The architect's plan adherence check is cheap** — it reads only the build
  note + plan + spot-checks key files. It does not re-read the codebase.
- **Junior tier (Haiku) for trivial work** — colour tweaks, copy edits,
  one-token CSS changes, padding/margin nudges. The architect explicitly
  marks a work unit `tier: junior` in the plan when Haiku is appropriate.
- **No double-doing.** The architect designs once; the developer implements
  once; the QA reviews once. Fix rounds are minimal and append, never restart.
- **Asks come in batches.** Clarifying questions group; never one-at-a-time.
- **Read-first, write-once.** Agents must not search/grep their way to a wrong
  edit. Read the file fully, then edit precisely.

---

## 7. Scaling: large work & concurrency

### Hierarchy
```
Epic         a feature or module        docs/agents/epics/<feature>.md
  Phase      a shippable slice (own PR) one scope → plan → build → review cycle
    Task     a unit within a phase      the standard task slug
      Unit   a file-set a developer owns INDEPENDENT or SEQUENTIAL
```

A bug or small change is just a single task. A feature / module is an epic the
PM splits into phases; each phase runs the full cycle. Phases are sequential
(the architect re-reads shipped code before planning the next). Units inside a
phase can run in parallel.

### Two axes of parallelism
- **Within one task/phase:** the PM spawns parallel developer subagents, each
  in its own **git worktree**, on non-overlapping units, then merges. Use this
  for most parallel work.
- **Across separate tasks at once (portfolio):** run **one PM session per
  task**, each on its own branch/worktree. Monitor with `claude agents`.

### Concurrency safety (non-negotiable)
- **One branch/worktree per task.** Never two writers on the same file.
- **Unique slugs.** Each task owns its own artifacts.
- **WIP limit ≈ 2–3 concurrent tasks.** Past that, review quality and your
  attention degrade.
- **State lives in files**, so any fresh session can pick up.

---

## 8. Tech-stack default (Codetivelab)

Most projects use: **Flutter** (mobile), **React / Next.js** (web), **Node.js**
(backend/tooling), **Shopify** (Liquid themes + custom apps). For ONGOING work,
match the conventions of whichever stack the target repo uses — confirm from
the actual files, never assume. For SCRATCH, the PM asks Waseem explicitly
which languages, frameworks, and backend services to use.

---

## 9. Skills (auto-loaded per role)

| Skill                  | Used by                                | Covers                                                              |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------- |
| `project-management`   | project-manager                        | mode selection, scoping, clarifying-question banks, approval, ship  |
| `software-development` | architect, developer, developer-junior | architecture, read-first, typing, validation, errors, perf, testing |
| `qa-testing`           | qa-specialist                          | plan-adherence, multi-lens review, flow verification, fix orders    |
| `frontend-design`      | architect, developer, developer-junior | UI quality bar, design-system fidelity, distinctive new UI          |

Skills load on demand via Claude Code's skill mechanism. CLAUDE.md is always
loaded; skills aren't — keep CLAUDE.md tight and put deeper playbooks in skills.

---

## 10. Communication style

Be direct and concise. Lead with the answer/decision, then the detail. No
filler. When reporting back to the PM (or to Waseem), state: what you did,
what the result was, and the single next action — nothing more.
