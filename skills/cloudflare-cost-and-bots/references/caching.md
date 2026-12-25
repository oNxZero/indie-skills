# Caching renders at the edge

The cheapest render is the one you don't do. The pattern is a small **front Worker** that answers from cache, and calls the app Worker (via a service binding) only when it must.

## 1. Route table: what may be kept, for how long, with which parameters

```ts
const LIVE = 60, REFERENCE = 300, ARCHIVE = 86_400;
const shared = ["region"]; // parameters every page may read
export const pageRoutes: [RegExp, number, string[]?][] = [
  [/^\/$/, LIVE],
  [/^\/tools\/market$/, ARCHIVE, ["item", "quality", "city"]],
  [/^\/items\/[A-Za-z0-9_@]{3,120}$/, REFERENCE],
  // never: editors, account, admin, sign-in, anything per user, anything that must vanish at once
];
```

- **Only allowlist pages whose signed-out render is identical for every visitor.** A page that loads its data in the browser only changes with a deploy, so it can live a day.
- **Drop every parameter the page doesn't read,** from the key and from the request the app renders. `?utm_source=x`, `?zz=1` and cache-busters then all hit the same copy. Refuse very long queries and repeated parameters.
- **Add a test** that each page's own reads (server `searchParams`, client `useSearchParams`) are in its allowlist. Otherwise a signed-out visitor silently loses a parameter.

## 2. The key

```ts
const version = env.CF_VERSION_METADATA.id; // a new deploy starts a new cache
const key = new Request(`https://${url.hostname}/__page/${version}/${theme}/${region}${url.pathname}${keptQuery}`);
```

- Key only on what changes the render: the version, plus cookies the render reads (theme, region), each from a fixed set of values. Any other cookie value, or a look-alike cookie name, means "don't cache".
- **Bypass the cache entirely** for a request with a session cookie, a router or RSC fetch (`RSC`, `Next-Router-*`, `_rsc`), or a method other than GET.

## 3. Storing safely

Keep the response only if:

- the status is 200
- there is no `Set-Cookie`
- the body is complete (not cut off by a deadline)
- it carries no error marker
- it is under your size cap

If the page uses a CSP nonce, store it once and replace the nonce on every read, in both the HTML and the `Content-Security-Policy` header. Every answer must get a fresh nonce.

## 4. One copy for every location (D1)

The Cache API is per Cloudflare location, so a bot touring 100 locations makes 100 renders. Store long-lived answers (TTL ≥ 5 min) once more in D1:

```sql
CREATE TABLE page (key TEXT PRIMARY KEY, value BLOB NOT NULL, expires INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX page_expires ON page (expires);
```

```ts
const key = "v1:" + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cacheKey.url)));
// read: on a local miss, before calling the app
const row = await (env.PAGE_STORE.withSession?.("first-primary") ?? env.PAGE_STORE)
  .prepare("SELECT value FROM page WHERE key = ?1 AND expires > ?2").bind(key, now()).first();
// write: after the render, in waitUntil
await env.PAGE_STORE.prepare("INSERT OR REPLACE INTO page (key, value, expires) VALUES (?1, ?2, ?3)")
  .bind(key, pack(headers, body), now() + ttl).run();
// one write in ~50 also runs: DELETE FROM page WHERE expires <= ?1
```

- **Read the primary, and keep the database's read replication off.** A replica answered "not found" for pages the primary had held for hours, so far locations kept rendering.
- **Not KV:** KV caches "not found" in each location for its `cacheTtl` (≥ 60 s), so a page another location just stored still misses.
- A BLOB can come back as an `ArrayBuffer` or as an array of numbers, so accept both.
- Pack headers and body into one value (a 4-byte header length, the headers as JSON, then the bytes).
- On a global hit, also `cache.put` it locally.

## 5. Placement

```jsonc
// the app Worker's wrangler config
"placement": { "region": "aws:eu-central-1" } // or { "mode": "smart" }
```

- Put the rendering Worker next to its data (D1 primary, Durable Objects, an origin). Its isolates stay warm and its round trips are short.
- The front Worker still runs near the visitor and serves cached pages there.
- Placement applies to `fetch` handlers, including calls through a service binding's `fetch`. It does not apply to RPC methods.
- Measure p50/p90 CPU per render before and after.

## 6. Cheaper renders

- **Find the code that runs on every page:** the root layout, the header and search index, and large JSON loaded by every route. Make it static or move it out of the render.
- **Evaluate the server bundle at isolate start, not lazily on the first request.** Startup isn't billed; the first request is.
- **Keep data fetching parallel,** and batch the calls to your data Worker.

## 6a. Long TTLs and content that leaves public view

A list kept for an hour can still show something its owner just made private. Don't shorten the TTL; make removals skip the old copies:

- In the transaction of every write that could hide content, read a fingerprint of what is public before and after: per kind, the row count and the sum of row ids (`count(*) || ':' || total(rowid)` with the "is public" filter). A lower count, or the same count with a different sum, means something left.
- Only then bump a generation number in the store the edge reads (`INSERT … ON CONFLICT DO UPDATE SET value = max(excluded.value, value + 1)`). New content and edits that keep content public don't bump it, so the cache keeps working.
- Put the generation in the key of every list page. Each isolate reads it at most every few seconds, shares one read between concurrent requests, and reads the primary. If the read fails, render and keep nothing.
- Skip the fingerprint for hot read-only calls (the session check).
- Create the generation table in every local and test copy of that store too. Without it the edge rightly keeps no list page, and a cache test fails on deploy.

## 7. After a deploy

Warm only the pages kept a day or more, and only the few most visited. Warming short-lived pages is wasted CPU.

## 8. Emergency switch

Have one variable that multiplies every edge TTL by 10 (capped at an hour) for days when a crawl spikes. It changes nothing but cache lifetimes.
