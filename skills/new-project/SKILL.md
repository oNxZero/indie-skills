---
name: new-project
description: Start a new product, website or app from zero to its first paying customer, in the right order. A phased playbook that sets up the repo and agent rules, the domain, mail and DNS, the Cloudflare Workers stack (static assets, D1, R2 in the EU, mail binding, secrets through GitHub), accounts and sign-in, the design system, the legal pages and buttons (written for Germany), Stripe payments, SEO, cost limits, launch checks and the owner-actions list, and points to the detailed skill for each step. Use when the owner says "new project", "new product", "start a site", "set up X from scratch", "launch", or asks what is missing before a project can take money.
---

# New project, from zero to first sale

**How to use this:** work through the phases in order. Each phase ends with a checklist; tick it in the project's board (`agent-workflow`) and move on. Every phase links the skill that holds the detail; read it when you reach that phase, not before. The defaults are opinionated (Cloudflare Workers, Stripe, one person running it); the project's own docs win once they exist.

"Owner" is the person whose product it is, "agent" is Claude. Selling outside Germany? Phases 1 to 5 and 8 stay the same; replace phase 6 with your country's rules.

Before phase 1, ask the owner four things and write the answers into `PRODUCT.md`:

1. Who is it for, and what is the one job it does?
2. Does it take money (subscription, one-off, both)? From consumers, and in which countries?
3. Which brand and domain? A new brand or under an existing umbrella?
4. Accounts needed, or does it work without sign-in?

## Phase 1: repo and rules (day 1)

- New private GitHub repo, `main` protected, CI on every PR, Deploy only after CI on `main` (`ship-discipline`, `release-channels`).
- `CLAUDE.md` with the owner rules, `DESIGN.md`, `PRODUCT.md`, `docs/` only for topics that exist (`agent-workflow`, template in its references).
- Write the merge delegation and the owner-OK list in the rulebook on day one: anything costing money, DNS, payment or mail settings, deleting user data, a new design direction.
- Secrets only as GitHub repository secrets, pushed to the platform by the Deploy workflow; the owner types them, the agent checks names only (`secrets-handling`).
- Dependabot on, but a major bump of a payment SDK is never merged blind (see `stripe-payments`).

## Phase 2: domain, mail, DNS

- Register the domain, move DNS to Cloudflare, turn on DNSSEC (the registrar needs the DS record from Cloudflare).
- Mail at a hosted provider: one mailbox, role groups `contact@ support@ privacy@ abuse@ security@ postmaster@`, send-as so the owner answers from one inbox (`email-and-domains`).
- DNS for a sending domain: MX, SPF hard fail, the provider's DKIM key (check the real selector name in the provider console; it is not always the documented default), DMARC `p=reject` with reports, MTA-STS, TLS-RPT, CAA, security.txt.
- App mail through the Cloudflare Email Service binding from `noreply@`; onboard the domain there so it adds its bounce subdomain records.
- Zone settings (TLS, HSTS, DNS leftovers, WAF, rate limit, tokens): `references/cloudflare-zone.md`, once per domain.
- `www` redirects to the apex. Parked or alias domains get the receive-only or no-mail records.

## Phase 3: the stack

A good default for a product site with accounts: one Cloudflare Worker serving static assets (Vite build) plus API routes, D1 for data, R2 for files, both in the EU if your customers are, the Email Service binding, a daily cron for cleanup. It stays inside the paid Workers plan's included allowances for a long time (`workers-app-deploy`, `cloudflare-cost-and-bots`).

- **Copy the starter** instead of writing this again: accounts, mail, limits, headers, tests and the deploy workflow, already working together. Steps in `references/starter.md`.
- `run_worker_first` only for `/api/*` and private pages, so static pages never wake the Worker.
- Cache headers per path in `_headers`; hashed asset names cached for a year; every hand-named CSS or JS file gets a `?v=` that is bumped on change (`web-performance`).
- Security headers from day one: CSP that lists every host (it is also the privacy policy's host list), `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP (`app-security`, `privacy-legal`).
- A local dev server with a persisted local database and test secrets in an ignored `.dev.vars`; secrets at least 32 characters or the app refuses them.
- Budget alerts and a daily cost check before traffic arrives (`cloudflare-cost-and-bots`).
- Error alerts that reach a person, and one restore from a backup that worked, before the first real user (`ops-hygiene`, `references/cloudflare.md` there).

## Phase 4: accounts and sign-in

- Email and password (hashing rules in `app-security`; the starter has them) with a server pepper, verification links, reset, optional Google sign-in, two-factor with recovery codes (download button for them), sessions listed and revocable, account export and deletion (`app-security`).
- Login limits per IP are hard; per address they are soft (a correct password then gets a sign-in link by mail), so strangers can't lock the owner out. Reset links capped at three live ones in one statement (`app-security` references).
- Every mail rate-limited per address and per IP, with a daily site-wide budget split into a low pool (sign-up) and a high pool (resets, receipts), so a sign-up flood can never block a password reset.
- Let people try the product without an account where it can work locally; ask for an account only when they save or download.
- An admin area only for listed account ids with two-factor, answering 404 to everyone else. Class names must not start with `ad-` (ad blockers hide them).

## Phase 5: design and content

- Tokens, one field component, house style, phones designed not stacked; check 1440, 768, 390, 375 and 320 (`ui-quality`).
- Run the layout audit script from `ui-quality` on every page at four widths before launch; it finds sideways scroll, text out of its card and tiny tap targets that a quick look misses.
- Mails in the site's design: inline images (no "load external images" banner), a fixed header band, dark-mode safe colours (`email-and-domains`).
- Copy in the owner's voice; no promises of features that don't exist yet ("coming soon" cards come out before launch).

## Phase 6: legal (Germany)

All pages in the footer of **every** page, app pages included: Impressum, Datenschutz, AGB, Widerrufsbelehrung, Kontakt (a form), "Verträge hier kündigen" (§ 312k BGB) and "Vertrag widerrufen" (§ 356a BGB, required since 19 June 2026). Details and the order-step rules are in `privacy-legal` and its `references/selling-in-germany.md`.

- Decide the tax status with the owner before any price is shown: Kleinunternehmer (small business without VAT, § 19 UStG) or regular VAT. The status belongs to the person and covers all their businesses. Record it in every project's docs.
- Keep a numbered "for the lawyer" list in the repo from day one.

## Phase 7: payments

Follow `stripe-payments`. In short: one Stripe account per brand inside the owner's organisation, your own payment step with the Payment Element, payment methods from the curated Default configuration (cards, Apple Pay, Google Pay, PayPal, Klarna; PayPal needs the owner's PayPal business account), consent recorded on the server, your own contract confirmation mail, the right tax footer and `preferred_locales` on every customer, the signed webhook live **before** the first sale, portal and wallets set up, test mode on the production site for the owner only, then the live switch as its own decision.

If the product sells files (PDFs without watermark, exports): the server makes them, previews included, from day one (`app-security`, paid output). Retrofitting it means a separate render Worker and a rewritten privacy policy.

## Phase 8: search and launch

- Sitemap, robots, structured data, `llms.txt`, Search Console and Bing verification, IndexNow on deploy (`small-site-seo`).
- Free tools or real content pages only where they beat what a chatbot gives; thin pages stay out of the index.
- Run `references/launch-checklist.md` top to bottom. Every unchecked line is either done, or written into the owner-actions table with what the owner must click.

## Owner actions (keep this table in the project)

Things only a human can do, each with the exact clicks: registrar DS record, mail provider DKIM, payment provider onboarding and settings, live keys into GitHub secrets, OAuth consent screen, Search Console, the lawyer's review, the first real purchase and its refund.

## Traps

- A deploy pushes every secret. Once live payment keys sit in the repo secrets, the next merge switches payments live. Build the Deploy workflow with a `push_secrets` input from day one, so code can ship while the keys wait.
- A payment account copied from another brand brings its product description, support email, logo, colours and statement descriptor along. Check every field.
- A hand-written page keeps an old footer without the newest legal link. Generate every footer from one source.
- Legal and brand facts (legal name, tax status, support address) drift between sites of the same owner. One module per owner, shared.
- `payment_method_types: ['card']` hard-coded at launch: buyers ask for the other methods on day one, and open sessions keep the old list until replaced.
- No webhook at launch: the first refund in the payment dashboard never reaches the site, and paid access has to be ended by hand.
- Paid files made in the browser are free files (`app-security`).
- "Works on my laptop" hides a toolbar wider than the screen and a 320 px header that scrolls sideways. Measure, don't eyeball.

## Files

| File | Use |
| --- | --- |
| `starter/` | A working app to copy: Worker, D1, accounts, mail, tests, deploy workflow |
| `references/starter.md` | What the starter does, the steps from copy to first deploy, how to extend it |
| `references/cloudflare-zone.md` | Every zone and account setting for a new domain, with commands to check them |
| `references/launch-checklist.md` | Every check before the first paying customer, grouped by area, with who does it |
