---
name: abuse-protection
description: Protect a backend, websocket server or API from floods, scraping and fake clients without hurting real users. Covers layered token-bucket rate limits (per connection, per IP, per expensive action), counting per person instead of per address (accounts, a Turnstile human pass, higher limits for paying customers), an anomaly monitor that logs first and blocks later, conservative temporary IP blocks with a kill switch, edge rate limits, and privacy-safe hashed logging. Use when adding rate limits, when an endpoint is scraped or hammered, when an action fans out to costly calls (third-party APIs, internal fetches), when designing bans or blocks, or when abuse logs need to stay privacy-compliant.
---

# Abuse protection

**Order:** measure, log, then enforce. Every block rule starts as a log line ("would block"), runs on real traffic, and only becomes enforcement when the numbers show it never hits a real user.

## Layers (cheapest first)

1. **Edge** (Cloudflare or similar): one rate-limit rule on `/api/` and a hard block on internal paths. The free plan allows one rule; spend it on the most abused prefix. See `cloudflare-vps-site`.
2. **Reverse proxy:** internal routes (`/private/`, `/api/internal/`) allowed from loopback only. Backends bind `127.0.0.1`, never `0.0.0.0`.
3. **Connection cap** per IP.
4. **Token buckets** in the app, per key:
   - per connection: general event budget (generous, for example 60/s, burst 120);
   - per connection: **amplified actions** (each one triggers a fetch or DB query) much tighter;
   - per IP: actions that call a third party (logins, account binds), very tight, but with a burst big enough for a household or LAN all connecting at once.
5. **Anomaly monitor** per IP per window (for example 5 minutes): counts rejections, rate-limit drops, successful binds, distinct accounts.
6. **Temporary block** only for patterns a real user never produces.

## Blocking rules that stay safe

- Block only on a combination real users cannot hit: "many rejected clients **and not one success** in the window" or "far more dropped events than any real client can send". A house with one genuine player is never blocked.
- **Multi-account on one IP: log only, never block.** Families, schools and NAT share IPs.
- Blocks are **temporary** (for example 15 minutes), **in memory only**, and drop the IP's open sockets. Accounts are never touched by automation.
- Never block loopback or your own health checks; check that before the limiter.
- **Kill switch:** an env flag (`ABUSE_BLOCK=off`) turns enforcement into logging (`would-block`). Default on only after the soft period.
- Write the reasoning for each number next to it. Take the numbers from your own logs, and keep the live thresholds out of public docs.

## Privacy-safe logging

- Keep raw IPs in memory only, evicted when idle (for example after an hour).
- Log a **salted hash** of the IP, with a random salt per process start, so lines correlate within a run but cannot be reversed or joined across days.
- Never log tokens, secrets or third-party access tokens. Strip them from URLs before logging.
- Rotate logs with a fixed retention (for example 30 days with logrotate) and state that retention in the privacy policy.
- Mention automatic temporary blocks in the privacy policy (what triggers them, how long, that accounts are untouched).

## More patterns that held up

- **Pick fail-open or fail-closed per control** by what a failure costs, and log which happened. Rate limits fail closed; a breached-password lookup fails open.
- **IPv6:** count per /56, not per address, or one household gets a fresh budget per device.
- **Every limiter uses the same sender key.** A contact form keyed its gate per /64 but two other limiters on the raw IP, so IPv6 senders got fresh budgets per address.
- **A global daily cap is itself a target.** If a handful of addresses can use up the day's messages, the cap becomes the outage. Count against the global cap only after the costly proof passed (captcha verified, body valid), so junk requests can't drain it, and when it is reached show a plain fallback ("write to this address") instead of an error.
- **Shared budgets for public routes:** one site-wide counter per route group for signed-out reads; per-user budgets once signed in.
- **Weighted quotas:** `rateLimit(key, limit, seconds, cost)` refuses a call that does not fit and spends nothing then.
- **Honeypot link:** hidden, `aria-hidden`, `tabindex=-1`, `rel=nofollow`, disallowed in robots.txt. A hit marks that caller for an hour, penalizing only API reads so shared addresses still work. Keyboard users must not be able to reach it, and it must never be served to AI agents as hidden instructions.
- **Captcha** (Turnstile) on user-generated writes in production, failing closed when only partly configured. Run cheap budgets before it.
  - Verify every token server-side (siteverify) with the expected `action` and hostname; no token cache, no client bypass.
  - Start the widget when someone uses the form (first focus or input; autofill fires input), not on page load. A sign-in page that runs it on load for every visitor, most of whom then choose another sign-in method, leaves solved tokens nobody submits, and Cloudflare warns "Siteverify isn't being called". Keep the submit button waiting for the token.
  - Before "fixing" that warning, read the widget's counts per action (GraphQL `turnstileAdaptiveGroups`: `challenge_issued`, `..._solved`, `..._siteverify_solved`). Siteverify counts on one action prove the server side works; zero on another usually means unsubmitted forms, not a missing check.
- **On serverless platforms** use the platform's rate-limiting binding (Workers Rate Limiting) instead of counters in Durable Objects or a database: those cost a request per hit.
- **Storage caps per account** (items, revisions, bytes per day), counted inside the create's transaction, protect one shared store.

## Count people, not addresses (costly free features on serverless)

Per-address limits are blunt both ways: a school class on one network looks like one bot, and a bot spread over many addresses looks like many people. What held up for a costly free feature on Workers (file previews in an editor; the numbers are examples, size your own):

- **Paying customers:** their own, much higher limit per account (for example 200/min, downloads included) and nothing else: no per-network limit, no site-wide ceiling. They are a known person with a payment behind them.
- **Everyone else is counted per person:** a confirmed account (unconfirmed accounts cost nothing to make, so they count as visitors), or a visitor's **human pass**. For example 40/min per person, a few of them downloads, plus a loose limit per network that is large enough for a school class.
- **Size the per-person limit from the client, not a guess.** The editor asks for a preview 400 ms after the last keystroke; a simulated fast typist (70 words a minute, realistic pauses) made 25/min on average and 33 at most. Re-check when the debounce changes.
- **Human pass with Cloudflare Turnstile** (general Turnstile rules above):
  - The server answers `403 { needHuman: true }` to a visitor without a pass; the client loads Turnstile only then (`render=explicit`, `appearance: 'interaction-only'`, `action: 'render'`), posts the token, gets the pass and retries once. Also start the check when the editor opens for a visitor without a pass (the editor is the use), so the first preview doesn't wait 1–2 s for it. The token goes to the server at once, so none is left unsubmitted.
  - The server verifies with `siteverify` (10 s timeout) and, for real keys, requires `hostname` and `action` to match. The pass is a signed cookie `id.expiry.hmac` (`__Host-`, HttpOnly, 6 h); a second readable cookie without content (expiring a minute earlier) tells the client a pass exists. Test that forged, extended and expired passes are refused.
  - Off until both keys are set, so the code ships before the owner creates the widget. Until then visitors share a lower per-network budget (weighted calls, `delta`).
  - Cloudflare's test keys answer for `example.com` without an action: relax the hostname and action checks only for the test secret, and make the deploy refuse test keys.
  - An automated browser gets the click challenge; never solve it. Ask the owner to try the flow once in a private window.
  - **A failed check gives the button back.** A sign-up button that waits for the check must be usable again on `error-callback` and when the script doesn't load, with the message next to it. Otherwise it stays grey for good.
  - **A failed check must say so.** Strict privacy settings, some VPNs and automated browsers fail Turnstile outright (error 600010). A vague "preview stuck, keep typing" never resolves for them. Mark the error from the check (`err.human = true`), explain it, and offer the way around: a free account skips the check once its email is confirmed (unconfirmed accounts still count as visitors, so say "once confirmed"). Test it locally with the always-fail site key `2x00000000000000000000AB` and a fresh signing secret, so an old pass cookie doesn't hide the path.
- **Edge limiter first, database second.** The Workers Rate Limiting binding gates every API call before any database query; exact budgets behind it may use D1. A missing or failing binding lets the request through, because the site-wide ceiling still caps cost; write that choice next to the code.
- **Site-wide ceilings** for free work (jobs per hour, one for visitors and one for free accounts) cap what any bot network can cost; their cheap storage is in `cloudflare-cost-and-bots`. Tell the owner the worst-case monthly bill of a full ceiling.

## Checklist

- [ ] Costly free actions are counted per person (account, human pass), with a loose per-network cap on top, and paying customers have their own higher limit.
- [ ] Every endpoint that fans out (third-party call, internal fetch, heavy query) has its own tighter bucket.
- [ ] Buckets and stats are swept when idle so memory stays bounded.
- [ ] Monitor ran in log-only mode on production traffic before enforcing.
- [ ] Kill switch documented in the README and env example.
- [ ] Unit tests with an injectable clock for the window, the block and its expiry.
- [ ] Edge rule and proxy rules recorded in the repo (script or doc), not only in a dashboard.

## Traps

- A limiter keyed by connection is useless against many connections: key expensive actions by IP.
- Behind a proxy, the client IP is in a header set by **your** proxy (for example `CF-Connecting-IP` passed through nginx). Trust it only from the proxy's address, or anyone can spoof it.
- Socket event handlers often run on I/O threads: never block them on HTTP. Cache lookups and refresh on a worker pool.
- Persisting rate-limit state across restarts is only needed for long windows; short windows can live in memory.

## Files

| File | Use |
| --- | --- |
| `references/token-bucket.md` | A small thread-safe token bucket, the anomaly monitor shape, and test ideas |
