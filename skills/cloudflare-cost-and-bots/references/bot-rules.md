# Bot rules (WAF custom rules)

A request stopped by a WAF rule never invokes a Worker, so it costs nothing. Prefer `managed_challenge`: real browsers usually pass without noticing, and headless scrapers and HTTP clients don't. Use `block` only for traffic that is never human (probes, named crawlers you don't want).

The Free zone plan has **5 custom rules**. Plan them, and extend an existing rule's expression before adding one.

## The scraper rule

Challenge signed-out page visits that look automated. Replace `<site>` and `<session cookie>`:

```
(http.host eq "<site>")
and (http.request.method eq "GET")
and not cf.client.bot
and not (http.cookie contains "<session cookie>")
and not starts_with(http.request.uri.path, "/api/")
and not starts_with(http.request.uri.path, "/_next/")
and not (http.request.uri.path contains ".")
and (
  ip.src.asnum in {<hosting ASNs>}
  or len(http.request.headers["accept-language"]) eq 0
  or (starts_with(http.request.uri.path, "/tools/")
      and http.request.uri.query ne ""
      and not any(http.request.headers["sec-fetch-site"][*] eq "same-origin"))
)
```

Rule expressions are one line in the API; the line breaks here are only for reading.

**Why each part is there**

| Part | Why |
| --- | --- |
| `not cf.client.bot` | Verified search engines (Googlebot, Bingbot…) stay untouched, so SEO is safe. |
| Session cookie | Signed-in users never see a challenge. |
| `/api/` | A `fetch()` can't answer a challenge; protect APIs with rate limits instead. |
| `/_next/` and paths with a `.` | Static files. |
| Hosting ASNs | Real visitors rarely browse from a data centre. |
| No `Accept-Language` | Every browser sends it; many HTTP clients don't. |
| Optional: one language from outside its region | A scraper on home proxies worldwide kept one browser language (on one site a single language from countries that don't speak it made more than a quarter of page CPU). Add `or (starts_with(lower(http.request.headers["accept-language"][0]), "<xx>") and not ip.src.country in {<countries where it is spoken>} and not any(http.request.headers["sec-fetch-site"][*] eq "same-origin"))`. Group telemetry by `accept-language` and `cf-ipcountry` first; people who live abroad or travel are caught too, so use a challenge, never a block, and get the owner's OK. |
| Optional: very old browsers | Every Chrome in use updates itself, so a claim of a version many years old is a scraper's fixed user agent. The Free plan has no regex, so use one prefix per decade: `(http.user_agent contains "Chrome/2" or … )`. Leave "Chrome/1" out so Chrome 100 and up never match. Owner OK first |
| Query part | Scrapers walk every `?item=` variant, and each is a new render. A link clicked inside the site sends `Sec-Fetch-Site: same-origin` and passes, and so do router and prefetch fetches. Adapt `/tools/` to the paths that take a query. |

**Before turning it on**

- Make sure your sitemap and canonical URLs don't list query variants, or search visitors landing on them will meet the challenge.
- Leave out the networks your own CI, uptime monitors and deploy checks run from. GitHub-hosted runners are on Azure (8075), so don't add 8075.

## Hosting networks (ASNs) to start from

| ASN | Network |
| --- | --- |
| 16509, 14618 | Amazon AWS |
| 396982, 15169 | Google Cloud |
| 14061 | DigitalOcean |
| 16276 | OVH |
| 24940 | Hetzner |
| 63949 | Akamai / Linode |
| 20473 | Vultr (Choopa) |
| 45102, 37963 | Alibaba Cloud |
| 132203, 45090 | Tencent Cloud |
| 31898 | Oracle Cloud |
| 55990, 136907 | Huawei Cloud |

Build your list from your own traffic: group the expensive requests by `cf.asn` and `asOrganization` (see measure.md §2), and add a network only if real visitors don't come from it.

## Other rules worth a slot

- **Block probes:** `/.env*`, `/.git*`, `/wp-*`, `*.php`, and internal paths, with `block`.
- **Challenge form pages** that scrapers love (sign-in, "new" editors) for signed-out visitors who aren't verified bots.
- **Named crawlers:** Cloudflare's AI Crawl Control can block AI bots by user agent, and a custom rule can block others you don't want.
- **Zone rate limit:** for example 60 requests to non-static paths per 10 s per IP and colo, then block for 10 s.
- **Bot Fight Mode:** on (Security → Bots). It is free and challenges known bad bots.

## When a challenge is not enough

A challenge stops HTTP clients, not a real browser. Before adding one for a group, read the existing rules' events for it: if it already shows `managed_challenge_bypassed` or `..._solved`, it passes challenges, and a new one costs only real people. Cache what it reaches instead (`caching.md`), or block by a signal only it has, with the owner's OK.

## Changing a rule safely

1. Keep the exact expression in code (an apply script with a test). The script should refuse to apply over a live rule whose expression differs, so drift is caught.
2. Update the live rule in the same change: `PATCH /zones/{zone}/rulesets/{ruleset}/rules/{rule id}` with `{ description, expression, action, enabled }`. Read it back with `GET /zones/{zone}/rulesets/{ruleset}` and compare the expression character for character.
3. Watch `firewallEventsAdaptive` for that rule id for 20–60 minutes. Look at what it catches (path, query, ASN, user agent), make sure the site's own pages and links still work from a home connection, and compare renders per hour before and after.
4. Write down why the rule exists, with the evidence and the date, where the team keeps operations notes.

Never challenge `/api/` routes your own pages call, webhook endpoints, or `robots.txt`. Challenging the site's own monitors breaks them, and a challenge on a page the app fetches with `fetch()` breaks the app.
