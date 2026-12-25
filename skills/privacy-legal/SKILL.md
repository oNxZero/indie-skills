---
name: privacy-legal
description: Keep a site's or app's privacy policy, terms and legal notice (Impressum) true to what the code actually does, for a small operator in Germany or the EU. Covers mapping every data flow, keeping German as the binding text with an English translation, a build check that fails when code stores data or contacts a host the policy does not name, no ads, analytics or tracking and no non-essential device storage (so no consent banner), retention periods, and flagging legal wording to the owner instead of treating it as settled. Also covers selling subscriptions to German consumers (order button, withdrawal, cancellation button, VAT choice). Use when a change adds, removes or alters data collection, cookies, localStorage, third-party requests, logging, retention, watermarks or automated blocking; when writing or updating legal pages; or when someone asks whether a cookie banner is needed.
---

# Privacy and legal pages

**Written for German and EU law. Not legal advice.** Elsewhere the method (map the flows, check the code against the policy) still works, the paragraphs don't. This skill keeps the policy honest and in step with the code. Wording changes with legal weight go to the owner (and a lawyer if they want one) as a flagged question, not a settled fact.

## Rules

1. **The policy describes what the code does, all of it.** Website, app, game client, backend, bot, backups, logs. If a change alters a data flow, update the policy in the same change and ship them together.
2. **No ads, analytics or tracking.** Nothing non-essential stored on the visitor's device. That is what lets the site skip a consent banner. Adding anything non-essential means adding consent first; ask the owner.
3. **Binding language.** For a German operator, German is binding and English is its translation. Change both together and bump the "last updated" date. Other site languages may show the English text.
4. **Provider details** (name, address, contact) live in one module and are shared by every site of the same operator; keep them in step. The legal name is identical everywhere it appears: every site's Impressum and privacy controller block, the copyright line, the payment provider's business name, mail signatures.
   - Each operator site says which sibling sites are its own and that each has its own legal notice, privacy policy and terms. Update that sentence when a sibling adds pages.
   - The site speaks with one voice ("we" or "I"); pick it once in the project rules, including the legal prose.
   - Name the data protection authority of the state where the operator actually works, even when the Impressum uses a service address in another state.
5. **Retention stated and enforced.** Every log and backup has a retention period in the policy and in config (logrotate days, backup prune).
- Sample data names no real things: invented people (Mustermann), companies, universities, schools, clinics, chambers, offices, clubs and associations. "Type plus real place" (IHK München und Oberbayern, Volkshochschule Münster, Stadtverwaltung Erfurt) is a real institution too: use the bare type and keep the city in its own field. Leave certificate issuers empty and keep the certificate title; tools as skills (SAP, Excel) are fine, and advice texts may name real providers. Screenshots and marketing pictures count too. Never use the owner's own CV or a real person.

## Map every data flow

For each, the policy says what, why (legal basis), where it goes, how long:

- Sign-in (OAuth provider, what scopes, what is stored).
- Server logs (IP handling, hashed or raw, retention).
- Device storage keys (each `localStorage` or cookie key by name and purpose).
- Third-party hosts the browser contacts (CDN, captcha, avatar images).
  - The CDN can add its own: Cloudflare Web Analytics injects a script from the dashboard, with no trace in the repo (a strict CSP blocks it, which shows as a console error on every page). Compare the served HTML with the built file, and switch such features off in the dashboard.
- Games that connect players directly (WebRTC): the other player learns the IP address. Say so in the policy, and use a relay for strangers.
- App or client: what it sends, ownership checks with third parties, crash logs.
- Abuse protection: automatic temporary blocks (trigger, duration, accounts untouched).
- Download watermarks: what the marker contains and that only the operator can read it.
- Backups: what, where (encrypted), how long.
- Bot or chat integrations: what is read and stored.

## Retention in code

- Every period in the policy (sessions, email links, unconfirmed accounts, audit logs, statistics) lives in one config that the retention job reads and the legal page quotes.
- The job runs in capped batches. A unit test fails when a new user-related table is classified as neither kept nor cleaned.
- Account export and deletion live in the settings; deletion needs a fresh sign-in.

## Selling something

Subscriptions or one-off purchases to consumers add order-step, confirmation, withdrawal, cancellation and tax rules. See `references/selling-in-germany.md` before taking the first payment.

## The build check

Add a prebuild script that fails when:

- the code writes a device storage key the policy (each binding language) does not name;
- the Content-Security-Policy allows a host the policy does not name.

The CSP doubles as the authoritative list of hosts the browser can reach. Fix the policy or the code, never the check. See `scripts/check-privacy.mjs`.

## Checklist for a change

- [ ] Does this add, remove or change collection, storage, a third-party request, logging, retention or an automated decision? If no, done.
- [ ] Policy updated in German and English, date bumped.
- [ ] Build check passes.
- [ ] Legal wording that changed is listed for the owner in plain words: "I changed X to say Y; please confirm."
- [ ] Shipped together with the code.

## Traps

- Copying a template policy that mentions tools you do not use is as wrong as missing ones you do.
- "Anonymized" IPs that are just truncated are still personal data in many readings; say exactly what you do (salted hash per process, never stored).
- Removing a storage key from code but leaving old values on devices: clean them up in code, and the check can whitelist "removed only" keys.
- Account deletion: say how users request it. Never auto-delete user accounts for inactivity unless the owner decides so.

- **No cold e-mail, B2B included.** Unsolicited advertising by e-mail is illegal in Germany without prior consent (§ 7 Abs. 2 UWG; warning letters and cease-and-desist), and the stored addresses fall under the GDPR. An agent asked to do outreach will happily send them. Before any outward action with legal weight (mail, ads, data use), name the risk first, even when the owner asked for the action. Contact only people who wrote first or asked.

## Two checks, not one

- The static build check (`scripts/check-privacy.mjs`) finds keys by pattern. It misses plain keys (`sound`) and keys held in a constant (`localStorage.getItem(KEY)`) unless `KEY_PATTERN` matches them, and it does not see hosts the server itself calls (captcha verification, DNS lookups, mail APIs). List those server-side hosts in the policy by hand.
- Add a browser check too: load every page, read the real `localStorage`, `sessionStorage` and cookies, record every outside request, and fail on anything the policy does not name. On one site it also proved the captcha script loads only when the form is used, as the policy says. Keep the static check in CI (about a second); run the browser check before release.

## Advice articles with legal weight

Guides that tell readers what the law says (notice periods, Sperrzeit, Aufhebungsvertrag) can cost a reader money when one sentence is wrong. Ship them only after two independent checks:

1. **Before writing:** list every legal claim and check it against the official text (gesetze-im-internet.de, the authority's own pages). Leave out what no official source confirms, such as internal agency thresholds or amounts that change yearly, or keep it general.
2. **After writing:** a reviewer who did not write the text reads the finished articles against the statutes and case law and reports must-fix, should-fix and nit with corrected wording.

On one site the second pass still found two must-fixes in six articles. § 158 SGB III counts the employer's notice period, not the employee's. And "registering commits you to nothing" was wrong: the registration brings job offers, and refusing one can mean a Sperrzeit. The same wording mistake turned up in an older article, so re-read the siblings too. Open each article with a line saying where to get advice in a specific case, and record what was left out and why in the project's docs.

## "Do we need a cookie banner?"

Answer it from the live site, not from memory:

- Fetch every page type without cookies and count `Set-Cookie` (`curl -s -D - -o /dev/null URL | grep -ci set-cookie`). Nothing may be set before the visitor acts.
- List every cookie the code can set and the action that sets it, and match the list against the policy. Cookies added in a security fix are the ones people forget.
- Strictly necessary for something the visitor asked for (sign-in, link security, a bot-check pass after they used the editor, the payment provider's fraud cookies once a payment starts) needs no consent (§ 25 Abs. 2 Nr. 2 TDDDG). Analytics, ads, tracking and fonts or scripts from other hosts would.
- A bot check like Turnstile reads browser characteristics. Most practice counts it as strictly necessary for security, but that isn't settled: describe it in the policy (when it loads, what it reads, the pass cookie) and put it on the lawyer's list.

## Logs are data too

Platform request logs (Workers Logs, access logs) keep IP addresses. If the policy says IPs are not stored, keep those logs off and say so; then cost and abuse diagnosis has to rely on aggregate analytics. Decide this trade-off once, write it in the runbook, and don't switch logs on "just to look" without updating the policy.

## Files

| File | Use |
| --- | --- |
| `scripts/check-privacy.mjs` | Prebuild check: storage keys and CSP hosts must be named in the policy |
| `references/selling-in-germany.md` | Order button, terms box, confirmation mail, withdrawal, cancellation button, VAT or Kleinunternehmer, Stripe Tax setup and check, DSA basics, launch gate |
