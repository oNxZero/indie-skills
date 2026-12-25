---
name: agent-workflow
description: How to set up a repo for Claude and how Claude works in it. Covers a lean CLAUDE.md that imports one rulebook, area skills with references loaded on demand, the owner-OK list for big calls, written merge delegation, a definition of done, a which-doc-to-update table, plain short reports, least code, leaving things better, honest QA status, recorded rejected directions, picking from history after repeated rejections, one-step instructions for third-party consoles, explicit yes for outward changes, a shared owner board, one chat per project, cheap subagents for search and vetting third-party skills or MCP servers. Use when starting a new project, writing or reviewing a CLAUDE.md or DEVELOPMENT.md, adding project skills, deciding what needs the owner's OK, or when the agent keeps redoing rejected work or reporting unclear status.
---

# Agent workflow

**Goal:** a new session reads two files and works the way the owner wants without being told twice. "Owner" here is the person whose project it is, whether or not they write code. Rules live in the repo, not in chat history.

## Repo layout for an agent

- `CLAUDE.md` holds one line: `@docs/DEVELOPMENT.md`. That file is the always-loaded rulebook. Keep it lean (it is read every turn); push detail into topic docs it links to.
- For a small project, `CLAUDE.md` itself can be the rulebook (about 50 to 80 lines of owner rules: commits, shipping, cost, content, how to talk to the owner, roles, where things are) with `docs/` owning each topic. Either shape works; what matters is one owner per rule.
- Dashboard-only settings (CDN rules, bot settings, redirect rules, DNS) get a table in the runbook with exact expressions, ideally with a read-only script that compares live settings to it. Otherwise a dashboard change or loss can't be noticed or rebuilt.
- Topic docs, each owning one subject: `PRODUCT.md` (who it is for, principles), `DESIGN.md` (tokens, components, rejected directions), `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DATA.md`, `docs/OPERATIONS.md`, `docs/TESTING.md`, `docs/ROADMAP.md`. Only create the ones the project needs.
- Area skills in `.claude/skills/<project>-<area>/SKILL.md` (frontend, security, deploy, data, cost). The `description` is the trigger, so it names the situations, not the theory. Long tables go in `references/` so they load only when needed.
- General skills (like these) are installed globally; a project skill only holds that project's files, ids and numbers and says "use with `<general-skill>`".
- In skill text, never put a dollar sign right before a digit: the skill loader reads dollar-zero, dollar-one… as argument slots and swaps in the user's words (a price table once read "Audit.02"). Write `USD 0.02`, and keep shell examples free of positional dollar variables. Files under `references/` are read as-is and are safe.
- Vendored third-party skills: keep upstream bytes unchanged, record source, licence, commit and date in a table, and say which project skill wins on conflict.
- A docs-check script validates links, anchors and skill frontmatter, so docs-only PRs still run something.

Templates: `references/development-md.md`.

## Rules the rulebook should state

1. **The bar.** "It works" is the floor. Done means the numbers are right, every state is designed, it looks intended on desktop and phone.
2. **Owner-OK list ("big calls").** Ask in chat first for: a new design direction or anything contradicting DESIGN.md; deleting user data or content; changing what auth or permissions mean; anything that costs money; DNS, registrar, payment or chat-platform settings. Everything else the agent decides and reports.
3. **Merge delegation, in writing,** with the date the owner gave it: the agent may merge its own PRs (which deploys) once required checks are green and UI was looked at in a browser; it then confirms the deploy and reverts if it failed. Never merge past a red check. Keep every skill in step with this (a deploy skill that still says "ask before merging" causes confusion).
4. **Branch, PR, merge.** Main stays deployable. Commit messages are imperative and plain. Docs change in the same PR as the behaviour (which-doc table in the template).
5. **Least code that works.** Delete before adding. No speculative options, abstractions or files.
6. **Leave it better.** When a page or module is touched, fix the small things in reach: a 10px label, a hard-coded colour, a missing empty state.
7. **Report briefly.** In the owner's language, short plain sentences, one line per item, no jargon. Only a real security, data or money risk gets one or two more sentences.

## Definition of done (adapt per project)

- [ ] Typecheck, lint, unit tests pass.
- [ ] Affected browser specs pass; new behaviour has a test, denied cases too for anything permissioned.
- [ ] Formulas have hand-worked expected values (`honest-testing`).
- [ ] UI looked at in a real browser at 1440, 390 and 320 px; empty, loading, error and stale states checked (`ui-quality`).
- [ ] No new hard-coded colours, sub-12px text or global stylesheet passes.
- [ ] Docs updated.

## Honest status

- Every check is reported as passed, failed, skipped or blocked, with the real command outcome. Never round a skip up to a pass.
- Some gates are not the agent's to close: payments, real OAuth sign-in, legal review, owner visual acceptance. Say they are open.
- "Deployed" means served: check the live version, not the deploy tool's message (`workers-app-deploy`, `ship-discipline`).
- Keep a dated "owner actions" table for things only a human can do (DNS records, token rotation, console settings, expiry dates).

## Stop redoing rejected work

- Record rejected design directions in DESIGN.md under "Don't", with the date. Without it, agents bring them back.
- Before a design iteration, write acceptance criteria with the owner. Without them, several versions in a row get rejected for reasons nobody wrote down.
- When the owner rejects a change, revert it as its own commit and mark the design withdrawn, not deleted.
- After two or three rejected versions in a row, stop inventing new ones. Render the earlier versions side by side from git history, let the owner pick, then improve that one.
- Show stills of every state, not videos, and look at every image yourself (including a subagent's) before sending it.
- **Visual work is reviewed locally before it ships.** Landing, design and animation changes stay on a local branch and preview until the owner says ship; "finish it" means finish locally, even where the project's rule is "always ship" (`landing-pages`).
- **No "done" or "good" without evidence.** Don't call anything complete without verifying it, or good without being able to back it up. Name what you checked (widths, states, frames, prices against config) and what you didn't.
- **Taste is judged by the result, not by a rule list.** A generic "remove AI tells" pass that also drops the mascot and the playful parts makes the page worse. Ask "is this clearly better than what is there?" and prefer additions and real proof over removal (`ui-quality`).

## Working with the owner

- **Third-party consoles (mail host, payment provider, DNS, OAuth):** never guess menu names. Read the vendor's own docs (ask for network access to their help site if it is blocked) or ask for a screenshot of the current page, then give one step per message with the exact labels. Guessed click paths were the fastest way to lose the owner's trust.
- **When an API can't do it, say so.** Don't reach for the nearest call that sounds similar: one did, reported success, changed nothing and reset other settings. Give the owner the exact clicks instead.
- **Name the legal risk before any outward action** (mail, ads, listings, data use), even when the owner asked for it. Cold outreach mails, for example, are illegal in Germany without consent (`privacy-legal`), and an agent that just writes them helps nobody.
- **Keep the skills current.** When the owner shares lessons (courses, videos, lists) or a trap costs time, write it into the matching skill, generic first, with the project only as an example.
- **Outward changes get an explicit yes for a concrete list.** For DNS, mail, payment or account settings, list each change in one line, then act on "yes, all" or the numbers named. "Make it perfect" is not enough, and permission checks will rightly block a vague bundle.
- **Check before you claim.** Before telling the owner something is wrong, read the project docs, board and earlier answers. The "issue" may have been settled weeks ago.
- **Keep a shared board** (an artifact or issue list): one card per item with a plain title, the commit, and what the owner must do. Columns: open, doing, done, canceled, plus a "waiting on you" view. Update it when work goes live, not later.
- **One chat per project.** When the owner moves a project to its own chat, stop touching it there. Hand over with a self-contained prompt: facts, what is done, what is left, no secrets. Old reminders that fire for a project another chat now owns are checked for relevance and reported, not acted on.
- **Secrets never pass through chat.** The owner enters keys in the platform's secret form or dashboard; you check that the secret names exist, never the values.

- **A cloud agent and the owner's local agent.** When only the owner's machine can deploy, the cloud agent writes one self-contained prompt: the exact commit, what to check before (schema diff, gate), the command, the checks after, and what to report back (version ids). Steps that need the owner's hands (a browser approval, a key in a local file) are said plainly as theirs: the cloud agent can't see the owner's files.

## Agents, models and tokens

- The main thread keeps judgement: design, security, data truth, architecture.
- Broad read-only searches go to a cheap explore agent; mechanical, fully specified work (renames, format sweeps) may go to a cheaper subagent. Never delegate judgement you will redo; don't spawn an agent for a few tool calls.
- Read line ranges and grep with `-n`; keep test and build output to its tail.
- Before adding any plugin, skill or MCP server: read every file, reject unexplained install scripts, hooks or daemons and anything that sends code to an unknown vendor. New hosts, keys or paid services need the owner's OK. Record rejected tools with the reason.

- When the owner asks for cheaper agents, the main thread plans, briefs and reviews. Brief each agent with the files it owns and the files it must not touch, so parallel agents never edit the same file. Review every diff: an agent rewrite once dropped two declarations (`hash`, `cache`), the build still passed because bundlers don't flag undefined names, and the feature threw at runtime. Run the feature in the browser before shipping; an agent's "build passes" is not a test.
- Restart every dev server a change runs through before verifying it end to end: a render worker started hours earlier kept serving old templates.

- Many agents on one content job: one shared brief file plus a per-agent list beats eleven long prompts. Give each agent its own scratch folder; generator scripts with the same name overwrote each other. Afterwards re-apply every patch centrally and review with scripts (banned patterns, real company names, sentences repeated across pages), then read a few by hand.
- Haiku is enough for read-only crawls and reports (status codes, links, overflow at 320 px, leftover German words in other languages); Sonnet fixes, each in its own worktree from main with `node_modules` linked. A worktree created without the link fails its build later, far from the cause.
- **Parallel fix sweep, worked example (a game site):** five worker agents at once (payouts, bots, two UI sweeps split by game list, retired pages), each in a manual worktree with linked `node_modules`, its own API, inspector and site ports, its own scratch folder, and one shared BRIEF file holding the hard rules, the local run commands and the report format. Merge each branch as it reports, run the whole test suite after every merge, look at the key screenshots yourself, then one deploy. Clean up finished worktrees; they fill a disk quietly.
- **Never describe a deliberate exclusion as done.** Leaving one kind of page out of a change and then telling the owner "the pages now do this" costs trust when they find the one that doesn't. Say what was left out and why in the same message.
- **Deploy approval is per deploy.** On a project where every push deploys, commits carry the skip-CI marker and a deploy is a manual dispatch after the owner's yes for that batch; a yes for one batch never covers the next. A yes given ahead ("ship it once it's done") covers exactly the work it names, once your own checks pass; don't ask again, and don't stretch it to anything else. Check for database migrations the pipeline does not apply before you dispatch.
- **Builder and judge are two agents.** An agent grades its own work 8 of 10. A second one that did not build it plays it like a first-time visitor, lists every moment of doubt, fixes them and names what is still weak. Then look yourself before the owner does.
- **"Perfect" from an owner means look again, not say done.** When they ask "done?", answer with what is live, what is only ready and what nobody has tested, in that order.
- Put the owner's words into the brief word for word, with what they mean for this agent. A paraphrase loses the point.
- Agents that share one machine take turns for browsers, renders and measurements (`flock` on one lock file), and stop only processes they started, by process id.
- Agent reports overclaim. Check the diff before shipping: "unused helper, can be deleted" was in use, "nothing committed" ran next to a still-running background render, and a fix to a matching rule silently broke a case the tests did not cover. Stop an agent that still has background work before you touch its worktree.

## Traps

- A long rulebook gets skimmed. If DEVELOPMENT.md passes a few hundred lines, move sections into topic docs or skills.
- Two sources for one rule drift. One owner per rule; others link to it.
- Evidence (screenshots, logs, QA output) goes in a git-ignored folder; only summaries go in PRs. A committed QA folder collects sensitive logs sooner or later.
- Parallel worktrees each need their own `.env` (own database, cache, port) and their own `node_modules`; a generated ORM client remembers the env of the checkout that last generated it.
- A "wait until the previous job is done" loop with `pgrep -f "ship.sh 251"` matches its own command line and waits forever. Wait on the real state instead (`gh pr view N --json state`), and start long chains as one background job: a job started with `&` inside a normal shell call dies when that call ends.
- Several agent PRs that each append to the same list (the test chain in package.json, rules at the end of a stylesheet) conflict on every rebase. Ship them through one queue that rebases, rebuilds generated files, tests and merges one PR at a time, and resolve "both added" conflicts by keeping both.
- Never rewrite a hand-formatted JSON or JS data file with `JSON.stringify`/`json.dumps`: one clean-up turned 180 sample files into 4,000 changed lines. Replace values as text. To undo such a rewrite, walk old and new parsed trees, collect the changed leaf strings and re-apply only those to the original text.

## Files

| File | Use |
| --- | --- |
| `references/development-md.md` | A DEVELOPMENT.md skeleton: bar, ground rules, owner-OK list, merge delegation, commands, code map, definition of done, which-doc table |
