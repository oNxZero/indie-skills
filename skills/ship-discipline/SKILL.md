---
name: ship-discipline
description: Finish every change the same turn it is made: commit with one plain imperative sentence, push, deploy, verify live, update the public changelog and FAQ, keep version numbers sane and prune old builds from the CDN. Use whenever a change should go live, when writing commit messages or changelog entries, when bumping a version, when setting up a project's CLAUDE.md shipping rules, or when the owner says "ship it", "deploy", "make it live" or "release".
---

# Ship discipline

**Rule:** a change that should be live is not done until it is committed, pushed, deployed and checked on the real site or build. Do it in the same turn, without asking first, unless the owner said not to ship or the change is local-only (scratch, docs, rule files, comments).

If the project has its own CLAUDE.md shipping rules, they win. This skill is the default when it has none, and a template for writing them.

## The loop

1. Make the change. Build or type-check locally.
2. Commit only the files you changed. Message: one sentence, imperative, says what changed **for the user**, ends with a period. `Keep players and items on the new chunk when a full chunk is resent.` Not `fix bug`, not `refactor ChunkHandler`.
3. `git push origin HEAD` (or, when the project has CI and branch rules, push a branch, open a PR and merge once every required check is green; see `agent-workflow` for merge delegation). Never merge past a red check. Never force-push. Never skip hooks (`--no-verify`). Never commit `.env` or anything with a secret.
4. Deploy with the project's real deploy command. A push alone often deploys nothing (disabled workflows, manual pull scripts).
5. **Verify live**: fetch the page or API from outside (through the CDN), check the new text, the new hash, the service status. Report what you saw, not what should be true.
6. Update the public changelog and any FAQ answer the change contradicts. Ship that too.
7. Update the owner's tracker if they keep one.
8. Report in plain words: what changed for users, where it is live, anything not verified.

## Commit messages

- One sentence, imperative mood, user-facing effect, period at the end.
- Changelog-only commits: `Changelog: <sentence>`.
- No jargon a user would not understand when the change is user-visible. Internal changes may name the internal thing.

## Changelog rules (a pattern that worked)

- **One feed file** that every surface reads (site home, `/changelog`, the app's update screen). Never a second list.
- Entries: `{ tag, at, text }`. Tags per product (`client`, `launcher`, `website`). `at` in unix **seconds** (a 1970 date means someone wrote milliseconds, or the reverse).
- Format: `"Client vX.Y | Sentence. | Sentence."`; website entries have no version.
- **One note per tag per week.** Already a note this week? Fold the new sentence in and bump `at`. Keep the newest three weeks per tag; cap the file.
- Each part is one plain sentence a user understands. No dashes as punctuation, no internal names, no code names.
- Skip the changelog for rule files, admin tools, internal APIs, deploy glue, refactors with no visible change.

## Version rules (a pattern that worked)

- Public versions have two numbers, the second 0 to 9: `2.9` then `3.0`. Never `2.10` or `3.1.6`. Users read them; keep them short.
- Read the current version from the source files, never from a doc. If the number lives in two places, keep them equal and check both.
- A weekly cadence (one bump per product per week) is a good default, but if the owner wants a tested build out now, bump and ship now; mention it in one line.

## Keep the CDN small

After each release keep only the **latest two** versions of each product on the server (current plus one rollback). Delete older installers, archives and their `.blockmap` or `.sha` side files. Never delete third-party runtime files (mods, runtimes, frameworks) that the app downloads. Keep any legacy path old clients still use.

## Traps

- "Pushed" is not "deployed", and "deployed" is not "served". Check the deploy really ran and the live response carries the new version; a platform can keep answering with the old version for many minutes.
- Compare the live files with a local build of the same commit, byte by byte, then open the changed feature like a visitor. Ask for `/game/`, not `/game/index.html`: hosts that tidy addresses answer the second with an empty redirect, which looks like a different file.
- A CDN can serve the old file for hours. Purge the changed URLs, then fetch through the CDN to confirm.
- New static files may 404 until the app server restarts (Next.js `public/`).
- Never chain `pkill -f '<pattern>'` with later steps in one shell command when the pattern appears in that same command line: it kills its own shell.
- Shared checkouts: other sessions may be editing. Stage files by name, never `git add -A`, never stash or reset someone else's work.

- Squash-merging a Dependabot PR may start no CI or Deploy run on main (GitHub treats it as a bot event). Check `gh run list --commit <sha>`; if empty, start CI by hand, wait for green, then start Deploy (a deploy that follows CI by `workflow_run` only fires after a push-started CI).
- Design and landing work is the exception to "always ship": it stays local until the owner says ship (`landing-pages`).
- Look at which branches start a deploy. When the live site is shipped from a work branch, a `main` that fell behind and still triggers the deploy puts the old site live with one harmless push. Bring `main` up to date or take it off the trigger list.
- Two merges in quick succession cancel the first CI run, and its Deploy shows as "skipped". That is not a failure: watch the CI and Deploy of the newest commit, picked by its SHA, never "the latest run".

## Files

| File | Use |
| --- | --- |
| `references/claude-md-template.md` | A drop-in "Always ship" section for a new project's CLAUDE.md |
