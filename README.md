# indie-skills

Skills for [Claude Code](https://code.claude.com/docs) that cover what it takes to build and run a small web product: security, shipping, testing, design, payments, mail, Cloudflare, backups, and browser games.

They come from running real products with one person and Claude: web apps on Cloudflare Workers, a site on a VPS, a desktop client with its own release channels, subscriptions with Stripe, and a multiplayer game site. Every rule is there because it worked well or because its absence broke something.

**Starting something new?** Say "new project". The [`new-project`](skills/new-project/SKILL.md) skill walks through it in order, and brings a small working app to copy: accounts, mail, rate limits, security headers, tests and a deploy workflow, with no runtime dependencies.

## Install

In Claude Code:

```
/plugin marketplace add oNxZero/indie-skills
/plugin install indie-skills@indie-skills
```

Restart Claude Code afterwards. Then describe the job ("tag a release", "why is PageSpeed bad", "rotate the bot token") and Claude picks the right skill.

Only want one? Copy its folder to `~/.claude/skills/` for every project, or to a repo's `.claude/skills/` for one:

```bash
git clone https://github.com/oNxZero/indie-skills
```

```bash
cp -r indie-skills/skills/release-channels ~/.claude/skills/
```

Skills point to each other by name. A single copied skill works alone, but those pointers lead nowhere.

## Good to know

- **Opinionated.** Defaults are Cloudflare, Stripe, plain pages and as little code as possible. Your project's own docs win.
- **"Owner" and "agent".** The owner is the person whose product it is, the agent is Claude. Anything that costs money, touches DNS or deletes data waits for the owner's yes.
- **Law.** `privacy-legal` and parts of `stripe-payments` are written for Germany and the EU, as of December 2026. They are not legal advice.
- **Numbers age.** Prices, plan limits and menu names are from late 2026. Check them before you rely on them.
- **Examples are examples.** Take limits and thresholds from your own traffic, not from here.
- **Read before you install,** this repo too. Skills are instructions your agent follows, and some bring scripts.

## Skills

| Skill | Use it when |
| --- | --- |
| [`new-project`](skills/new-project/SKILL.md) | Starting a new product or site from zero to the first paying customer: the phases in order (repo, domain and mail, Workers stack, accounts, design, legal pages and buttons (Germany), payments, SEO, launch), a working starter app to copy (accounts, mail, tests, deploy), Cloudflare zone settings, the owner-actions list and a launch checklist |
| [`stripe-payments`](skills/stripe-payments/SKILL.md) | Taking money with Stripe: one account per brand in an organisation, onboarding choices, keys and modes, test mode on the live site, your own payment step with Stripe's card fields, consent and contract mail, webhook and refunds, portal, wallets, mail domain, catalog, test cards, go-live order |
| [`agent-workflow`](skills/agent-workflow/SKILL.md) | Starting a project or writing CLAUDE.md: one lean rulebook, area skills, the owner-OK list, merge delegation, definition of done, which doc to update, short reports, rejected directions kept rejected |
| [`ship-discipline`](skills/ship-discipline/SKILL.md) | A change should go live: commit, push, deploy and verify in one go; commit messages, changelog, FAQ, version numbers, keeping the CDN to two builds |
| [`release-channels`](skills/release-channels/SKILL.md) | Main builds beta, a tag promotes that exact tested build to stable without rebuilding; in-place copies that keep hardlinks; CDN purge; manual fallback |
| [`app-security`](skills/app-security/SKILL.md) | Accounts, teams, private data, payments: server-side authority, denied-case matrices, password hashing, cookies, two-factor, step-up, CSP, webhooks, idempotent money operations, CI secret hygiene |
| [`client-attestation`](skills/client-attestation/SKILL.md) | The server must tell genuine clients from modified ones: nonce plus HMAC, integrity-keyed keys from the client's own checksum, soft then hard rollout, secret rotation, watermarked downloads, FPS-safe obfuscation |
| [`abuse-protection`](skills/abuse-protection/SKILL.md) | Floods, scraping or fake clients: token buckets per connection, IP and costly action; counting per person (accounts, a Turnstile human pass) with higher limits for paying customers; log first, then conservative temporary blocks with a kill switch; hashed IP logging |
| [`secrets-handling`](skills/secrets-handling/SKILL.md) | Creating, moving or rotating keys and tokens: generate on the server, pipe without printing, scoped tokens, dual-secret rotation, what to do after a leak |
| [`small-site-seo`](skills/small-site-seo/SKILL.md) | Pages for search: the content bar (answer first, sourced facts, no AI skeleton), Google's spam policies, headings as real questions, passages and AI query fan-out, short URLs, earned links, programmatic pages only with real content, hreflang, sitemap, robots, and every SEO buzzword sorted into do, careful and skip |
| [`data-truth`](skills/data-truth/SKILL.md) | Prices, stats or third-party data on screen: missing stays missing, per-observation timestamps, staleness, outlier flags, checksummed imports with dry runs, honest analytics |
| [`honest-testing`](skills/honest-testing/SKILL.md) | Writing tests or reporting results: hand-worked expected values, a failing test per fix, denied cases, cache leak tests, flaky browser tests, passed/failed/skipped/blocked |
| [`browser-games`](skills/browser-games/SKILL.md) | A multiplayer browser game site: own move and result shown before bot search and database writes, bot timing, when a turn clock is fair, betting without hurry, ratings against bots, play-money buy-ins, top-ups and cash-out, payout tests that conserve chips, bets between players, look pickers, solo games in a lobby window, retiring games, checking every game by playing it; action and physics games: feel, difficulty for human hands, puzzle levels nobody can skip, watching the solution or the best run, smooth frames, sounds, online for two, speedruns, leaderboards, art |
| [`ui-quality`](skills/ui-quality/SKILL.md) | Any page or component: tokens, 12px floor, a house style to start from, what looks AI-made, UX laws and micro-interactions worth using, sibling features that must match, designed phone layouts, every state, keyboard, production-only CSS traps, visual QA |
| [`landing-pages`](skills/landing-pages/SKILL.md) | A home or landing page: local review before shipping, the real product with the visitor's own input on it, sharp images, a full first screen, one authored scene per section (what the famous animated pages really do), copying a famous site safely, prices and FAQ, and when the page isn't the problem |
| [`web-performance`](skills/web-performance/SKILL.md) | PageSpeed drops or heavy 3D and animation is added: load below-the-fold work on visibility or interaction, short home-only intros, a width ladder and measured sizes for images, forced-layout fixes, measure before and after |
| [`cloudflare-vps-site`](skills/cloudflare-vps-site/SKILL.md) | A self-hosted site behind Cloudflare: edge cache rules, robots, one free rate limit, origin lockdown, purge only the changed pages on deploy |
| [`workers-app-deploy`](skills/workers-app-deploy/SKILL.md) | A full app on Cloudflare Workers (Next.js, D1, Durable Objects): edge plus app Worker, bundle and startup budgets, migrations, served-version checks, rollbacks, CI traps |
| [`cloudflare-cost-and-bots`](skills/cloudflare-cost-and-bots/SKILL.md) | Building anything on Cloudflare Workers, or a bill or usage alert: a cheap-from-day-one checklist for new tools, measuring CPU and requests, bots that pass challenges, cache, D1, placement, cheaper renders |
| [`privacy-legal`](skills/privacy-legal/SKILL.md) | A change touches data, cookies, storage, third parties, logs or retention: keep the privacy policy true to the code, a build check that compares code and policy, German and EU rules, no tracking, flag legal wording |
| [`email-and-domains`](skills/email-and-domains/SKILL.md) | Mail and domains for several brands: role addresses as groups, send-as from one inbox, signatures that show, SPF/DKIM/DMARC/MTA-STS/TLS-RPT/CAA/security.txt, locking down unused domains, alias domains, app mail alignment, hiding a private address |
| [`webgl-scenes`](skills/webgl-scenes/SKILL.md) | A site built around a WebGL or three.js scene: static pages first, designed fallbacks, pixel-matched DOM and 3D handoffs, QA hooks and frame sheets, what a machine without a GPU can't judge, picking from history after rejected designs |
| [`ops-hygiene`](skills/ops-hygiene/SKILL.md) | Backups, alerts and deploy scripts: encrypted off-box backups in R2 inside the free tier, change-only health alerts, deploy locks, build retries, restore drills; backups and error alerts for Workers and D1 |

## Layout

```
.claude-plugin/
  marketplace.json      the marketplace (one plugin: indie-skills)
  plugin.json           the plugin
skills/<name>/
  SKILL.md              the rules, checklists and traps
  references/           longer material, read when needed
  scripts/              scripts the skill can run or copy
  starter/              only in new-project: an app to copy
```

## Contributing

Corrections and better ways are welcome as issues or pull requests.

1. `skills/<name>/SKILL.md` with frontmatter `name` and a `description` (under 1,024 characters) that says what it does and when to use it.
2. Keep SKILL.md short: rules, a checklist, the traps. Long material goes in `references/`.
3. Plain words, no em dashes. Generic first; details only as examples.
4. Never put secrets, tokens, IPs, keys, private addresses or account ids in a skill.
5. Add a row to the table above and bump `version` in `.claude-plugin/plugin.json`.

MIT licensed.
