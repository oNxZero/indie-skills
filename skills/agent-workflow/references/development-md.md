# DEVELOPMENT.md skeleton

Root `CLAUDE.md` is one line: `@docs/DEVELOPMENT.md`. Fill in the angle brackets and delete what the project does not need. For shipping, version and changelog rules, add the section from `ship-discipline/references/claude-md-template.md`.

```markdown
# Developing <Project>

How this codebase is worked on. Read this before changing anything; read PRODUCT.md and DESIGN.md
before changing anything a user sees.

## The bar

<Project> aims to be <the best X>. "It works" is the floor. A feature is done when its numbers are
trustworthy, its states are all designed, and it looks intentional on desktop and phone.

## Ground rules

1. **Data truth.** Never fabricate <prices, stats, activity>. Missing stays missing. See docs/DATA.md.
2. **Server-side authority.** Every read and write of private data re-checks ownership and role
   against current database rows on the server. See docs/ARCHITECTURE.md#security-model.
3. **One design system.** Tokens and components from DESIGN.md. Never reintroduce a rejected direction.
4. **Cost aware.** <Plan and budgets>. Measure before and after anything heavy.
5. **Secrets stay secret.** Never print, commit or copy `.env*` values. Use the wrapper scripts.
6. **<Framework> version.** <Breaking-change note and where the installed docs are.>

## How to work

- **Own the change end to end.** Build, test, fix and push to a branch.
- **Get the owner's OK first on big calls:** a new design direction or a change that contradicts
  DESIGN.md, deleting user data or content, changes to auth or permission semantics, anything that
  costs money or touches DNS, registrar, payment or <chat platform> settings.
- **Merging is delegated (owner, <date>).** Claude may merge its own PRs to `main` (merging deploys
  to production) once every required check is green and UI changes were inspected in a browser.
  It then confirms the deploy and reverts if it failed.
- **Branch → PR → merge.** Keep `main` deployable. Clear imperative commit messages.
- **Least code that works.** Delete before adding. No speculative abstractions, options or files.
- **Report briefly.** Short plain sentences, one line per item, no jargon.
- **Leave it better.** Fix the small things in reach of what you touch.
- **Update the docs in the same PR** (table below).

## Commands

| Task | Command |
| --- | --- |
| Install | `<npm ci>` |
| Dev server | `<npm run dev>` |
| Types / lint / format | `<...>` |
| Unit tests | `<...>` |
| Browser tests | `<...>` |
| Full local gate | `<...>` |

## Code map

| Path | What lives there |
| --- | --- |
| `<src/app>` | <pages and API routes> |

## Definition of done

- [ ] Typecheck, lint and unit tests pass.
- [ ] Affected browser specs pass; new behaviour has a test (denied cases too, for anything permissioned).
- [ ] Formula changes have independent expected values.
- [ ] UI checked in a real browser at 1440 and 390 (plus 320 for overflow); empty, loading, error and stale states checked.
- [ ] No new hard-coded colours, sub-12px text or global stylesheet passes.
- [ ] Docs updated.

## Skills

| Skill | Use for |
| --- | --- |
| `<project>-frontend` | Any page, component, style or copy change |
| `<project>-security` | Auth, sessions, permissions, APIs, private data, secrets |
| `<project>-deploy` | CI, deploys, migrations, rollbacks |

## Which doc to update

| You changed… | Update |
| --- | --- |
| Product scope, users, principles | PRODUCT.md |
| Tokens, components, layouts, design rules | DESIGN.md |
| Runtime, bindings, data flow, security model | docs/ARCHITECTURE.md |
| An API route | docs/API.md |
| Data sources, imports, coverage | docs/DATA.md |
| A formula | docs/FORMULAS.md |
| CI, deploy, secrets, DNS | docs/OPERATIONS.md |
| Test suites or commands | docs/TESTING.md |
| Something shipped, broke or got planned | docs/ROADMAP.md |
```

## DESIGN.md: the "Don't" section

```markdown
## Don't

Tried and explicitly rejected. Do not bring these back.

- <Direction> (<date>): <one line why>.
```

## ROADMAP.md: entries that teach

Write "broke" entries the day something breaks: what users saw, the cause, the fix, the guard that stops it coming back. These become the "traps" lines in skills.
