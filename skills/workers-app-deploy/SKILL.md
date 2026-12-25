---
name: workers-app-deploy
description: Run a full app (Next.js via OpenNext, or any framework) on Cloudflare Workers with D1 and Durable Objects, and deploy it safely. Covers the edge-plus-app Worker split, render in plain Workers and keep Durable Objects for state, bundle and startup CPU budgets, schema migrations across a local Postgres and production SQLite, one-way migrations and roll-forward, deleting Durable Object classes in two releases, deploy order and checking the served version, rollbacks, dashboard variables that deploys overwrite, wrangler config gotchas, GitHub Actions minutes and permission traps, and mail and DNS setup. Use when deploying, adding a migration or binding, changing wrangler config or CI workflows, a deploy "succeeded" but nothing changed, or when rolling back.
---

# Apps on Cloudflare Workers: build and deploy

For the bill and bots, use `cloudflare-cost-and-bots`. This skill is about shape and shipping.

## Shape

- **A small edge Worker** (cache, budgets, redirects) in front of the **app Worker**, joined by a service binding. The edge answers hits; the app renders only on a miss. A fresh isolate's first render of a large app cost 0.3 to 0.8 s of CPU against 30 to 40 ms warm.
- **Render in a plain Worker; keep Durable Objects for state.** A per-session Durable Object that rendered pages billed 43 to 250 s of wall time per request against 0.6 s of CPU, about USD 7 to 8 a day, until rendering moved out.
- Pin the app Worker near its data with `placement`; keep D1 read replication off for anything that must see its own writes; KV is eventually consistent per location.
- **Heavy work in its own Worker behind a service binding.** PDF rendering (react-pdf, Yoga as a real `.wasm` module, pdfkit's browser build) went into `<app>-render`: no route, `workers_dev: false`, `preview_urls: false`, its own `limits.cpu_ms`, fonts through an `assets` binding pointed at the font folder. The main Worker stays small and fast to start, and only it can call the renderer. Deploy the bound Worker first (the main Worker's binding needs it), in CI and in the dry-run bundle check.
- **Workers Paid is per account, not per Worker.** Every project in the account shares the one plan and its included CPU and requests, so a second project adds straight to the overage of the first; estimate its cost per visit before moving work server-side.
- One code path, two backends: `export const x = (args) => databaseService("x", args) ?? localX(args)`; locally it runs against Postgres, on Cloudflare inside the data Durable Object's transaction.

## Budgets that fail the PR

- Worker size: 10 MiB gzip is the paid limit; set a stricter PR budget per Worker (for example 4 MiB app, 1.25 MiB data) so a dragged-in JSON file or library fails review.
- Startup CPU: a deploy fails above about 1 s of startup (error 10021). No large `JSON.parse`, table build or regex compile at module scope; memoize on first use.
- A dynamic `import()` of a large module can make the bundler wrap it so the engine parses it twice; rewrite to static after the build and fail if the pattern changes.

## Migrations

- A schema change is a set: the ORM migration (additive), regenerated SQLite schema, a numbered SQL file plus a version-bump upgrade step in the Durable Object constructor, and tests on both runtimes.
- **Never edit an applied migration.** The private store migrates one way; an older data Worker cannot run on a newer schema. Roll forward.
- A new table for an optional feature: let the code treat "no such table" as "nothing there yet". Then migration and deploy can go in either order, and a rollback needs no second thought. Applied by hand through the API instead of `wrangler d1 migrations apply`: also add its row to `d1_migrations`, or the next run applies it again.
- Index changes that depend on new values: deploy the code that writes the new values first, then switch the indexes.
- Delete a Durable Object class in two releases: first make it inert, then a `deleted_classes` migration in its own release (it blocks rollback past it).

## Deploy

1. Order: data Worker, then app Worker, then edge Worker. Tag each version with the commit SHA.
2. **Deployed is not served.** A deploy reported 100% while the previous version answered for about 20 minutes. Return the version in a response header, wait up to five minutes, and confirm it, plus the version id in observability.
3. Probes from CI or cloud machines get challenged by your own bot rules; report "blocked" as a warning, smoke-test from an unchallenged machine.
4. **Diff from what is live, not from your clone.** With each version tagged by its commit (`wrangler deploy --tag <sha> --message "git <sha>"`), list what lies between the live commit and the one you ship, and check it for schema changes. A stale local clone can report hundreds of commits when the live version is five behind.
5. **Know which Worker serves each file.** robots.txt and other static files came from the edge Worker, so an app-only deploy left them old.
6. Cache keys include the version id, so each deploy starts cold and never mixes script chunk names. Warm only long-lived pages, with a user agent that marks itself as a bot.

## Deploying without CI

- **Failed checks that never ran** ("recent account payments have failed", jobs with no steps) are a billing block, not red tests. Run the full local gate, say so in the PR, and deploy by hand.
- **A rejected token (`9109 Invalid access token`):** list the account's tokens through the API (`GET /accounts/{id}/tokens`: name, status, last used). A token that is not on the list was deleted or rolled; an expiry date in a local file proves nothing.
- **`wrangler login` instead of a token:** run it in the owner's own terminal, approve in a browser on the same machine within about 100 seconds (it answers on a localhost port), then deploy with `CLOUDFLARE_API_TOKEN` unset. A cloud agent can't do this step; hand it to the owner.
- Verify the served version after the deploy (step 2 above) and write the version ids down.

## Rollback

- `wrangler rollback` for the app Worker, after checking schema compatibility and that security fixes are not undone. Roll back edge and app together: cached pages name that build's script files.
- The data Worker rolls back only to a build for the same schema version.
- Emergency bypass: point the custom domains straight at the app Worker.
- Test restore paths before you need them (Durable Object point-in-time recovery and D1 time travel give 30 days).

## Config gotchas

- Variables set in the dashboard are overwritten by every deploy. Keep switches in repo config or CI variables.
- Secrets survive deploys. Upload them from a local env file through a script that never prints them; never in the wrangler config.
- Scripts often parse `wrangler.jsonc` as plain JSON: no comments.
- Local dev with a service binding: run each Worker in its own `wrangler dev` process (the dev registry connects them). Passing several `-c` configs to one process changed the request URL, so the app's exact-Origin check refused every POST.
- The wrangler dev registry is global per machine, across worktrees: a second copy of the render Worker started in another worktree took over the service binding and renders answered 502. Give parallel local stacks their own Worker names.
- `wrangler dev` vars: a fresh random `AUTH_SECRET` per start invalidates everything encrypted with the old one (two-factor secrets of test accounts). Keep the local test secret in a scratch file and reuse it.
- Static assets redirect paths with `@`, `(` or `)` to percent-encoded forms; a proxy that re-encodes them loops. Avoid those characters in file names and route folders.
- Disable workers.dev and preview URLs on production.
- Next.js: read the installed version's docs in `node_modules/next/dist/docs` before using an unfamiliar API. Custom caches that rely on Next internals (Vary list, RSC key, router markers) get tests against the installed version. Turn link prefetch off unless measured: a prefetch is a render.
- A missing export in a build-time module swap was only a warning, so every render threw behind a 200. Make the build fail on missing exports.

## CI (GitHub Actions)

- A called reusable workflow cannot get more permissions than its caller. A mismatch makes every deploy end in `startup_failure` while merges "succeed". After any workflow permission change, confirm a deploy ran.
- A colon followed by a space inside an unquoted step `name:` ("Deploy render Worker (first: the main Worker binds to it)") is invalid YAML. The workflow fails in 0 s as "workflow file issue", nothing deploys, and the merge looks fine. Parse every edited workflow (`python -c 'import yaml; yaml.safe_load(open(f))'`) before pushing.
- Free-plan Actions minutes are a budget (2,000 a month). A 15-minute schedule alone needs about 2,900, and Actions stops. Use the platform's cron for frequent checks; nothing on Actions more often than hourly.

## Mail and DNS

- Email sending needs the domain onboarded and verified, and destinations verified. Until then, forms say sending is unavailable instead of pretending.
- SPF, DKIM, DMARC at the DNS host; start DMARC at quarantine and tighten to reject once reports are clean. App mail from the Worker's mail binding passes DMARC by DKIM (its SPF passes on a bounce subdomain), so check DKIM alignment before reject, and keep Reply-To on the brand's own address (`email-and-domains`).
- DNSSEC: publish the DS record only after re-reading it. To roll back, remove the DS at the registrar first and wait out its TTL before turning signing off.
- Bot settings can block verified search crawlers: a "block AI training" setting answered 403 to Googlebot and the sitemap failed in Search Console. Read security events after every bot setting change.
