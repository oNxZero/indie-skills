---
name: cloudflare-vps-site
description: Run a site hosted on your own server (VPS, Next.js, nginx) behind Cloudflare so it is cheap, fast and hard to hit directly. Covers edge-caching HTML that is identical for every signed-out visitor, cache keys and TTLs, robots.txt, one free rate-limit rule, origin lockdown (Full strict TLS, Authenticated Origin Pulls, loopback-only internal routes), and purging only the changed pages on deploy with a safe full-purge fallback. Use when putting a self-hosted site behind Cloudflare, adding cache rules, writing a deploy purge step, when the origin is overloaded by crawlers, or when deploys show stale pages. For Cloudflare Workers bills use cloudflare-cost-and-bots instead.
---

# Cloudflare in front of a VPS site

For a site on your own server there is no per-request Worker bill. The cost of not caching is origin CPU, slower first bytes and crawler load. The fix is the same: anything identical for every signed-out visitor is served from the edge.

## Standing rules

1. **Edge-cache identical pages.** Prerendered and public pages: cache at the edge. If a page only changes on deploy, cache it until the next deploy and purge on deploy. Sub-hour TTLs miss almost every crawler visit.
2. **Never cache anything per user.** Pages that read a session or cookie send `Cache-Control: private, no-store`. Bypass cache when a session cookie is present.
3. **Hashed assets** (`/_next/static/*`, fonts, images): `public, max-age=31536000, immutable`, but only on files that exist; a 404 for a missing chunk must not carry it (`web-performance`).
4. **robots.txt** keeps crawlers off sign-in, account, admin, API and duplicate URLs (see `small-site-seo`).
5. **Challenge bots only where logs prove a problem.** Always skip verified bots (`cf.client.bot`) and signed-in visitors, so search engines and members never see it. Prefer uncacheable paths; on pages meant for search, challenge only traffic real visitors never send (hosting networks, no `Accept-Language`). A new Cloudflare rule changes account settings: ask the owner first. See `cloudflare-cost-and-bots` for the rule shape.
6. **Measure before and after**: origin requests per day, cache hit ratio, load. Report in plain words.

## Origin lockdown

- DNS records proxied (orange cloud). TLS mode **Full (strict)** with a real certificate (Let's Encrypt via DNS-01, or a Cloudflare Origin CA cert).
- **Authenticated Origin Pulls** on nginx (`ssl_verify_client on` with Cloudflare's origin-pull CA), so only Cloudflare can reach the origin on 443.
- App servers bind `127.0.0.1`. Internal routes (`/api/internal/`, `/private/`) allowed from loopback only in nginx **and** blocked at the edge.
- Firewall: only 22, 80, 443 open.
- Behind nginx, framework URL objects may carry the loopback host. Build absolute redirects from the `Host` header and test with `curl -H 'Host: example.com' http://127.0.0.1:PORT/`.

## Purge on deploy: only what changed

Purging everything on each deploy makes the cache start cold. Purge only what can hold a stale copy:

1. Every prerendered HTML page (Next.js: `.next/prerender-manifest.json`), in every language URL form.
2. Pages generated on first visit (user content pages) that are edge-cached: list them from your own API.
3. The sitemap and robots.txt.
4. `public/` files changed by this deploy: `git diff --name-only OLD NEW -- public/`.
5. Not hashed build files, fonts or unchanged images.

Purge by URL, up to 100 per call (the API limit per request on Free, Pro and Business; Enterprise allows 500). **If the list cannot be built or any call fails, purge everything**: a cached page pointing at the previous build's deleted JavaScript is a broken page. A purge problem must never fail the deploy.

Purge by URL only works when these hold. Check every one; each was found broken on a live site:

1. **The page cache key ignores the query string.** By default `/faq?utm_source=x` and `/faq?fbclid=y` are separate cache entries that a purge of `/faq` never touches, so they keep the old build's HTML. Add a cache rule on page paths only: Cache key, Query string, Ignore (available on every plan). Leave it off for files (their `?v=` cache-busting needs the query), `/api`, `/_next`, and any page whose server output reads the query.
2. **Every cache rule that applies to pages also matches the `PURGE` method.** Cloudflare evaluates cache rules during a single-file purge. A rule starting with `http.request.method eq "GET"` does not match the purge, so the purge looks up the default key and misses entries stored under a custom key: the API answers success and nothing is cleared. Write `(http.request.method eq "GET" or http.request.method eq "PURGE")`.
3. **The list covers every page the rule can cache.** An edge TTL set to "ignore origin" caches pages even when they send `private, no-store`. Either keep server-rendered pages (share links, per-code pages) out of the rule, or list them. Pages rendered on demand without data loading (a sign-in page) are not in `prerender-manifest.json`: add them by hand.
4. **Test a purge for real** after any rule change: request a page twice (HIT), purge that one URL with the deploy's own script, request again. It must be `MISS`. A success response from the API proves nothing.

Purge token: its own token, permission Zone, Cache Purge only, scoped to one zone, kept in the server env.

## Deploy script shape

```
lock (flock, one deploy at a time)
remember OLD revision
pull, install, build (retry once with a clean build cache on failure)
restart, check status
build the purge list from the new build; purge by URL or fall back to everything
```

## Traps

- **Free plan: one rate-limit rule** and `starts_with`, not regex. Spend it on `/api/`.
- Language or geo redirects must send `Vary` and `private, no-store`, or the edge caches one visitor's redirect for all.
- Files added to Next.js `public/` after start may 404 until the app restarts.
- A `MISS` right after a deploy is normal; check `cf-cache-status` again after a second request.
- **Changing cache rules:** save the current rules to the repo first (the undo), change them through the API, read them back and compare the expressions, keep a file of the live rules in the repo, then run the purge test above and a test matrix: a page with a junk query is a `HIT` on its first request, a file with a new `?v=` is a `MISS`, pages that read their query keep separate entries, excluded pages show `DYNAMIC`, every page still answers 200.
- Cloudflare analytics lag. The hours right after a change are mostly your own tests: compare full hours of normal traffic, a day later.
- The Cloudflare account may host other projects whose numbers show up in account-wide analytics. Report them as "not this project" and stay in scope.

## Files

| File | Use |
| --- | --- |
| `scripts/cloudflare-purge.sh` | Purge a URL list 100 at a time, fall back to purge-everything, never fail the deploy |
| `references/purge-list.md` | How to build the URL list for Next.js, plus nginx and cache rule snippets |
