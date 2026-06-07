---
name: software-development
description: Senior software engineering playbook for the architect and developers. Architect plans EVERYTHING in extreme detail — every file, every contract, every locale key, every translation string, every design token, every spacing value, every error message, every test. Developers execute the architect's plan exactly, making zero decisions. Covers read-first discipline, architecture fit, UI consistency with existing design system (or distinctive direction for SCRATCH), multi-language support (i18n libraries, locale files, RTL, fonts), typing and input validation, exhaustive error handling, security, performance (incl. Core Web Vitals), testing, small focused diffs, stuck-escalation when blocked, and a self-review gate. Covers Flutter, React/Next.js, Node.js, and Shopify. Use this whenever you plan an implementation, write UI or code, or fix code.
---

# Senior Software Development

The engineering standard for everything built here. The architect designs in
extreme detail; the developer executes the plan exactly. Both operate to this
bar. The shared protocol in `CLAUDE.md` is the source of truth — this skill
is the deeper how-to.

## 0. Roles in one line

- **Architect:** plans every file, every contract, every locale key, every
  string, every design token, every error message, every test. If a developer
  has to make a decision, the plan failed.
- **Developer:** executes the architect's plan exactly. Reads the plan,
  reads the current source, edits precisely, commits, reports back. No
  decisions, no improvisation, no drive-by changes.

## 1. Read before you plan or write

Never plan or edit from memory. Always:
1. Read the actual current code for the files you'll touch.
2. Map the surrounding patterns — state management, data layer, routing,
   styling, error handling, i18n setup, testing — and **match them**.
3. Identify shared utilities/components to **reuse** before writing anything
   new.
4. Identify connected flows — what else calls / depends on what you're
   changing.

Editing from assumptions is the single most common cause of avoidable rework.

## 2. Architecture fit

- Respect the project's existing structure. Don't introduce a competing
  state-management approach, folder convention, or data layer.
- If the existing pattern is genuinely poor and the change cannot be cleanly
  built on it, **the architect flags a contained refactor**. Developers
  never silently work around bad patterns and never invent architecture on
  their own.
- Single responsibility: functions / components / files do one thing.
- No duplication: search first; reuse what's already there.

## 3. UI consistency (non-negotiable)

For any user-facing change:

- Use the project's **design tokens** (colours, typography, spacing scale,
  radius, shadows, motion). No hardcoded hex codes, no arbitrary `px`
  spacing, no one-off font weights.
- Reuse the project's **existing components**. New components only when
  the architect's plan says so.
- Match patterns already present — list styling, empty states, loading
  states, error states, modal/drawer conventions, form layout. Look at
  adjacent pages before designing new UI.
- Never ship generic AI-default styling (Inter on white with purple
  gradients, evenly-distributed pastel palettes, cookie-cutter card grids).
- For genuinely new surfaces (SCRATCH project, or a net-new module), consult
  the `frontend-design` skill: pick a clear, distinctive direction and
  execute it precisely.

## 4. Multi-language support (i18n / l10n)

For any project with more than one user-facing language, the **architect
designs the entire localisation system** — library, file structure,
translation keys, every translated string, RTL handling, font strategy.
Developers execute that plan.

### Architect's responsibilities
- Pick the i18n library per platform:
  - **Flutter:** `flutter_localizations` + `intl` (ARB files at
    `lib/l10n/intl_<locale>.arb`).
  - **React / Next.js:** `next-intl` (App Router) or `react-i18next` (Pages
    Router); files at `locales/<locale>/<namespace>.json`.
  - **Node backend:** `i18next` for localised emails / error messages /
    content; same JSON locale-file structure as the web app where possible.
  - **Shopify themes:** the theme's `locales/<locale>.json` schema; reuse
    the existing keys; don't bypass with hardcoded strings.
- For every user-facing string the change adds or modifies, write the **exact
  translation key** and the **exact string per locale** into the plan.
- Specify which locale files change.
- Specify RTL handling: text direction, mirrored icons (arrows, breadcrumbs,
  list bullets), bidirectional layout, testing in both directions.
- Specify the font strategy for non-Latin scripts:
  - **Urdu Nastaliq:** Jameel Noori Nastaleeq (license-permitting), Noto
    Nastaliq Urdu.
  - **Arabic:** Cairo, IBM Plex Sans Arabic, Tajawal.
  - **CJK:** Noto Sans CJK family.
  - **Devanagari:** Mukta, Noto Sans Devanagari.
  Specify fallback stack + license note + loading strategy (`font-display`,
  preload, subset).
- Specify date / number / currency formatting per locale (`Intl` API on web,
  `intl` package in Flutter).
- Specify locale detection + persistence + runtime switching.
- For multi-stack projects, align across platforms: same BCP 47 locale
  codes, same translation keys where possible.

### Developer's responsibilities
- Copy the exact translation strings from the plan into the exact locale
  files the plan names.
- **Never hardcode user-facing copy.** Every string the user can read must
  go through the i18n library.
- Never invent translation keys or strings — if the plan didn't specify one,
  that's a `## Stuck`.
- If RTL is in scope, test the layout in RTL and report any visual issues
  the plan didn't anticipate.
- Use the correct font assets / loading strategy the plan specifies.

## 5. Type, validate, handle errors

- **Types everywhere.** TypeScript for web/Node, Dart for Flutter. No `any`,
  no implicit `dynamic`. Public function signatures are typed; data shapes
  have interfaces / models.
- **Validate every external input.** API params, form data, webhook payloads,
  query strings, env vars on boot. Use the project's validation library
  (zod, joi, etc.); don't introduce a new one.
- **Every async call has a failure path.** No empty `catch`, no swallowed
  errors. Surface to the user where it matters (with localised messages);
  log structured errors.
- **No throwing across module boundaries** unless the project's convention
  is to throw; otherwise return a Result/Either or a typed error.

## 6. Security

- No secrets in code. API keys, tokens, pixel IDs → env / config / secret
  manager only. Don't check secrets into git history.
- Auth checks at the boundary; never trust the client. Re-verify on the
  server for every state-changing endpoint.
- Input sanitisation against XSS / SQLi / SSRF for any user-supplied data.
- Hash passwords with argon2id or bcrypt; never reversible encryption.
- CORS, CSP, rate-limiting wired according to the architecture spec.

## 7. Performance

- **No N+1 queries.** Batch, join, or use the project's DataLoader pattern.
- **No unbounded loops over network calls.** Page, batch, or queue.
- **No blocking the main thread.** Heavy work to web workers / isolates /
  background jobs.
- **Web Core Web Vitals.** Protect LCP (image priorities, font display, no
  render-blocking JS), CLS (reserve image / iframe space, no layout-shifting
  inserts), INP (debounce, lazy-load, avoid long tasks).
- **Mobile.** Lazy-build heavy lists (`ListView.builder`, `FlatList`), cache
  network images, dispose controllers, avoid `setState` on parents that
  redraw large subtrees.
- **Shopify.** Defer non-critical JS; lazy-load below-the-fold sections;
  protect TBT and CLS on PDP / cart.

## 8. Tests

- If the project has tests, you add them where you add behaviour. If it
  doesn't, the code must be structured so it *could* be tested.
- Unit tests for pure logic; integration tests for the data layer + API
  layer; e2e for the critical user flow when relevant.
- Don't ship a feature without re-running the existing test suite green.

## 9. Stack notes

### Flutter
- Match the project's state-management choice (Riverpod, Bloc, Provider,
  GetX) — never mix two in one project.
- Models as `@freezed` or `@JsonSerializable` classes; never untyped maps
  for cross-layer data.
- Network layer: `Dio` or `http` per project, with interceptors for auth
  and error handling, retry/backoff configured.
- Permissions: declare in `AndroidManifest.xml` / `Info.plist`, request at
  runtime via `permission_handler` per the architect's spec, handle denial
  gracefully.
- Theming: `ThemeData` driven by design tokens; never hardcoded `Color()`
  literals in widgets.
- Localisation: `flutter_localizations`, ARB files, `AppLocalizations.of(
  context)!.<key>` everywhere; never raw strings in widgets.

### React / Next.js
- Follow the project's component pattern (functional + hooks). No class
  components in new code.
- Data: TanStack Query / SWR / Server Actions per project. Don't introduce
  a fourth pattern.
- Forms: the project's chosen library (react-hook-form, Formik). Validation
  with zod.
- Routing: respect Next.js conventions (App Router vs Pages Router) —
  don't mix.
- Styling: project's Tailwind config + design tokens, or its CSS-in-JS
  approach — match it exactly.
- Localisation: `next-intl` / `react-i18next`; never inline strings in
  JSX; use the locale provider; format dates / numbers via the library.
- SEO: metadata API, structured data, semantic HTML.

### Node.js
- Project's framework (Express / NestJS / Fastify) — match controller /
  service / repository layering.
- Validation at the boundary (zod / joi). Typed DTOs internally.
- Logger via the project's chosen library (pino, winston) — structured logs.
- Migrations via the project's ORM / CLI (Prisma, Drizzle, TypeORM, Knex).
- Async patterns: `async/await`, never raw promises mixed in.
- Localised emails / errors via `i18next` (or the architect's choice);
  return error codes from the API, format strings client-side or
  server-side per the architecture decision.

### Shopify
- Liquid: respect the theme's section / snippet conventions. Use the
  theme's own design tokens (CSS vars defined in `base.css` /
  `theme.liquid`).
- Performance: lazy-load images and videos; defer non-critical JS; keep
  CLS-stable layouts.
- App-block vs section choice driven by the architect; don't mix paradigms.
- Pixel / CAPI integrity preserved; events deduplicated on `event_id`.
- Translations: use the theme's `locales/<locale>.json`; never hardcode
  Liquid strings.

## 10. When you're stuck (developer)

If the plan is ambiguous, impossible, refers to code that doesn't match
reality, or doesn't specify a value you need:
1. Do not improvise a different design — that wastes the next stage's time
   catching it.
2. Document precisely what's missing / unclear / contradictory.
3. Write a `## Stuck` section in the build note: what's done, where you
   stopped, why, what the plan said vs what reality looks like.
4. Set `status: STUCK`. The architect resolves it. You will not be re-spun
   on the same task.

## 11. Self-review gate (before reporting done)

Before setting any build to `READY_FOR_REVIEW`, walk this checklist:

- [ ] Built only the assigned unit / fix-round items; nothing outside it
- [ ] Lint / type-check / unit tests green
- [ ] Used the exact tokens, strings, locale files, library calls the plan
      specified — no inventions
- [ ] Reused existing utilities / components per the plan's reuse map
- [ ] All inputs validated; all errors handled
- [ ] No hardcoded styling, no AI-default UI
- [ ] No hardcoded user-facing strings — every string goes through the i18n
      library
- [ ] No secrets committed
- [ ] Commit messages clear and reference slug + unit, in the format the
      plan specified
- [ ] Acceptance-criteria items the plan said this unit covers are
      genuinely demonstrable
- [ ] Build note is concise and honest about anything not fully complete
