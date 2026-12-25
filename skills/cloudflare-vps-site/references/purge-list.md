# Building the purge list, and config snippets

## URL list for a Next.js site (pages router)

```js
#!/usr/bin/env node
// node purge-urls.mjs [changed-public-files.txt] > urls.txt
// Exits non-zero on any doubt, so the deploy falls back to purging everything.
import fs from "node:fs";
import path from "node:path";

const APP = process.env.APP_DIR || process.cwd();
const SITE = process.env.SITE;                    // https://example.com
const LOCALES = ["en", "de"];                     // default locale first
const urls = new Set();
const add = (p) => urls.add(SITE + p);

// "/en/faq" is served at "/faq"; "/de/faq" stays; "/en" is "/".
const servedAt = (route) => {
  const m = new RegExp(`^/(${LOCALES.join("|")})(/.*)?$`).exec(route);
  if (!m) return route;
  const rest = m[2] || "";
  return m[1] === LOCALES[0] ? rest || "/" : `/${m[1]}${rest}`;
};

const manifest = JSON.parse(fs.readFileSync(path.join(APP, ".next/prerender-manifest.json"), "utf8"));
const routes = Object.keys(manifest.routes || {});
if (routes.length < 10) throw new Error(`only ${routes.length} prerendered routes; refusing a partial list`);
for (const r of routes) add(servedAt(r));

// Pages built on first visit (ISR / fallback) that the edge caches: list them from your own API here.
// Pages rendered on demand without data loading (a sign-in page) are not in the manifest either:
// for (const l of LOCALES) add(l === LOCALES[0] ? "/auth/signin" : `/${l}/auth/signin`);

add("/sitemap.xml");
add("/robots.txt");

const changed = process.argv[2];
if (changed && fs.existsSync(changed)) {
  for (const f of fs.readFileSync(changed, "utf8").split("\n").map((s) => s.trim())) {
    if (f.startsWith("public/")) add("/" + f.slice(7).split("/").map(encodeURIComponent).join("/"));
  }
}
process.stdout.write([...urls].join("\n") + "\n");
```

In the deploy script:

```bash
OLD=$(git rev-parse HEAD)
# ... pull, build, restart ...
NEW=$(git rev-parse HEAD)
git diff --name-only "$OLD" "$NEW" -- public/ > /tmp/changed.txt || true
sleep 5   # let the app answer its own API after restart
if node deploy/purge-urls.mjs /tmp/changed.txt > /tmp/urls.txt; then
  bash deploy/cloudflare-purge.sh /tmp/urls.txt
else
  bash deploy/cloudflare-purge.sh
fi
```

## Cache rules (Caching > Cache Rules, or the rulesets API, phase `http_request_cache_settings`)

Two rules for pages. Both match the `PURGE` method as well as `GET`, or single-file purge misses them.

**1. Cache pages.**

```
(http.request.method eq "GET" or http.request.method eq "PURGE")
and not (http.cookie contains "session-token")
and not starts_with(http.request.uri.path, "/api/")
and not starts_with(http.request.uri.path, "/_next/")
and not starts_with(http.request.uri.path, "/admin")
and not http.request.uri.path contains "/s/"        # server-rendered share pages stay live
```

Then: eligible for cache; edge TTL: ignore origin (for example 2 h to 1 month, purged on deploy); browser TTL: respect origin. "Ignore origin" caches `no-store` pages too, so exclude server-rendered pages here or list them in the purge.

**2. One cache entry per page, whatever query is added.**

```
(http.request.method eq "GET" or http.request.method eq "PURGE")
and not starts_with(http.request.uri.path, "/api/")
and not starts_with(http.request.uri.path, "/_next/")
and not http.request.uri.path contains "."          # files keep ?v= cache-busting
and not http.request.uri.path contains "/s/"
and not (http.request.uri.path in {"/shop" "/de/shop"})   # pages whose server reads the query
```

Then: Cache key, Query string, Ignore. API form: `"action_parameters": { "cache_key": { "custom_key": { "query_string": { "exclude": { "all": true } } } } }`. Free plan: no regex (`matches`), so use `starts_with`, `contains` and `in`.

Before deploying the rule, find every page whose server output reads the query (for Next.js: pages with `getServerSideProps` that use `context.query`) and exclude it. Pages that only read the query in the browser are fine.

Keep both rules in the repo (a JSON file of the live rules, plus a snapshot of the rules before each change) so they are not only in the dashboard.

## Rate limit (Security > WAF > Rate limiting, free plan has one)

- `starts_with(http.request.uri.path, "/api/")`, for example 50 requests per 10 seconds per IP, block. Size it from your logs.
- A custom rule blocking `/api/internal/` outright.

## nginx origin lockdown

```nginx
server {
  listen 443 ssl http2;
  server_name example.com www.example.com;
  ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
  ssl_client_certificate /etc/nginx/cloudflare-origin-pull-ca.pem;
  ssl_verify_client on;                      # Authenticated Origin Pulls

  location /api/internal/ { allow 127.0.0.1; deny all; }

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Real-IP $http_cf_connecting_ip;
  }
}
```

Only trust `CF-Connecting-IP` because Authenticated Origin Pulls guarantees the request came through Cloudflare.
