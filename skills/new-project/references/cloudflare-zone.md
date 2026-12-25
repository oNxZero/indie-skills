# Cloudflare zone settings for a new domain

Once per domain, after DNS is at Cloudflare and before traffic arrives. Record what was set and when in the project's docs. The plan limits are from December 2026; check them again. Turning a setting on is the owner's call where it can lock people out (HSTS, Bot Fight Mode, WAF rules).

## Encryption

- [ ] SSL/TLS mode **Full (strict)**. "Flexible" sends traffic to the origin unencrypted and causes redirect loops.
- [ ] Always Use HTTPS on, Automatic HTTPS Rewrites on.
- [ ] Minimum TLS version 1.2, TLS 1.3 on. The default minimum is 1.0.
- [ ] HSTS only after every subdomain works over HTTPS: `max-age` of a year from the app's own headers first; `includeSubDomains` and `preload` later and only on purpose, because browsers remember them.

## DNS

- [ ] DNSSEC on, and the DS record at the registrar (owner). "Pending" for a day means the DS record is missing.
- [ ] CAA for the certificate authorities in use. Cloudflare adds entries for its own certificates to the answer; that is normal.
- [ ] Every record that points to an own server is proxied. One unproxied record (an old `mail`, `direct`, `dev`) gives the server's address away.
- [ ] No leftover records that point to services nobody uses any more: somebody else could claim them.
- [ ] Mail records from `email-and-domains`, also for domains that never send.

## Bots and floods

- [ ] The scraper rule and a block for probe paths (`/.env`, `/wp-login.php`, `/.git`), from `cloudflare-cost-and-bots` `references/bot-rules.md`. The free plan has 5 custom rules.
- [ ] The one free rate limiting rule on the sign-in and mail routes (or all of `/api/`), above what a real person does. The limits in the Worker stay: they know accounts, the edge knows only addresses.
- [ ] Bot Fight Mode: on the free plan it can't skip a path, so it can challenge payment webhooks and your own checks. Test the webhook after turning it on, or leave it off and use the rule above.
- [ ] Nothing challenges `/api/*` calls from your own pages, webhooks, `robots.txt` or the health check.

## Workers

- [ ] `workers_dev: false` and `preview_urls: false`: no second door past the zone's rules.
- [ ] `limits.cpu_ms` set, so one runaway request can't cost much.
- [ ] Logs on, invocation logs off (they hold addresses and URLs), `redact_query_string` on, Issues on with an automation (`ops-hygiene` `references/cloudflare.md`).

## Account

- [ ] Two-factor for every member, and no member who doesn't need access. The recovery codes are in the password manager.
- [ ] One API token per job with only its permissions; for deploys Workers Scripts, Workers Routes and D1 on this account and zone. No global API key anywhere (`secrets-handling`).
- [ ] A budget alert on usage (`cloudflare-cost-and-bots`).
- [ ] Web Analytics isn't injected by the dashboard unless the privacy policy names it (`privacy-legal`).

## Check from outside

Replace the domain and run each line:

```bash
curl -sI http://example.com | head -3
curl -sI https://example.com | grep -iE "strict-transport|content-security|x-frame|x-content-type|referrer|permissions"
curl -s --tls-max 1.1 https://example.com -o /dev/null -w '%{http_code}\n' || echo "TLS 1.1 refused, good"
dig +short DS example.com
dig +short CAA example.com
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/.env
curl -s https://example.com/api/health
```

Expected: a redirect to HTTPS; all headers there; TLS 1.1 refused; a DS record; the CAA entries; 403 or 404; the live commit.
