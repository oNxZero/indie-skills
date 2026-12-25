---
name: honest-testing
description: Tests that catch real bugs and reports that tell the truth. Covers the suite layout (types, lint, unit, browser, integration, full gate), hand-worked expected values for formulas, a failing test before every fix, denied-case tests for permissions that also prove the database did not change, cache leak tests, structural guard tests, Playwright and CI quirks (hydration waits, per-request loopback addresses, font-dependent baselines, time-bomb fixtures), accessibility sweeps, testing the production runtime, and reporting passed, failed, skipped and blocked honestly. Use when writing or fixing tests, setting up CI gates, a test is flaky, a bug is fixed, or when reporting test results in a PR.
---

# Honest testing

**Rule:** a test earns its place by failing when the product is wrong. A report earns trust by naming what did not run.

## What to write

- **Every bug fix ships with a test that fails before the fix.**
- **Formulas:** write expected values by hand (or as exact rationals) before running the code. Never generate a fixture with the function under test; that only proves the code equals itself.
- **Permissions:** for each allowed path, add anonymous, unrelated user, wrong role and revoked member. Assert the status, a body that discloses nothing, and that the database did not change. Keep one allowed control case so a broken path cannot pass as "denied".
  - Run the app's real request handler in process (a Worker's default `fetch`) against `node:sqlite` built from the migrations and an in-memory object store. No server, about a second, fits in CI.
  - Put a marker string in every piece of the owner's data and assert it never appears in a stranger's answer. Snapshot every row with the owner's id (plus their stored files) before and after.
  - Strangers include the owner's own dead sessions: forged cookie, made before a password change, 2FA still pending, expired, past the absolute limit.
  - Control cases catch broken fixtures: when the fixture stored session hashes in another encoding than the app, every request was refused, and without controls that reads as hundreds of passing denials.
  - Use ids in the shape the route accepts, or the refusal is about format, not ownership.
  - Write budgets stop a cap test before the cap: a 300-per-5-minutes write limit hid a 500-entry cap. Fill to just below the cap directly in the database, then fire the parallel requests.
  - Prove it: plant bugs one at a time (drop an owner check, accept 2FA-pending sessions, remove a cap, skip a signature check, widen a webhook tolerance) and see each fail. A planted bug in a second layer the first layer already blocks won't fail; say so in the PR.
- **Caches:** warm as user A, request as B and as anonymous; check headers and payload.
- **Structural guards:** the cached route list matches its TTL table; every module swapped at build time exports what the app imports; the shell's client imports pull in no server-only or validation library; every page is on the accessibility list.
- **Cost guards:** a test fails when a cached route is dropped or its TTL shortened.
- **Text generators** (letters, summaries built by rules): run the generator over every sample dataset the project has times a few real inputs (say, every sample CV times three job ads for a cover-letter generator) and fail on brackets, `undefined`, double punctuation, length out of range, or any finding from the project's own wording checker. The checker is a free oracle; it catches repetition and claims the source data doesn't support.
  - A generated claim ("I know task X from my work") needs strict evidence: every long word of the requirement in one CV entry. Loose word overlap had a cardiology nurse "knowing" ventilated patients.
  - German example of grammar traps in generated text: company names need articles and case ("bei Städtisches Klinikum"). Use constructions that need none: "mein Arbeitgeber ist X", colon lists, quoted labels („Weiterbildung X“), and turn the ad's "unsere Station" into "Ihre Station".
  - Bans on known bad strings miss new shapes. Also collect every distinct sentence shape (digits to N, quoted labels to „…“) across all samples and read a slice of them; an independent review that ran the samples found "arbeite ich als Elternzeit", a pupil's "Abschluss (… Klasse 10)" and "bringe ich 6 Jahren … mit" after hundreds of letters had passed every ban.
  - Fallbacks invent facts: with no position in the ad, falling back to the person's own title made a baker apply "als Bäcker" for an office job. No value found means the sentence goes without it.
- **Case-insensitive typo lists flag the correct spelling.** A rule "E-mail → E-Mail" with the `i` flag matched every correct "E-Mail" in every CV. Drop hits equal to the right form, and test the checker on clean sample texts.
- Don't add checks whose only output is a report.

- Test a new UI value through the whole path to the server. A server that cleaned design values against the old list of three steps silently turned every new slider value back to 1, so the new sliders changed nothing on the page. When the UI gains a range, the server's cleaning gains the same range and a test for it.
- When screenshots are too small to judge, measure: an overlay was proven aligned by comparing its highlighted pixel rows with the page's pixel rows (equal to 0.1 % of the page), and wrong by the same check before the fix.

- Prove a fix test reproduces the bug: run it against the old code (point it at another checkout with an env variable) and expect exactly the reported failures, then against the fix.
- A failing check can be the check. In one day three alarms came from the test itself: a made-up save with a wrong field showed "NaN", a recorded run did not fit the online step, a fast-forwarded run was rightly refused by the cheat check. Find out which side is wrong before touching the product, and build fixtures by the product's own code where you can.
- **Never pass a list of test files that can be empty.** `node --test $(grep -l sounds test/*.ts)` found nothing, so Node ran every file in the test folder, solver scripts included, and those overwrote the recorded runs. Check the list first, keep scripts that write out of the test folder, and look at `git status` after a run.
- **A rule that goes away breaks tests for a good reason or a bad one.** After the clock against bots was removed, tests that jumped the clock forward emptied the room instead of playing a move. Read each failure before adapting it: most only needed another way to move on, one showed a real hole (bots that fell asleep).
- A feature that needs data from other people is empty on the live site at first. Look at the live numbers after the deploy and tell the owner what they will see today and what makes it appear, instead of "it's live".
- When server and client keep a copy of the same table (levels, prices, limits), one test compares the two.
- Amounts computed from the clock drift by a cent while the test runs; compare with a tolerance and match the formatted text loosely.
- Before testing a stylesheet change by swapping the file in, check the page really loads it: the landing page had its CSS inlined at build, so the swapped file never applied.

## Suite layout

- Typecheck, lint, format check, unit tests, browser tests, a database integration suite on a disposable database, and one full local gate that runs them all.
- A small core browser set runs on every PR and deploy. Any spec guarding a permission, or a flow that once broke production, joins it.
- Two runtimes (Node plus Postgres locally, Workers plus SQLite in production) diverge: run the production-path flows on the real runtime before deploy and record divergences as debt. A date comparison through the ORM once matched nothing on SQLite only.

## Browser tests that don't flake

- Wait for hydration and for the element to be visible before the first click.
- Fix races, not timings: an auto-opening dialog raced a permissions test until the race was removed.
- If the app checks `Origin`, set the auth URL in the test env to the same origin or every mutation answers 403.
- Harnesses that give each request its own loopback address defeat per-address rate limits; pin one address through a test-only header the harness strips.
- Visual baselines depend on font rasterization: regenerate them on the CI runner, not locally.
- Fixtures that depend on "now" (a 24 h freshness window) are time bombs; build them relative to the run time.
- Skip a spec per environment with a named reason (`test.skip(cloudflare, "needs the local mail log")`), and add the opposite test for that environment when behaviour differs.
- In cloud containers, point Playwright at the preinstalled browser (`executablePath`) instead of reinstalling.
- An agent's preview browser that is hidden stops drawing: screenshots return the last frame and scrolls time out. Check layout with measurements in the page (`scrollWidth`, element boxes, row heights) and look at screenshots only while the pane is shown.

- **Animated numbers** (digits that roll, split into spans) break text matching. Give the number an `aria-label` with its final value and assert on that.
- **Expected values by script when the arithmetic is long.** A hand-summed total of fractional units was wrong in the test, not the code. Work it out in a separate small script from the source data (never by calling the code under test) and paste the result with the steps.

## Accessibility

- A list of every page, run through axe at desktop and phone widths, failing on serious or critical. A new page must join the list.
- Also check: one `h1`, no skipped heading levels, one `main`, skip link, focus rings, reduced motion, keyboard reach for every hover control.

## Measuring on the live site

- **Never type into the owner's real documents.** Signed in as the owner, create a test document through the API, measure in it, delete it, and list before and after to show only it went.
- **End to end:** wrap `fetch` for the one endpoint (start, headers, done, bytes) and watch the element that changes (MutationObserver), then make a few real edits. On one editor: 400 ms debounce + 140 to 210 ms server and download + 50 ms drawing = 0.6 s. The debounce was the biggest part.
- A script that prepares saved data sees another page than a new visitor ("Continue" instead of "Play"). Give clicks a short timeout and take a picture before the first one, so a wrong label costs seconds.
- Automated browsers fail bot checks (Turnstile error 600010), so a signed-out path can't be measured there. Measure through a confirmed account and add the known differences by calculation, labelled as such.
- A browser tool without network throttling can't measure slow mobile. Say "calculated" next to those numbers.

## Performance numbers

- Lighthouse only against a production build, at least three runs, report median and range. Dev-mode and uncompressed local numbers are invalid.
- Gate CI on deterministic budgets (bundle size, startup CPU), not noisy benchmarks.

## Test accounts and limits in scripts

- A script that signs in with two-factor must wait for the next 30-second step after enrolling: the server's replay protection rejects the code that enrolment just used, and the run fails with "code wrong".
- Several agent sessions share one checkout and its local database: give your `wrangler dev` its own state with `--persist-to <scratch dir>` and apply the migrations there. The shared local D1 was migrations behind and threw "no such column" on login. Mark a local test account verified with `wrangler d1 execute --local --persist-to … "UPDATE users SET email_verified_at = …"` instead of reading mail.
- After a rebuild the browser may still show the 404 it got while the dev server restarted; navigating to the same URL with another `#hash` does not reload. Call `location.reload()`.
- Repeated local runs fill the app's own rate-limit counters (admin unlock, renders, logins) and the next run sees "too many attempts". Clear those keys in the local database between runs instead of loosening the limits.
- Money logic without provider keys: run the webhook handlers against an in-memory SQLite (`node:sqlite`) built from the real migration files, with a fake provider client that returns fixed objects, and assert the rows (full refund ends access and cancels once, partial refund keeps it, repeated and late events change nothing). Test the endpoint separately with events you sign yourself: missing, wrong, tampered and 10-minute-old signatures must fail. Keep the handler test in CI.

## Security reviews and attack tests

- **Several reviewers, each with one angle,** in parallel: get around the last round's fixes; business logic and races (fire parallel requests with `Promise.all` against every cap); black-box HTTP (methods, bodies, headers, look-alike emails, caching, errors); client, renderer and supply chain. One generic "find bugs" pass finds less.
- **Attack only a local copy.** Local test accounts, local database edits to set up states (a paid purchase, a full ceiling), never production. Give every reviewer that rule in the brief.
- **Each finding is checked in the code before fixing**; reviewers' reports come back confident either way. Fixes are verified by replaying the reviewer's own attack script, not by reading the diff.
- **Verify the attacker's claim as hard as your own.** Some findings of a pentest round could not be reproduced and were dropped; others were worse than described. Reproduce, then fix, then show that the new test fails on the old code.
- **An external retest tests the live site at one moment.** Map each of its findings to what's deployed now; some were already fixed, some need new work, some are intentional (several valid reset links at once, so a stranger can't keep breaking yours) and get a written reason.
- **Captchas:** never solve one, not even your own. Use the provider's test keys locally (always pass, always fail, forced challenge) and ask the owner to try the real flow once.
- **Performance claims** come from the live platform's own numbers (`wrangler tail` CPU per request, PageSpeed screenshots from the owner), not from a local run alone; local and live differed 3–8 times for CPU-heavy renders.

## Reporting

- Count and name the tests that ran and failed in every PR; list skipped steps and why.
- Passed, failed, skipped, blocked. Never round a skip to a pass.
- A suite with known stale baselines or secret-dependent specs keeps a dated list of known failures; it is not "green".
- Name what no machine checked: whether it is fun, how it feels on a real phone, how it sounds. Tests and bots don't answer that, so ask the owner to try it.
- Fixture sessions don't prove real OAuth, payments or the live deploy. Those stay open until checked by hand.
- CI gotchas: bot-authored runs may need approval before they execute; a gate that skips re-running checks for a tree a green PR already tested is fine only if nothing changed; when in doubt run everything.
- After a batch of fixes, send one tester whose only job is to prove each shipped claim end to end in a real browser on phone and desktop. On one day it found 7 of about 30 fixes that passed in code but not for a person: a touch tap fires `mouseleave` and cleared a highlight, a `setTimeout(0)` reset lost the race against the first keystroke, a message rendered behind the page.

