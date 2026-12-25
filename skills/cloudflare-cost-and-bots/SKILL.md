---
name: cloudflare-cost-and-bots
description: Cut a Cloudflare Workers bill and make bots cost nothing. Measures CPU, requests, renders, Durable Object, D1, KV and R2 usage per hour, finds which pages, queries, crawlers and code paths drive them, and applies the fixes in order: WAF challenges, edge cache with normalized keys, one global copy in D1, placement, hibernating Durable Objects, indexed queries, batched writes, cheaper renders. Use when building a new tool or site on Cloudflare Workers (a cheap-from-day-one checklist), when a Cloudflare bill or usage alert fires, CPU or Durable Object requests climb, scrapers crawl a site, a Worker feels slow or costly, or before changing caching, wrangler config, storage design or firewall rules.
---

# Cloudflare cost and bots

**Goal:** the plan's included usage and nothing on top. Bots should meet a cache or a challenge, never a render.

**Method:** measure first, change one lever, then measure a full hour after. If the project has its own companion skill or ops notes (Worker names, zone and rule ids, earlier numbers), read them first and follow them where they are more specific.

| File | Use it for |
| --- | --- |
| `scripts/cost-report.mjs` | Hourly CPU and requests per Worker, plus a 30-day projection against the plan |
| `references/measure.md` | Ready queries: GraphQL usage, Workers Logs per request, firewall events, a render log |
| `references/bot-rules.md` | The scraper rule, hosting ASNs, other rules worth a slot, and how to change a rule safely |
| `references/caching.md` | Front-Worker cache, key normalization, the D1 global copy, placement, cheaper renders |
| `references/products.md` | What Workers, Durable Objects, D1, KV, R2, logs and the zone each bill, their traps, and the fixes |

## 0. A new tool on Cloudflare: cheap from day one

Building the cache and the bot rules after the bill arrives takes weeks. Start with these:

- **Static first.** Pages with no per-visitor content are static assets (free, unlimited). Live numbers load in the browser from a cached JSON route, so the HTML itself can be kept a day.
- **Every public server-rendered page ships with its edge-cache entry:** a TTL and the query parameters it reads (§4). A test fails when a route is dropped or its TTL shortened.
- **5 minutes or more wherever the content allows,** so the page also lands in the one global copy. Short TTLs only keep a copy per location: a crawler spread over many locations then makes a render per location per TTL. Keep private content correct with an invalidation key (a counter bumped when something leaves public view, added to the cache key), not with a short TTL.
- **No write per visit.** No view counters, no "last seen", no cache write on a hit. Aggregate first.
- **Nothing heavy per request:** clients (ORM, SDK) once per isolate, auth loaded only when a session cookie is there, no big JSON parsed per request.
- **Crons only as often as the data changes,** with their resume point stored where the job writes.
- **robots.txt and the bot rule before launch:** disallow sign-in, account, API, sort and filter URLs, and the SEO-tool crawlers you don't want (`small-site-seo`); the scraper rule, Bot Fight Mode and a rate-limit binding (§4, `references/bot-rules.md`).
- **Measure the first week:** CPU per page view, renders per page per day, a daily cost log and a budget alert. A new project on an account adds to every other project's bill.
- **Once live, at most one deploy a day:** every deploy starts the cache cold.

## 1. Budget (Workers Paid, per month)

Check current numbers at developers.cloudflare.com/workers/platform/pricing.

| Resource | Included | ≈ per hour | Over |
| --- | --- | --- | --- |
| Worker requests | 10 M | 13,900 | USD 0.30 per M |
| Worker CPU (all Workers) | 30 M ms | 41,700 ms | USD 0.02 per M ms |
| Static asset requests | unlimited | | free |
| Durable Object requests (WebSocket messages in at 20:1) | 1 M | 1,390 | USD 0.15 per M |
| Durable Object duration (wall time in memory) | 400 k GB-s | | USD 12.50 per M GB-s |
| D1 / DO SQLite rows read | 25 B | | USD 0.001 per M |
| D1 / DO SQLite rows written (deletes count) | 50 M | 69,000 | USD 1.00 per M |
| KV reads / writes | 10 M / 1 M | | USD 0.50 / 5.00 per M |
| R2 Class A / Class B | 1 M / 10 M | | USD 4.50 / 0.36 per M |

**What usually drives the bill:**

- **Server renders.** Each one costs CPU and often a few database or Durable Object calls.
- **Upstream waits don't count.** Waiting on an upstream API is wall time, not CPU.
- **Durable Object wall time.** A Durable Object bills wall time while anything keeps it in memory: a request, a timer, `waitUntil`, a pending call, an `accept()`ed WebSocket. Never render, poll or hold timers in one.
- **Storage operations.** Unindexed D1/SQLite queries (rows *scanned* bill, not rows returned), a write per view, KV writes per request, R2 lists on a hot path.

## Quick wins (check these first, most take minutes)

- [ ] **Bots:** Bot Fight Mode on; a WAF rule challenges signed-out page GETs from hosting ASNs or without `Accept-Language` (`references/bot-rules.md`). On the free plan Bot Fight Mode can't skip paths, so it can challenge a payment provider's webhooks: on a site that takes payments, leave it off or check webhook deliveries right after switching it on.
- [ ] **Budget alert:** Manage Account → Notifications → "Usage Based Billing" for Workers, at a low amount, so a surprise bill can't build up unnoticed. The owner sets it.
- [ ] **Static assets:** served by Workers Static Assets with `run_worker_first` off (free), not by Worker code.
- [ ] **Logs:** `head_sampling_rate` below 1 on busy Workers.
- [ ] **Crons:** none running more often than the data changes.
- [ ] **CPU limits:** a `limits.cpu_ms` cap on Workers that should be cheap.
- [ ] **Hibernation:** Durable Object WebSockets use `ctx.acceptWebSocket`, and there are no `setInterval`s in objects.
- [ ] **Indexes:** hot D1 queries filter on indexed columns (`EXPLAIN QUERY PLAN`, `meta.rows_read`).
- [ ] **Counters:** no write per page view; aggregate, then write.
- [ ] **Edge cache:** signed-out HTML is cached with a key that drops unknown query parameters.

## 2. Measure

Run the report. It needs a token with *Account Analytics: Read*.

```bash
CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/cost-report.mjs --hours 24
```

Through the Cloudflare MCP server, run the same GraphQL from `references/measure.md` §1 instead.

Then answer, with numbers:

1. **Which Worker and which hours?** Is the deploy hour in the window? It is always high when cache keys include the version id.
2. **Renders per hour, and CPU per render (p50/p90)** from Workers Logs (§2 of measure.md).
   - Many renders means a cache or bot problem.
   - Costly renders mean cold isolates or heavy code. Compare the same page's CPU when it is the first request of an isolate and when it is not: 400–850 ms against 60–120 ms means cold isolates are the bill, not the render.
3. **Which paths and query strings render, and how often?** Use the render log (§4). If the logs redact queries, log the normalized query yourself.

**Traps**

- **Sampled counts.** With `head_sampling_rate` below 1, counts are a sample.
- **No hit rate in the render log.** Hits are not in it. Judge by renders per page per deploy.
- **Daily reports lag.** A report of "yesterday" mostly shows the code before last night's deploy. Read the last few hours per hour before judging a fix.
- **Check the window.** A helper that ignored its end-time setting compared 48 hours with 24. Sampled counts also differ between two queries of the same window; compare shares, not raw counts.
- **Prove it is new.** Before blaming a new visitor group, compare its share with the day before, same hours.
- **Cloudflare's own fetchers.** Requests with the user agent `nginx-ssl early hints` are Early Hints prefetches. They can show as many 504s on one page and never reach a Worker, so they cost nothing and no person sees them. Don't chase them.
- **Your own rules challenge you.** A cloud CI or agent machine is on a hosting network, so your own WAF rules challenge it, and `*.workers.dev` may be blocked from it. To see what a Worker sees, use a throwaway cron Worker (§5).

## 3. Diagnose

| Symptom | Likely cause |
| --- | --- |
| Same path rendered again and again although it is "cached" | Query varies (bots walking every `?id=`); key includes something per request; the shared copy isn't read (wrong key, D1 replica lag, KV negative caching) |
| p50 ≫ a warm local render (e.g. 200–800 ms against 30–40 ms) | Cold isolates: traffic spread over many locations |
| CPU climbs with no rise in people | A crawl. Look at countries, ASNs, user agents |
| Durable Object duration high, requests low | Something keeps objects awake (timers, long `waitUntil`, sockets `accept()`ed without hibernation) |
| Durable Object requests high | A call per page view or per item; no batching; per-IP rate limiting in objects; alarms as a tick |
| D1 rows read in the billions | A hot query without an index (a full scan per request), or rate-limit checks that `COUNT` rows per request (§4, item 6) |
| D1 rows written or KV writes high | A write per request (view counters, "last seen", cache writes on every hit) |
| R2 Class A high | `list` on a hot path, or rewriting objects that didn't change |
| A cron run costs hundreds of ms | State kept in isolate memory (a resume point, a cursor) is lost on the fresh isolate most cron runs get, so each run redoes the full job. Store the resume point where the job writes (the Durable Object) and read it first |
| A big share of CPU from one named search crawler | It obeys robots.txt. Weigh the users it sends; with the owner's OK, disallow it there (no WAF rule needed). AI vendors run separate agents for training, search and a user's own fetch (ClaudeBot, Claude-SearchBot, Claude-User; GPTBot, OAI-SearchBot, ChatGPT-User), and robots.txt matches each name on its own: turning away the trainer leaves the search crawler in (on one site a search crawler was about a third of page CPU while the same vendor's trainer was disallowed) |
| A pass-through Worker or RPC entrypoint costs tens of ms a call | A client built per call (an ORM like Prisma parses its whole schema each time: 35 ms a read against 2–3 ms reused). Build it once per isolate from the `env` binding and reuse it; check in `wrangler dev` that a second request works |
| One Worker's hourly CPU jumps on a handful of requests | Check what ran then before cutting: GraphQL `workersInvocationsAdaptive` grouped by `datetimeHour` and `scriptName` (`cpuTimeP50`/`P99` are microseconds). A very expensive hour can be a few dozen renders of an old build during your own live tests |
| Total CPU above what your Workers add up to | Other projects on the same account share the plan's allowance. Group by `scriptName` before cutting |
| A group keeps reaching pages that a challenge rule covers | Read that rule's firewall events by action. Many `managed_challenge_bypassed` (a clearance cookie from an earlier pass) and `..._solved` for one group means it passes challenges, usually headless Chromium on home proxies. Another challenge then only slows real people: cache the pages it reaches instead. Signs: one exact user agent and language, a thin spread over many home and mobile networks, `sec-ch-ua` naming only "Chromium" (no "Google Chrome"), loads the sign-in page but never calls the auth API. Raising the page's TTL so it lands in the global copy is usually the fix |
| A page with a short TTL renders many times an hour although it is cached | Its TTL is below the global copy's floor, so each location renders its own. Raise it to the floor where the content allows |
| A very old browser version on many requests | A scraper's fixed user agent. Real Chrome updates itself, so a version years old can be challenged (`references/bot-rules.md`) |
| Requests high, CPU per request tiny | Static files going through Worker code, or bots on cheap paths: assets and WAF |

**Signs of a scraper on proxies:**

- countries spread worldwide
- residential networks
- odd or ancient user agents (a 2004 Safari with modern `Sec-Fetch-*` headers)
- an `Accept-Language` that doesn't fit the user agent
- every query variant of a page, in order

## 4. Levers, biggest first

1. **Edge cache for signed-out pages** in a front Worker (Cache API). See `references/caching.md` §1–3.
   - Allowlist routes, each with a TTL and the query parameters the page reads.
   - Drop every other parameter from the key *and* from the request the app renders.
   - Key on version id plus the few cookies that change the render.
   - Never cache `Set-Cookie`, sessions or per-user content.
   - Give each answer a fresh CSP nonce.
2. **One copy for every location.** The Cache API is per location, so also keep long-lived pages (≥ 5 min) in D1, keyed by a hash of the cache key (§4).
   - Read the **primary** (`withSession("first-primary")`) and keep D1 read replication **off**.
   - Don't use KV: it caches "not found" per location.
3. **Placement.** Put the rendering Worker next to its data: `"placement": { "region": "aws:eu-central-1" }` or `{ "mode": "smart" }`.
   - This keeps isolates warm and database calls short.
   - It applies to `fetch` handlers, including through a service binding, but not to RPC methods.
4. **Challenge bots with a WAF custom rule** (`managed_challenge`). A challenged request never reaches a Worker. See `references/bot-rules.md`.
   - Target signed-out GETs that aren't verified bots, from hosting ASNs, with no `Accept-Language`, or opening query URLs from outside the site. List pages with filters count as query URLs: crawlers walk every filter combination, and each one is a page no one else asks for.
   - A verified crawler that keeps coming after robots.txt turns it away (some ignore it for a day or more) needs its own clause outside the `not cf.client.bot` part, by user agent, leaving `robots.txt` and other files open.
   - Also turn on Bot Fight Mode, block AI crawlers you don't want, and add a rate-limit rule.
5. **Cheaper renders.** Profile a warm render.
   - Evaluate the server at isolate start, not lazily on the first request.
   - Evaluate the hot routes' page and layout modules at start too: in a Next.js app on OpenNext, the first request of a route paid ≈ 300 ms just evaluating its modules, and preloading about ten hot routes cut cold renders by 40–45 %. Startup grows, and Cloudflare refuses a deploy whose startup (parse plus evaluation) passes 1 s, so preload a measured list, keep it in a budget check, and never preload every route. CI's startup check read ≈ 1.35× local and swung by 150 ms between runs (463–610 ms for the same build), so preloading only the middleware can be the safer choice.
   - Look for quadratic first-use work: an index built with `[...list, item]` in a loop cost 64 ms on one page; `push` cost 5 ms.
   - Cut work every page repeats, and keep big data out of the render path. The root layout runs on every page: import the auth library there only when a session cookie is present (`await import(...)`), so signed-out cold renders skip it (≈ 65 ms each in one app).
   - Keep clients (ORM, SDK) per isolate, never per request or per call.
6. **Storage that bills by the row or call** (`references/products.md`):
   - Index what you filter on.
   - Batch D1 statements and Durable Object calls.
   - Aggregate counters before writing.
   - Hibernate WebSockets.
   - Use alarms only when there is work.
   - Rate-limit with the Workers Rate Limiting binding, not Durable Objects.
   - **Rate-limit counters in D1 are a cost of their own.** A limiter that inserts a row per attempt and checks `SELECT COUNT(*) … WHERE key = ? AND at > ?` bills every counted row on every check (a site-wide budget of N an hour reads up to N rows per request, refused ones included) and 3 written rows per allowed request (table plus two indexes), again on cleanup. Spread over many addresses, a bot network would have cost more in D1 than in CPU. Fix: the Rate Limiting binding before any query, and site-wide ceilings in **one row per window**: the row's value is window start plus count, `UPDATE … SET at = at + 1 WHERE key = ? AND at < start + max`, else `INSERT … WHERE NOT EXISTS`, and if that insert lost a race, the `UPDATE` once more. A refused request then costs one indexed read and writes nothing. Test it exact under 60 parallel calls on `node:sqlite`.
   - **Count a ceiling alongside the work, not before it.** Start the counter write in parallel with the render and await it after; once it reports full, the isolate refuses for 30 s without asking again. One database round trip less per request, and at most one render per isolate passes a full ceiling.
7. **After a deploy, warm only long-lived pages,** and only the most visited.
8. **Emergency switch:** one variable that multiplies every edge TTL.
9. **Fewer deploys.** Each deploy starts a new cache, so every kept page renders again. Group changes into one or two deploys a day when cost matters.

**CPU-heavy work in a Worker (rendering, images, PDFs):**

- **The clock doesn't move during CPU work** (`Date.now()` and `performance.now()` only advance on I/O), so timing phases inside a deployed Worker shows zero. Time the phases locally, then read real cost per request live with `wrangler tail <worker> --format json` (`cpuTime`, `wallTime`). Live CPU was 3–8 times the local numbers and varied a lot with cold isolates: the same request took 2.2 s once and 3.5 s the next time.
- **WebAssembly codecs are slow there.** mozjpeg (`@jsquash/jpeg`) cost about 0.7 s CPU per A4 page at 144 dpi; deflate through the native `CompressionStream` with a PNG "Up" predictor was about 4 times faster. Encode only small areas (a photo) with a WASM codec.
- **Profile stages before optimising.** Run the same libraries in Node, warm, with `performance.now()` around each stage and a few real documents. A free PDF preview split into layout and PDF by the template library 45 %, rasterising 18 %, palette 17 %, compression 10 %, text positions 5 %. A photo looked costly in one run and cost 2 ms in an interleaved comparison: compare variants alternately, not one after the other. When no stage you control is big, stop and say so.
- **Check the client before proposing a server cache.** The editor already kept its last 12 results keyed by the exact request (undo, switching back), so the "cache repeats" idea was already done.
- **Set `limits.cpu_ms` from the measured live worst case with headroom** (5 s to 15 s for long documents). Only CPU actually used is billed, so the cap protects against runaway work without costing anything.
- **Worst-case math before choosing a ceiling:** ceiling per hour × CPU per job × 720 hours, plus requests. Give the owner that number. An owner who prefers "no surprise bill" over headroom keeps cost-bearing ceilings low until real traffic nears them; then propose the raise together with a budget alert.

**Re-measure per path after every lever.** A WAF rule often fixes what a planned rework was for: after the query challenge, three tools went from hundreds of renders a day to a handful, and their browser-side rework was dropped. Data bundled twice (React server and SSR layers) looked big in the bundle but only costs CPU on pages that parse it (≈ 7 ms); measure before reworking client components around it.

## 5. Change safely

- **Firewall rules:**
  - Keep the exact expression in code with a test.
  - Have the apply script refuse a live rule that differs.
  - PATCH the live rule by id in the same change, read it back, and compare.
  - Watch the firewall events for 20–60 min.
  - Smoke-test from a home connection, not a cloud machine.
- **Cache changes:**
  - Add a test that every parameter a page reads is in its allowlist.
  - Add a test that responses with `Set-Cookie` or a session are never stored.
- **Verify after each lever:** compare one full hour after with the same hour before. Look at CPU, renders, and p50/p90 per render.
- **Keep a daily cost log** in the repo (`docs/COST_LOG.md`, newest first): CPU per hour per Worker, night and afternoon, the month so far, what changed (PRs, rules, settings), what drives cost, next. A day's numbers mean little without what shipped that day, and a month of entries shows which levers paid off.
- **Schedule the daily check** as a fresh session with a standalone prompt that reads the log first and adds the next entry in a docs-only PR (one that doesn't deploy). A scheduled session may not carry the Cloudflare connector: give the prompt a fallback, such as the environment's proxied API token for account data, and have it stop rather than guess when it can't measure. It may lack repository write access too, so check the first run actually opened its PR; if not, bind the schedule to a session that has both GitHub and Cloudflare.

## 6. Ask the owner first

These need the owner's OK:

- challenging or blocking a new class of visitor
- TTLs users would notice (private content still listed, new content showing late). Lists of user content can live for an hour while the item's own page stays uncached, so "private" takes effect there at once
- deleting stored data
- anything that costs money
- DNS or registrar changes

Placement, replication and logging changes are fine within an agreed cost goal; say what changed.

## 7. Report

Keep it short, in plain words:

- **Per hour:** CPU against the budget, renders, and p50/p90 per render.
- **What bots still reach:** the pages and queries.
- **Status:** what is live, what is pending, and when the next full-hour check is.

Use real numbers only, and label estimates.
