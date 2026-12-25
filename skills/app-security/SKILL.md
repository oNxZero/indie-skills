---
name: app-security
description: Security for a web app with accounts, teams, private content and payments. Covers server-side authority (re-read roles inside the write's transaction), actor-by-action test matrices with denied cases, 404 for private resources, the mutation gate order (origin, session, budget, service), bounded request bodies, __Host- cookies, safe redirects, tokens in URL fragments and stored hashed, two-factor done right, step-up for staff and destructive actions, account linking and handles, CSP with nonces, outbound fetch limits, paid files made only on the server and free ones delivered as pictures (watermark bypass), logic holes pentests found (login-link CSRF, races past caps, stacked refunds, mail-pool drain), login limits that can't lock the owner out, webhooks and money operations, CI secret hygiene and dependency advisories. Use for any new API route, mutation, permission rule, sign-in or session change, admin tool, payment flow, data export, or a security review.
---

# App security

**Rule:** the server decides. Identity comes from the server session; roles and membership are re-read from the database inside the same transaction as the write. Client ids, hidden buttons and cached roles are never authority.

## Every new route or mutation

1. **Gate order:** exact `Origin` match against the configured public URL (403), then a server session, then per-user budgets (for example 30/min and 600/day on writes), then the service.
2. **Bound the body before parsing:** JSON only, 64 KiB default, a named larger cap only where needed, nesting depth limit. Webhooks get their own cap.
3. **Authorize in the service,** inside the transaction, from current rows. Not in the route, not from the session's cached role.
4. **Private things answer 404 to outsiders,** not 403, so existence does not leak. Errors never disclose internals; a health check answers `{"status":"ok"}` or a bare 503.
5. **Write the actor × action matrix** (anonymous, owner, unrelated user, each role, revoked member, admin × read, list, export, duplicate, create, update, delete, visibility change) and test the denied cells: status, a body that discloses nothing, and **the database did not change**, next to an allowed control case (`honest-testing`).
6. **Caches:** a response that reads a session is `private, no-store` and never edge-cached. A cache key that cannot read a cookie exactly as the framework would must skip the cache, not guess. Test: warm as user A, request as B and as anonymous.

## Sessions and sign-in

- Cookies: `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, no `Domain`. Sign out a request carrying the session cookie twice. Renaming a cookie signs everyone out once; announce it.
- Sign-in start: exact origin, no query string (auth libraries merge the query over the provider's parameters).
- Post-login redirects: same-origin relative paths from an allowlist only; pass the page the user came from.
- Show a provider's sign-in button only when both its id and secret exist, so missing config degrades to a working site.
- Link two sign-in methods only when the same address is **verified** on both. Normalize emails (NFKC, lowercase, IDN to punycode) and refuse non-ASCII local parts.
- Never publish a provider's name or avatar by default; give a neutral handle and let the user choose. Hold changed and deleted handles for 30 days; check reserved words.
- Don't make unverifiable names (game names, company names) unique: the first typist would lock out the real owner.

Two-factor, step-up and token details: `references/auth-details.md`.
- Changing the account e-mail without a schema change: re-auth (password, or a fresh provider sign-in, plus 2FA), a signed token (HMAC with a purpose-derived key: user id, new address, hash of the old one, credential version, expiry) mailed to the new address, and a single-use row in the existing token table. A notice goes to the old address, a taken address gets the same answer as a free one, other sessions end after the change, and a password change or "log out everywhere" kills a pending change. Rate-limit per network, per account and per target address.

## Passwords

A slow, salted hash made for passwords plus a server pepper, its settings stored with it: Argon2id, or on Cloudflare Workers scrypt N=2^14, r=8, p=5. Numbers, reasons and the traps: `references/auth-details.md`. Working code with denied-case tests: `new-project/starter`.

## Tokens and secrets in transit

- Invitation and one-time tokens ride in the URL **fragment**, handed once to a server action, then held in an HttpOnly cookie. Token pages send `Referrer-Policy: no-referrer`.
- Store tokens hashed (SHA-256), recovery codes as an HMAC, two-factor secrets encrypted (AES-GCM under a key you will **never rotate**; keep a copy in the password manager).
- No secret in a URL path or query: paths get logged even when queries are redacted.

## Browser hardening

- CSP: nonce plus `strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`. Add a third-party origin only when its feature is live and fully configured. API responses get `default-src 'none'`.
- Cached HTML gets a fresh nonce per hit by replacing the exact stored value (same length).
- Headers: HSTS, `nosniff`, `X-Frame-Options: DENY`, tight Permissions-Policy, COOP `same-origin-allow-popups`, CORP `same-origin`.
- Only `NEXT_PUBLIC_*`-style values reach client code; scan the built bundle for secrets in CI.

## Outbound calls

- Fixed hosts, `redirect: "manual"`, timeouts (2–12 s), byte caps, URL length caps. No route fetches a URL the client supplies.
- Image proxies also check the file signature.
- Pick fail-open or fail-closed per control by its failure cost, and log which happened. Rate limits fail closed; a breached-password lookup can fail open.

## Paid output (downloads behind a paywall)

- **A file the browser makes is free.** If the page ships the templates and draws the watermark itself, anyone with developer tools gets the clean file: flip the flag the page reads from `/api/me`, or call the renderer with `watermark: false`. Signing the flag, hiding buttons or minifying doesn't help.
- What fixed it: the templates live only on the server, and the server makes **every** PDF, previews included, deciding the watermark from the signed-in account's plan, document and template. The browser receives finished bytes and shows them (pdf.js); it can only merge the user's own attachments. A paid-only preview in the browser would still contain the templates.
- Put the renderer in its own Worker reached only by a service binding (no route, no workers.dev), so the main Worker stays small and the renderer can't be called directly. The renderer blocks every outbound fetch except its own fonts (an assets binding), and the gate accepts images only as embedded JPEG or PNG of sane size: a URL in the photo field would otherwise make the server fetch it.
- **Every free tool that renders the paid templates clean is the same hole.** A free letter tool that renders any text in any premium template without a watermark gives the product away. Let the server build the free document from the form's fields (fixed subject and structure, free text only in the body).
- Limit rendering per person and cap CPU per request; on a shared account the CPU is billed (`cloudflare-cost-and-bots`, `abuse-protection`).
- **A vector watermark is removable too, even when the server makes the file.** The free PDF still contains the clean document as ordinary text and drawing operations, with the watermark as separate passes around it; whoever deletes those passes has the paid file losslessly, selectable text and all. More rows, a solid copy underneath and a footer line only make it slower.
- What fixed it: **free renders leave the server as pictures.** The render Worker draws each page of the watermarked PDF with PDFium (`@embedpdf/pdfium`, WASM, instantiated from the module Wrangler compiled via `instantiateWasm`, since Workers can't compile WASM from bytes) and wraps the pixels in a fresh PDF with pdf-lib. No text, no fonts, nothing under the watermark. Paid renders stay vector.
  - Size: the page as a 256-colour indexed image (greedy palette by count × distance; about 58 dB against full colour, no visible difference on text pages, about 40 % of the RGB size). Photos and signatures, found as image objects, are cut out of the palette and drawn on top as JPEG crops placed on the page image's own pixel grid. A 2-page document went from about 850 KB (full-colour lossless) to about 350 KB. Pages with too many colours fall back to full colour.
  - Speed: downloads at about 144 dpi, previews at 1.25×; deflate through the native `CompressionStream` (`cloudflare-cost-and-bots`). Free preview CPU live 0.4–1.5 s.
  - Editor features that need the text layer (clickable sections) get the positions as separate data, without the text of the clean document.
  - Tell the owner the cost before building it: free users lose selectable text and get bigger, slower previews; it's a product decision.

## Logic holes pentests found (and the fixes that held)

- **Login-link CSRF:** when a password login is answered with "check your mail", an attacker can mail the victim a sign-in link to the attacker's account; opening it signs the victim in there and what they enter goes to the attacker. Bind the link to the browser that typed the password: every such answer sets a `__Host-` cookie (an HMAC mark when the password was right, random bytes otherwise, so the answer reveals nothing), and the link endpoint refuses without it, before it spends the token.
- **Pre-registration takeover:** someone registers your address first and adds their own Google link or two-factor. Allow neither while the address is unconfirmed, and let a password reset of a never-confirmed account remove both in the same transaction.
- **Limits checked before the insert aren't limits.** `SELECT COUNT(*)` then `INSERT` let 40 parallel requests store 40 attachments against a cap of 10. Put the count into the insert (`INSERT … SELECT … WHERE (SELECT COUNT(*) …) < ?`) and fire the parallel test.
- **Durable Objects are single-threaded, not race-free.** At every `await` on something outside (D1, a fetch, another object) the next message runs. "Check the wallet, await, book the seat" let two messages both pass the check. Mark the seat or the amount as taken in memory before the first `await` and undo it when the write fails; in the database put the check into the write. While reading, look at every line after an `await` that uses something read before it.
- **Stacked purchases:** a second pass starting where the first ends keeps the first one's days after a refund of the first. On refund or dispute, pull later stacked passes back by the time no other purchase still covers.
- **Mail budgets are a target:** separate daily pools (sign-ups, customer-critical mail, operator notices, public forms), and cap per account how many operator notices a customer can trigger per day, or one paying customer can silence the chargeback alerts. A request that changes something (a cancellation) always mails the owner, even past a per-address mail cap, or a stranger can repeat it silently right after the owner undid it.
- **Uploads:** a PDF needs more than `%PDF-` and `%%EOF`; check that the last `startxref` offset points at an `xref` table or stream and that no HTML sits at the start. Check the rule against a good hundred real PDFs before you ship it.
- **Work that finishes after the account is gone:** an upload completing after account deletion left its file in storage forever. Check the account again after the write and delete the object if it's gone.
- **Step-up confirmation** (password again before sensitive changes) gets its own small budget (5 per 15 min).
- **API responses** get `X-Content-Type-Options: nosniff` and a Referrer-Policy in the JSON helper; static-file header rules don't cover what the Worker builds.

## Money and webhooks

- Verify the webhook signature (HMAC, 5-minute tolerance) before parsing, then re-read the provider's state instead of trusting the event body. Metadata never overrides stored ownership. Handle each event id once and release the mark on failure so the provider's retry runs; acknowledge events of the other mode (test events on a live site) without acting; answer 404 while the signing secret is unset.
- The billing customer comes from the account row, never client input. Restricted API keys with only the scopes the code calls.
- Write a durable operation record before calling the provider and use an idempotency key, so a retry finishes the job and never double-charges.
- Rank an active subscription above old cancelled ones when several match; retry on a concurrent-change conflict instead of accepting a stale write.

- Content-addressed uploads (photos stored once by hash, referenced from documents): when a save removes the last reference, delete the object then, not only in a daily sweep. Claim it, read the references again after the claim, and undo the claim if a parallel save started using it. Give the owner a DELETE that answers 409 while the object is in use, and tell the client which hashes are gone so its cache uploads them again.
- Settle infrastructure findings in writing: a CAA entry the CDN adds for its own certificates, or a cipher setting that needs a paid add-on, is accepted risk with the reason recorded, so the next retest does not reopen it.

## Admin and staff

- Staff never decide on their own content (the service checks the author in the transaction).
- Owner privilege comes from a verified provider id in config; no endpoint writes a role, and nobody changes their own role.
- Step-up windows for staff (for example 2 h to read, 15 min before a change, 5 min before a dangerous action), stored on the session row. Opening a private item needs a typed reason and writes its audit row first.
- Every staff sign-in posts to an ops channel. Audit rows are written in the same transaction as the action.
- Destructive restores need a typed confirmation at an interactive terminal and refuse when CI variables are set.

## Supply chain and repo

- CI jobs holding production secrets install with `npm ci --ignore-scripts`; actions pinned to commit SHAs; least-privilege token per job.
- Never `npm audit fix --force`. Assess each advisory against the features you use and record "not affected" or "fixed"; fail CI on an unassessed one.
- Turn on secret push protection and required checks. On a private free-plan repo branch protection is not enforced, so the deploy gate checks review itself. Write accepted risks down with the condition for revisiting.
- Disable alternate ingress (workers.dev, preview URLs) on production.

## Files

| File | Use |
| --- | --- |
| `references/auth-details.md` | Password hashing (also on Workers), two-factor, step-up, pending sign-in rows, honeypots, storage caps, retention guard tests |
| `references/google-sign-in.md` | Sign in with Google: console steps without a review, a group as support email, redirect URI, secrets on the Worker, account-linking and two-factor rules |
