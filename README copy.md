# Codetivelab Agent Team — Setup & Usage

A 5-agent Claude Code pipeline that takes a project + task from you and ships
a reviewed pull request: **scope → architect plans → developers build →
architect verifies → QA tests → architect designs fixes → loop → architect
verifies PR → notifies you**.

The **architect (Opus 4.8)** is the senior-most engineer of the project and
drives the engineering loop end-to-end. It plans **everything** in extreme
detail — every file, every contract, every locale key, every translation
string, every design token, every error message, every test. Developers
(Sonnet for senior work, Haiku for trivial UI) execute the plan exactly and
make no decisions of their own. The architect verifies the build against the
plan **and** against the original acceptance criteria, hands to QA, reads
the full bug list QA produces, designs fixes, and assigns them to developers
by complexity. There is no separate "fixer" agent — the developer who wrote
the code applies the architect's fix plan.

The **project manager (Opus 4.8)** is Waseem's interface. It only resurfaces
to you for approvals at the start (scope, requirements, architecture) and the
PR notification at the end. Inside the engineering loop it's a thin
orchestrator that mechanically spawns subagents based on the architect's
briefs.

## Two modes

The PM asks **ongoing or scratch** before anything else.

- **ONGOING** — existing-project task. Inspect repo → scope → architect plans →
  build → architect verifies → QA → architect plans fixes → loop → PR.
- **SCRATCH** — new project from zero. PM gathers detailed requirements
  (incl. frontend / backend / mobile languages, backend services, target UI
  languages) → architect authors the architecture spec (incl. DB schema, API
  contracts, integrations, mobile/web permissions, **localisation
  strategy**) → epic with phases → each phase runs the standard engineering
  loop.

## Files in this bundle

```
CLAUDE.md                              # shared protocol, loaded into every agent
.claude/
  settings.json                        # enables optional agent-teams mode + defaults
  agents/
    project-manager.md                 # Opus 4.8 — Waseem's interface + spawn point
    architect.md                       # Opus 4.8 — drives the engineering loop
    developer.md                       # Sonnet 4.6 — senior dev, executes the plan
    developer-junior.md                # Haiku 4.5 — trivial items only
    qa-specialist.md                   # Opus 4.8 — deep QA, all findings together
  skills/
    project-management/SKILL.md        # PM playbook
    software-development/SKILL.md      # architect / developers (incl. multi-language)
    qa-testing/SKILL.md                # QA specialist playbook
    frontend-design/SKILL.md           # Anthropic's official frontend skill +
                                       # Codetivelab UI-consistency addendum
docs/agents/
  board.md                             # portfolio board (epics + tasks)
  epics/_TEMPLATE.md                   # epic / phase breakdown template
  requirements/_TEMPLATE.md            # SCRATCH only — requirements spec
  architecture/_TEMPLATE.md            # SCRATCH only — architecture spec
  scope/ plans/ builds/ reviews/       # per-task artifact handoffs
```

## Install

Copy `CLAUDE.md`, the `.claude/` folder, and the `docs/` folder into the
**root of the repo** you want the team to work on, and commit them. Restart
Claude Code (agents on disk load at session start), or run `/agents` to
confirm all five appear in the Library tab.

```bash
your-repo/
  CLAUDE.md
  .claude/agents/...
  .claude/skills/...
  docs/agents/...
```

## Run

Start the session **as the Project Manager** — required, because only the
main session can spawn the others and ask you questions:

```bash
claude --agent project-manager
```

Then give it work. The PM will first ask whether this is ongoing or scratch.

### ONGOING example

```
Project: naturesecret.pk
Task: side-cart checkout button disappears after the COD app was removed. Fix it.
```

The PM inspects the repo, asks its grouped clarifying questions (including
**target UI languages** if any are added), writes a scope, and **waits for
your approval**. On approval: architect plans → developers build → architect
verifies → QA tests → architect designs fixes → loop → developer opens PR
(architect-signalled) → architect verifies the PR → PM notifies you with
the URL. You walked away after approving the scope.

### SCRATCH example

```
New project: a vendor marketplace for second-hand musical instruments,
buyer + seller + admin. Web + mobile.
```

The PM gathers requirements in tappable-question batches (platforms,
FE / BE / mobile languages, DB, auth, payments, integrations, **target UI
languages**, complexity tier, etc.), writes the requirements spec, gets your
approval. Then the architect authors the architecture spec (project
structure, DB schema, API contracts, integrations, mobile/web permissions,
**localisation strategy** — i18n libraries, locale files, RTL handling,
fonts for non-Latin scripts), you approve, and phases run one at a time
through the standard engineering loop.

## The engineering loop in detail

After your approval, the **architect drives**. The PM is a thin spawn-point
that follows the architect's instructions.

1. **Architect plans the task** in extreme detail. Output is the plan in
   `docs/agents/plans/<slug>.md` with work units marked `tier: senior` or
   `tier: junior`. Brief tells PM whom to spawn.
2. **Developers build.** PM spawns one developer per unit per the architect's
   assignments — senior units to `developer` (Sonnet), junior units to
   `developer-junior` (Haiku). Independent units run in parallel, each in
   its own git worktree. Developers execute the plan exactly; no decisions,
   no improvisation. They report back to the architect (via PM relay).
3. **Architect verifies the build.** Cheap pass that checks both plan
   adherence and acceptance-criteria fulfillment. PASS → routes to QA.
   DEVIATIONS → writes a Fix plan round N with tier assignments → back to
   developers.
4. **QA specialist runs.** Exercises every flow, checks UI consistency,
   localisation, permissions, integrations, the quality bar. **Gathers
   every bug it finds in one batch** and returns them all together to the
   architect via the PM relay. Verdict is `QA_PASS` or `QA_REPORTED`.
5. **Architect designs the fixes.** Reads the full findings list + relevant
   current code, designs the fix (might adopt QA's recommendation, deepen
   it, or redesign), writes a Fix plan round N with per-item tier
   assignments — Sonnet for the complex fixes, Haiku for the trivial ones.
   Loop back to step 2.
6. **On QA_PASS:** architect signals which developer opens the PR. That
   developer pushes the branch and runs `gh pr create` with the prescribed
   body. The PR URL goes to the architect.
7. **Architect verifies the PR** (small final check), then briefs PM to
   notify Waseem. PM sends Waseem a three-line summary with the URL.
8. Waseem merges. `status: DONE`.

**Fix-round cap:** ~3 rounds. On round 4, the architect escalates — design
likely needs a rethink.

## The Haiku junior tier — per item, per round

The architect marks each work unit (and each fix-round item) `tier: senior`
or `tier: junior`. Junior is only for genuinely trivial work: token-swap
colour changes, copy edits, spacing nudges, single-class CSS changes, or
copying exact translation strings into locale files. Anything with logic,
state, validation, new components, or integrations stays `senior`. The
architect splits a fix round across senior and junior developers per item —
the simple finds go to Haiku, the meaningful ones to Sonnet.

If a junior task turns out to involve any of those scope limits, the junior
developer escalates immediately and the senior developer takes it over.

## Multi-language support (i18n / l10n)

The **architect designs the entire localisation system** for any project
with more than one user-facing language:

- i18n library per platform (Flutter, Next.js, Node backend, Shopify)
- Locale-file structure and paths
- Every translation key and every translated string per locale (in the plan)
- RTL support (Urdu / Arabic / Hebrew / Persian) — text direction, mirrored
  icons, bidirectional layout
- Font strategy for non-Latin scripts (Jameel Noori Nastaleeq for Urdu,
  Cairo / IBM Plex Sans Arabic for Arabic, Noto Sans CJK, etc.)
- Date / number / currency formatting per locale
- Locale detection, persistence, runtime switching
- Backend localised emails, error messages, content
- Translation pipeline integration (Lokalise / Phrase / etc.) if relevant

**Developers never hardcode user-facing strings** and never invent
translation keys. Everything comes from the architect's plan.

## Skills (auto-loaded per agent)

| Skill                  | Used by                              |
| ---------------------- | ------------------------------------ |
| `project-management`   | project-manager                      |
| `software-development` | architect, developer, developer-jr   |
| `qa-testing`           | qa-specialist                        |
| `frontend-design`      | architect, developer, developer-jr (on UI work) |

CLAUDE.md is loaded into every agent. Skills load on demand via description
match.

## Subagents cannot spawn other subagents

Claude Code does not allow it, and only the main thread can ask you
questions interactively. So the orchestrator can't be a peer subagent — it
has to be the session itself. `claude --agent project-manager` makes the PM
the main thread, which is what lets it both talk to you and delegate.

The architect *decides* who to spawn next, but the PM does the actual
spawning, because only the main session can.

## Handoff

Each stage writes a file the next stage reads (subagents start fresh and
return only a summary, so verbal handoff is unreliable):

```
scope/<slug>.md  →  plans/<slug>.md  →  builds/<slug>.md  →  reviews/<slug>.md
                       ▲                                          │
                       └── fix plan round N (added by architect) ─┘
```

`plans/<slug>.md` is the design spec the implementation is graded against.
The `status` field in each header drives the pipeline; full flow and the
quality bar are in `CLAUDE.md`.

## Multiple developers on one flow

The architect partitions the work into non-overlapping units in the plan,
marks the independent ones, and tiers them. The PM spawns one developer
per independent unit in parallel, each in its own **git worktree**
(`isolation: worktree` in the developer frontmatter) so they never collide.
After they finish, the PM merges the branches and the architect verifies
the integrated result.

## Stuck-developer escalation

If a developer can't make progress, it writes a `## Stuck` section in the
build note (`status: STUCK`) and returns. The architect reads, then either
amends the plan or writes a **continuation brief** (what's done, what's
left, where to pick up) for a **fresh** developer subagent. The previous
developer is never re-spun on the same task — that's by design.

## Scaling to large features and many tasks

- **Large feature / module / SCRATCH project** → PM writes a requirements
  spec (SCRATCH) or expands a task into an epic (ONGOING). Architect
  partitions into phases. Each phase = its own scope → plan → build →
  verify → QA → fix → PR cycle. The architect re-reads shipped code
  before each phase.
- **Several tasks at once** → run **separate PM sessions**, one per task,
  each on its own git worktree / branch. Monitor with `claude agents`.
  Keep WIP ≤ 2–3.
- **Cross-layer build or parallel review** → optional **agent-teams** mode
  (enabled in `.claude/settings.json`); teammates coordinate but cost more
  tokens.

Full commands and examples are in `GUIDE.md`. `.claude/settings.json` turns
on agent teams and sets `teammateMode: in-process` so it works in any
terminal; remove the env line to disable team mode.

## Models

| Role               | Model                  | Owns |
| ------------------ | ---------------------- | ---- |
| project-manager    | `claude-opus-4-8`      | Waseem-facing only (scope, requirements, architecture approvals, PR notification); inside the loop, mechanically spawns per the architect's briefs |
| architect          | `claude-opus-4-8`      | Plans EVERYTHING in extreme detail, owns architecture / integrations / mobile + web permissions / localisation strategy, verifies builds, designs every fix, assigns by complexity, verifies PR, notifies PM |
| developer          | `claude-sonnet-4-6`    | Faithful execution of architect's plan; opens the PR on the architect's signal |
| developer-junior   | `claude-haiku-4-5-...` | Trivial UI / copy / locale-string items only (`tier: junior`) |
| qa-specialist      | `claude-opus-4-8`      | Deep flow + UI + localisation + bar verification; gathers ALL findings in one batch and returns them to the architect |

Knobs:
- **Higher code quality on a critical module:** set `developer.md` →
  `model: claude-opus-4-8` (costs more). Aliases `opus` / `sonnet` /
  `haiku` also work and auto-track the latest version.
- **Save tokens on simple tasks:** the architect already does this — more
  items tier'd `junior` when genuinely safe.
- **PRs:** the developer uses the GitHub CLI (`gh`) — install and
  authenticate it (`gh auth login`).

## One-time check

```bash
claude --agent project-manager
# then inside:
/agents      # confirm all five agents are listed
/doctor      # confirm install health
```
