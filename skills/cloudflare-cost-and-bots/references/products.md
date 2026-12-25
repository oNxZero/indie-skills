# What each product bills, and how to pay less

All of these are Workers Paid numbers, per month. They were checked against developers.cloudflare.com in late 2026, so confirm the current figures before quoting a bill. Each section gives the meter, the traps, and the fixes, biggest first.

## Workers

**Meter:** requests (10 M included, then $0.30/M) and CPU time (30 M ms included, then $0.02/M ms).

- **Wall time is free.** Waiting on `fetch`, D1 or a Durable Object costs no CPU. Only your own JavaScript does: parsing, rendering, hashing, (de)compressing, JSON.
- **Static assets are free and unlimited** when served by Workers Static Assets, unless the Worker runs first.
  - Keep `run_worker_first` off (or limited to the few paths that need it).
  - Put images, fonts, JS, CSS and prebuilt HTML in assets, not behind Worker code.
- **Requests the WAF stops never invoke a Worker.** Challenges, blocks and rate limits are the cheapest answer for bots.
- **A response from the cache still invokes a Worker that sits on the route.**
  - For whole static pages, prefer assets or Cache Rules on a zone route without a Worker.
  - Otherwise, answer from the Cache API at the very top of the handler, before any imports run work.
- **CPU per request rises with:**
  - cold starts on big bundles
  - parsing large JSON
  - server-rendering full pages
  - `crypto` on large bodies
  - regex on large strings
  - re-creating clients on every request

  To fix them:
  - hoist clients and parsed config to module scope
  - precompute at build time
  - stream instead of buffering
  - parse only what you read
- **Service bindings:** a call through one is not billed as another request, but its CPU is. Merge hops that only forward.
- **Cron triggers** count as invocations. A `* * * * *` cron that does real work is 43,200 runs a month. Run it as rarely as the data really changes.
- **Set a CPU limit** (`limits.cpu_ms`) on Workers that should be cheap. A runaway loop then fails fast instead of billing.

## Durable Objects

**Meter:**

| Item | Included | Then |
| --- | --- | --- |
| Requests | 1 M | $0.15/M |
| Duration | 400 k GB-s | $12.50/M GB-s |
| SQLite rows read | 25 B | $0.001/M |
| SQLite rows written | 50 M | $1.00/M |
| Storage | 5 GB-month | $0.20/GB-month |

What counts toward these meters:

- every `fetch`, RPC call and alarm is a request
- each WebSocket connection is a request
- incoming WebSocket messages bill at 20:1
- outgoing messages are free

- **Duration is wall time while the object is in memory,** billed at 128 MB per object. Anything that keeps it awake bills:
  - open requests
  - `setTimeout` or `setInterval`
  - pending `waitUntil`
  - outbound `fetch` waits
  - WebSockets accepted with `accept()`
- **Use the WebSocket Hibernation API** (`ctx.acceptWebSocket`). An idle object that can hibernate is not billed for duration.
- **Use alarms, not timers,** and schedule them only when there is work. One alarm per object per real event, never a "tick".
- **Batch.** One RPC that does five things beats five RPCs: they are five requests and five wakes. Send writes in groups.
- **Don't proxy page renders or upstream polling through an object.** Keep objects for coordination and per-entity state. Read-mostly data belongs in D1, KV or the cache.
- **Cache reads in the caller.** For data that changes rarely, put a short Cache API or in-memory TTL in front of the object.
- **Rows read count index and table rows scanned,** not rows returned. Index the columns you filter on, and check with `EXPLAIN QUERY PLAN`.
- **Deletes count as writes.** Expire data in bulk with one statement on an indexed `expires` column.
- **Rate limits:** per-IP counters in Durable Objects cost a request per hit. Use the Workers Rate Limiting binding instead (free, approximate, per location).

## D1

**Meter:** the same rows-read and rows-written prices as Durable Object SQLite (25 B read and 50 M written included), plus storage (5 GB included).

- **Scans cost more than rows returned.** `SELECT … WHERE col = ?` without an index on `col` reads the whole table every time. Each query's `meta.rows_read` shows what it cost; log it for hot queries.
- **Writes cost 50× more per million than reads.** Avoid write-per-view counters: aggregate in memory, the cache or Analytics Engine, then write once a minute.
- **`INSERT OR REPLACE` on a row with indexes** writes the row and every index entry. Fewer indexes on write-heavy tables means fewer rows written.
- **Read replication is off by default.** Turn it on only after you've checked that reads of just-written rows don't need the primary. For a shared cache store, keep it off and read with `withSession("first-primary")`.
- **Batch statements** with `db.batch([...])`: one round trip, one transaction.

## KV

**Meter:**

| Item | Included | Then |
| --- | --- | --- |
| Reads | 10 M | $0.50/M |
| Writes | 1 M | $5.00/M |
| Deletes | 1 M | $5.00/M |
| Lists | 1 M | $5.00/M |
| Storage | 1 GB | $0.50/GB-month |

- **Writes are 10× reads.** KV is for read-heavy, rarely changing data. Never write per request.
- **`cacheTtl` on `get`** caches the value in the location. That cuts latency, but each `get` still bills as a read.
- **Missing keys are cached too.** A key written elsewhere can look absent for up to `cacheTtl`, so KV makes a poor shared page cache.
- **`list` is a write-priced operation.** Keep an index key instead of listing on hot paths.

## R2

**Meter:**

| Item | Included | Then |
| --- | --- | --- |
| Storage | 10 GB-month | |
| Class A (writes, lists) | 1 M | $4.50/M |
| Class B (reads) | 10 M | $0.36/M |
| Egress | free | |

- **Serve public objects through a custom domain with caching,** so repeat reads hit the cache, not Class B. Set `Cache-Control` on upload.
- **`list` is Class A.** Don't list on a hot path.
- **Infrequent Access** storage is cheaper per GB but adds a retrieval fee per GB and higher operation prices. Use it only for data that is rarely read.

## Observability

Workers Logs, Logpush and Tail have their own included amounts and overage. Check the current numbers on the Workers Logs pricing page.

- **Sampling:** set `observability.head_sampling_rate` (for example 0.1–0.2) on busy Workers, and keep one structured line per interesting event instead of many `console.log`s.
- **Errors are worth more than successes.** Log every error, and sample the rest.

## Zone (CDN, WAF, cache)

- **Free plan limits:** 5 custom WAF rules and 1 rate-limiting rule. Bot Fight Mode is free. Super Bot Fight Mode, WAF managed rules and more rules need Pro or higher.
- **Cache Rules** can cache HTML at the edge without a Worker. They work for pages that are identical for every signed-out visitor and served by an origin or assets.
- **Tiered Cache** (free, Smart topology) cuts origin fetches. It does not help Worker-generated responses that use the Cache API, which is per location.
- **AI Crawl Control** and `robots.txt` handle polite crawlers. The WAF handles the rest.
