# CLAUDE.md template: shipping rules

Copy into a new project's CLAUDE.md and fill in the angle brackets. Keep it short: the agent reads it every session.

```markdown
## Always ship

After any change that should be live, finish in the same turn: commit, `git push origin HEAD`,
then deploy. Do not wait to be asked and do not ask first.

Skip only for local-only work (scratch, rule or doc files, comments-only) or when the owner says
not to ship. Never force-push. Never skip hooks. Never commit secrets (`.env` stays out).

Deploy:
- **<service>:** commit, push, then `<deploy command>` on <host alias>.
- **<app>:** push to `main` puts a build on beta; tag `vX.Y` promotes that same build to stable.

Verify: `<curl or smoke command>` must show the change through the CDN.

## Versions

Two numbers, second 0 to 9 (`2.9` then `3.0`). Source of truth: `<file>` (and `<file>`; keep equal).

## Changelog

The only feed is `<path>/changelog.json`. Tags: `<a>`, `<b>`. Newest first. `at` is unix seconds.
One note per tag per week: edit this week's note instead of adding one. Keep 3 weeks per tag.
Format: `"<Product> vX.Y | Sentence. | Sentence."`. Plain user-facing sentences, no dashes.
If a change contradicts an FAQ answer, update it in every language.

## Commits

One plain imperative sentence saying what changed for the user, ending with a period.

## CDN

After a release keep only the latest 2 versions of each product under `<path>`.
Never delete <third-party runtime files>.

## Things that bit before

- <one line per trap, added the day it bites>
```

## Why each rule exists

- **Same-turn ship:** half-shipped work is the most common source of "I thought that was live". The owner should never have to ask "did you deploy it?".
- **No ask-first:** asking costs a round trip for something already decided by the rule. The agent still asks before anything destructive or outward-facing that the rule does not cover.
- **Things that bit before:** every trap gets one line the day it happens. This list is the most valuable part of the file after a year.
