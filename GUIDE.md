# Codetivelab Agent Team — Usage Guide

Everything you need to set up, log in to GitHub, and run the 5-agent pipeline
in both **ongoing** and **scratch** modes, with Opus as the senior architect /
QA and Sonnet doing the coding (with Haiku for trivial UI).

---

## Part 1 — One-time setup

Do these once per machine.

### 1.1 Prerequisites

| Tool        | Check                   | If missing |
| ----------- | ----------------------- | ---------- |
| Claude Code | `claude --version`      | `curl -fsSL https://claude.ai/install.sh \| bash` (Win: `irm https://claude.ai/install.ps1 \| iex`) |
| Git         | `git --version`         | macOS: `brew install git` · Win: `winget install Git.Git` · Linux: `sudo apt install git` |
| GitHub CLI  | `gh --version`          | see 1.2 |

Claude Code needs a paid plan (Pro/Max) or Console credits.

### 1.2 Install the GitHub CLI (`gh`)

The developer opens pull requests with `gh`, so it must be installed and
logged in.

```bash
# macOS
brew install gh
# Windows (open a NEW terminal afterwards)
winget install GitHub.cli
# Linux (Debian/Ubuntu)
sudo apt install gh
```

Confirm: `gh --version`.

### 1.3 Log in to GitHub

```bash
gh auth login
```

Answer:
1. **Account?** → `GitHub.com`.
2. **Protocol?** → `HTTPS`.
3. **Authenticate Git?** → `Yes`.
4. **How?** → `Login with a web browser`.
5. Paste the one-time code at `github.com/login/device`, approve.

```bash
gh auth status   # should say "Logged in to github.com as <username>"
```

**Headless server / SSH / CI?** Create a token at
`github.com/settings/tokens` (Generate new token, classic). Scopes: `repo`,
`workflow`, `read:org`. Then:

```bash
gh auth login --with-token < mytoken.txt
```

### 1.4 Set Git identity (once)

```bash
git config --global user.name  "Waseem"
git config --global user.email "you@example.com"
```

### 1.5 Drop the agent bundle into your repo

Copy `CLAUDE.md`, the `.claude/` folder, and the `docs/` folder into the
**root** of the repo:

```
your-repo/
├── CLAUDE.md
├── .claude/
│   ├── agents/      (project-manager, architect, developer, developer-junior, qa-specialist)
│   └── skills/      (project-management, software-development, qa-testing, frontend-design)
└── docs/agents/     (board.md + requirements/ architecture/ epics/ scope/ plans/ builds/ reviews/)
```

Commit:

```bash
git add CLAUDE.md .claude docs
git commit -m "Add Codetivelab agent team"
```

### 1.6 Verify the install

```bash
cd your-repo
claude --agent project-manager
```

Inside Claude Code:

```
/agents    → confirm all 5 agents appear (project-manager, architect,
             developer, developer-junior, qa-specialist)
/doctor    → confirm install health
```

Type `exit` to leave.

---

## Part 2 — Running the pipeline

### 2.1 Start as the PM

Always launch the session **as the PM**:

```bash
cd your-repo
claude --agent project-manager
```

### 2.2 The PM's first question

Before anything else, the PM asks:

> Is this **ongoing development** on an existing project, or a **new project
> from scratch**?

Tappable options. Pick one — the whole flow downstream depends on it.

### 2.3a Ongoing flow

Tell the PM what you'd tell a person. Terse is fine:

```
Project: naturesecret.pk
Task: the side-cart checkout button disappears after the COD app was removed. Fix it.
```

The PM will:
1. Inspect the repo and the affected modules / flows (delegated to the
   architect for the read-only exploration).
2. Ask a **grouped batch** of clarifying questions covering goal,
   boundaries, constraints, edge cases, **target UI languages** if any are
   added/changed, and — if relevant — which language / framework / service
   for any new piece.
3. Write a scope and show you a tight summary.

Reply with changes or approve:

```
Approved. Go ahead.
```

**Nothing proceeds past this gate without your yes.** After your approval,
the **architect drives the engineering loop** end-to-end — you won't be
asked anything else until there's a PR ready.

### 2.3b Scratch flow

```
New project: a vendor marketplace for second-hand musical instruments,
buyer + seller + admin. Web + mobile.
```

The PM will:
1. Ask **batched** requirements questions covering platforms, **frontend /
   backend / mobile languages**, **backend services** (DB, auth, storage,
   payments, email / SMS / push, analytics, hosting), third-party
   integrations, **target UI languages** (English, Urdu, etc. — drives RTL
   support and font picks), non-functional requirements, complexity tier,
   and the detail level you want in the spec.
2. Write `docs/agents/requirements/<project>.md` and show you a tight
   summary. Iterate to `REQ_APPROVED`.
3. Hand off to the architect to author
   `docs/agents/architecture/<project>.md` (project structure, DB schema,
   API contracts, integrations, **platform permissions for mobile and
   web**, **localisation strategy** — i18n libraries, locale files, RTL
   handling, fonts for non-Latin scripts, phase breakdown). You approve to
   `ARCH_APPROVED`.
4. Run phases one at a time — each phase is the architect-driven loop
   below.

### 2.4 What happens automatically after approval (per task / phase)

```
architect (Opus)         → reads source, plans EVERYTHING in extreme detail
                            (every file, every locale key + string, every
                             token, every error message), owns integrations
                             + permissions + localisation, partitions units
                             (tier: senior or tier: junior)
PM spawns developers per the architect's tier assignments
   developer(s) (Sonnet)  → execute the architect's plan EXACTLY for senior
                            units (parallel, isolated git worktrees)
   developer-junior (Haiku) → execute the architect's plan EXACTLY for
                              junior units (token swaps, copy edits,
                              spacing nudges, locale-string copies)
[PM merges the worktrees]
architect (Opus) verifies the build
   ├─ PASS → forward to QA
   └─ DEVIATIONS → Fix plan round N (with tier assignments) → back to devs
qa-specialist (Opus)     → deep review: every flow, UI consistency,
                            localisation, perms, integrations, quality bar,
                            acceptance criteria. Gathers ALL findings in
                            one batch.
architect (Opus) plans the fix round
   ├─ QA_PASS → architect signals which dev opens the PR
   └─ QA_REPORTED → Fix plan round N with per-item tier assignments → devs
                    fix → architect verifies → QA again (loop, capped ~3)
developer opens PR (architect-signalled) → architect verifies PR body →
   architect notifies PM → PM notifies you with the URL.
```

You can walk away during this. Come back and the PM reports the PR.

### 2.5 Track progress

- **Task board:** `docs/agents/board.md` — one row per task with status.
- **Artifacts:** `docs/agents/{requirements,architecture,scope,plans,
  builds,reviews}/`
- **Live agents:** `/agents` → **Running** tab; press **Ctrl-B** to background.

### 2.6 Review and merge the PR

The developer opens the PR but doesn't merge — that's your call.

```bash
gh pr view --web         # open the PR
gh pr checkout <number>  # pull it locally to test
gh pr merge <number>     # merge when happy (or merge in the browser)
```

The PR body contains objective, file-level changes, verification, the
acceptance-criteria checklist, and links to scope/plan/review.

---

## Part 3 — Common operations

**Run several developers on one flow.** Tell the PM up front: "split this
across parallel developers if you can." The architect partitions the work into
non-overlapping units and marks the independent ones; the PM runs one
developer per unit (each in its own worktree) and merges before review.

**Promote a unit to Haiku.** Trivial UI tweaks (token colour swap, copy edit,
spacing nudge, single-class CSS change) — ask the architect to mark them
`tier: junior` in the plan. Anything with logic, validation, state,
integrations, or new components stays Sonnet.

**Continue a previous task.** Re-launch as PM and reference the slug:
"Continue `naturesecret-side-cart-fix` — QA left two majors."

**Quick edits without spawning the team.** Use a normal Claude Code session
(`claude`); use `claude --agent project-manager` only when you want the full
pipeline.

**Raise code quality on a critical module.** Edit
`.claude/agents/developer.md` → change `model: claude-sonnet-4-6` to
`model: claude-opus-4-8` (slower/pricier). Revert when done.

**Save budget on a simple module.** Have the architect mark more units
`tier: junior` when genuinely safe.

**Tune the playbooks.** The skills' standards live in
`.claude/skills/*/SKILL.md` and `CLAUDE.md`. Edit those to change behaviour
across the whole team — changes pick up within the session for existing skill
files.

---

## Part 4 — Troubleshooting

| Symptom | Fix |
| ------- | --- |
| `claude: command not found` right after install | Open a NEW terminal (PATH). Linux: `export PATH=$HOME/.local/bin:$PATH` in `~/.zshrc`/`~/.bashrc`. |
| `gh: command not found` on Windows | Open a NEW Windows Terminal window. |
| Developer can't open a PR / `gh` auth error | `gh auth status`; redo `gh auth login`. Token scopes need `repo` + `workflow`. |
| PR command fails with "no commits" | Work must be on a feature branch with commits. Ask the developer to commit on `feat/<slug>` first. |
| Agents don't show in `/agents` | Files added mid-session — restart Claude Code, or recreate via the `/agents` UI. Confirm files are in `.claude/agents/`. |
| Skill content not applied | Confirm the skill folder name and the SKILL.md frontmatter `name:` match. Top-level dir adds need a restart. |
| Parallel developers collide on files | Architect's partition wasn't clean — tell the PM to run those units sequentially instead. |
| Fix↔review loop won't converge | PM caps at ~3 rounds and escalates. Architecture problem → back to architect, not another fix round. |
| Junior dev escalated repeatedly | The unit wasn't actually trivial. Re-tier as `senior` in the plan. |
| `STUCK` ping-pong | Architect must amend the plan and assign a FRESH developer — never the one that got stuck. |

---

## Part 5 — Scaling: large features & multiple tasks at once

### Large feature / module (ONGOING epic)

Tell the PM it's large and ask for a phase breakdown first:

```
Project: Nannies app
Feature: full nanny profile module (build, view, availability, rate).
This is large — read the code and break it into phases first. Don't build yet.
```

The PM (with the architect's input) writes an epic plan to
`docs/agents/epics/<feature>.md` with phases and dependencies, and asks you
to approve the breakdown. Then run one phase at a time:

```
Approved. Start Phase 1.
```
```
Phase 1 is merged. Start Phase 2.
```

Each phase is its own scope → plan → build → architect-check → QA → PR cycle;
the architect re-reads shipped code before planning the next.

### SCRATCH project

```
New project: <one-paragraph description>. Web + mobile + admin.
```

PM writes the requirements spec → you approve → architect writes the
architecture spec → you approve → phases run one at a time as above.

### Several tasks at the same time

Best run as **separate sessions**, one per task, each on its own branch
/worktree:

```bash
# task A
git worktree add ../repo-side-cart -b fix/naturesecret-side-cart
cd ../repo-side-cart && claude --agent project-manager

# task B (another terminal/tab)
git worktree add ../repo-nanny-edit -b feat/nanny-profile-edit
cd ../repo-nanny-edit && claude --agent project-manager
```

Monitor from one screen:

```bash
claude agents     # all sessions, their state, what needs you
```

WIP ≤ 2–3.

### Optional: agent-teams mode

For one big phase where frontend + backend + tests must coordinate, or to
run a parallel multi-lens review, the PM can spawn an **agent team**.
It's enabled in `.claude/settings.json`. Just ask:

```
Build Phase 2 as an agent team: one teammate on the form, one on the
schedule picker, one on tests. Have them coordinate.
```
```
Review PR #42 as a team: one on security, one on performance, one on tests.
```

Notes:
- Agent teams use **significantly more tokens** than subagents — use only
  when coordination (not just parallelism) adds value.
- One team at a time per session.
- Teammates read `CLAUDE.md` (so the quality bar still applies), but the
  agents' preloaded skills do **not** carry into team mode — the standards
  come from `CLAUDE.md` there.
- On macOS, install tmux (`brew install tmux`) for a separate pane per
  teammate; otherwise it runs in-process. To disable, remove the env line
  from `.claude/settings.json`.

### Monitoring commands

```
claude agents   # all background SESSIONS
/agents         # subagents in THIS session (Running tab) + Library
/tasks          # background items — attach/stop
Ctrl+B          # background the running task and keep typing
/rename         # name a session so it's identifiable in agent view
```

---

## Quick reference

```bash
# setup (once)
gh auth login
git config --global user.name  "..."
git config --global user.email "..."

# run the team
cd your-repo
claude --agent project-manager
#   then answer: ongoing or scratch?
#   then: "Project: <name>  Task: <what you want>"
#   answer batched questions → "Approved." → it ships a PR

# inside the session
/agents        # list / monitor
/doctor        # health check
Ctrl-B         # background a running task
exit           # leave

# review and merge
gh pr view --web
gh pr checkout <number>
gh pr merge <number>
```
