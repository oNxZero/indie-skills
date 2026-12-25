# Launch checklist

Work top to bottom. Mark each line done, or move it to the owner-actions table with the exact clicks. "Agent" lines can be checked from code, the browser or an API; "Owner" lines need the owner's own login or decision.

## Repo and deploy

- [ ] Agent: CI green on `main`, Deploy green, the live site serves the new version (check a changed file, not the deploy log).
- [ ] Agent: no uncommitted work, no open PR that should be in the launch, dependabot PRs reviewed (payment SDK majors not merged blind).
- [ ] Agent: the docs say how payments, mail, DNS and secrets are set up (a `docs/PAYMENTS.md` or runbook section).

## Domain and mail

- [ ] Agent: `dig` shows MX, SPF, DKIM (real selector), DMARC reject, MTA-STS, TLS-RPT, CAA, DNSSEC DS.
- [ ] Agent: the app's verification, reset, receipt and contract mails render in the site's design and arrive (not in spam).
- [ ] Owner: one test mail per role address arrives in the owner's inbox; replies go out from the right brand.

## Security (see `app-security`)

- [ ] Agent: every route that changes something refuses a foreign or missing `Origin`, a signed-out caller, somebody else's account and an oversized body, and a test shows the database didn't change.
- [ ] Agent: private pages and files answer 404 to others; ids can't be counted up; the export and every list hold only the caller's rows.
- [ ] Agent: sign-in, mail links, sign-up and every costly action have limits per network and per account; a stranger's wrong passwords don't lock the owner out.
- [ ] Agent: the answers for known and unknown addresses are the same, in text, status and time.
- [ ] Agent: session cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite`; a password change ends the other sessions; tokens are stored hashed.
- [ ] Agent: the live site sends CSP, HSTS, `nosniff`, frame protection, `Referrer-Policy` and `Permissions-Policy`, on error pages and API answers too, and the console shows no CSP error.
- [ ] Agent: no secret in the repo's history, in the served files or in the logs; source maps aren't public.
- [ ] Agent: `npm audit --omit=dev` is clean or each finding is judged in writing; actions are pinned to commits; push protection is on.
- [ ] Agent: `workers.dev` and preview addresses are off; `cloudflare-zone.md` is ticked off; test keys (Turnstile, payments) are refused in production.
- [ ] Agent: errors show nothing internal to the visitor, and a deliberate one reached the alert channel.
- [ ] Agent: a restore into a fresh database worked (`ops-hygiene`).
- [ ] Owner: two-factor on GitHub, Cloudflare, registrar, mail and payment provider; recovery codes, pepper and encryption keys in the password manager.
- [ ] Agent: one round of real attacks against your own site before launch, written down, fixed, tested again (`honest-testing`).

## Pages and layout

- [ ] Agent: layout audit at 320, 375, 768 and 1280 px on every page template finds no sideways scroll, nothing outside its card, no clipped text, no text under 12 px, no tap target under 24 px.
- [ ] Agent: screenshots of home, pricing, the buy window, the payment step, account page and one content page looked at by eye at phone and desktop width.
- [ ] Agent: prices never break between amount and currency; no automatic hyphenation in headings; dates typed the local way (`ui-quality`).
- [ ] Agent: copy that names a layout ("left", "on the right") has a phone version.
- [ ] Agent: no "coming soon" promises for things that don't exist.

## Legal (Germany; replace with your country's rules)

- [ ] Agent: every page, app pages included, links Impressum, Datenschutz, AGB, Widerruf, Kontakt, "Verträge hier kündigen", "Vertrag widerrufen".
- [ ] Agent: the privacy policy names every host in the CSP, every storage key, the payment provider and its wallet, mail sending, and the contract mail.
- [ ] Agent: tax wording matches the owner's status on the site, in the AGB, in the buy window, on invoices and in the provider settings.
- [ ] Agent: the cancellation and withdrawal forms identify the sender (signed in, order number, or a confirmation link to the account address) before acting, and answer the same for unknown addresses.
- [ ] Agent: the privacy policy matches where files are made (browser or server) and names PayPal and Klarna if the form offers them.
- [ ] Owner: the lawyer's list is reviewed or knowingly postponed.

## Payments (see `stripe-payments`)

- [ ] Owner: provider account per brand, details, branding, statement descriptor, customer emails, failed-payment rule, payment method domain.
- [ ] Agent: the server refuses a checkout without the consent box and records its time.
- [ ] Owner: Default payment method configuration curated (cards, Apple Pay, Google Pay, PayPal, Klarna; the rest off); PayPal business account linked. Agent reads it back and opens a fresh payment form.
- [ ] Owner + agent: webhook endpoint created with the listed events, signing secret in the repo secrets, a test event delivered (200 in the provider's event log).
- [ ] Agent: no clean paid file can be made from browser code: the browser bundle contains no templates or renderer, and a free account's download from the server carries the watermark.
- [ ] Agent: customers are created with `preferred_locales` of the site's language; receipts arrive in it.
- [ ] Owner + agent: test purchases in test mode: subscription, pass or one-off, declined card, 3-D Secure, plan switch, cancel, withdraw, invoice portal; the contract mail arrives with the terms attached.
- [ ] Owner: live keys in the repo secrets; agent deploys only after the owner says go, then checks the live mode, the payment form and the hosted fallback.
- [ ] Owner: one real purchase (by card), mail and invoice checked, refunded in the dashboard; agent checks the webhook ended access and cancelled the subscription.

## Search and cost

- [ ] Agent: sitemap and robots served, structured data valid, Search Console and Bing verified, IndexNow ping on deploy.
- [ ] Agent: budget alerts set; cost check shows the expected per-day numbers.
