---
name: email-and-domains
description: Set up and audit business email and domains for several brands run by one small operator. Covers one hosted mailbox per brand with role addresses as groups (contact, support, privacy, abuse, security, postmaster), send-as and delegation so one person answers everything from one inbox, signatures that actually show, the DNS records every sending and every unused domain needs (MX, SPF, DKIM, DMARC with reports, MTA-STS, TLS-RPT, CAA, security.txt), alias domains such as a .de next to a .com, app mail from Workers that stays aligned, a Google Group to hide a private address, and the traps where a mail provider's API quietly resets settings. Use when adding a domain or brand, setting up or auditing mail, writing signatures, fixing deliverability or spoofing, or when a security scanner lists mail or domain insights.
---

# Email and domains

**Goal:** every brand has working, hard-to-fake mail; the owner answers all of it from one inbox under the right brand; no private address is ever public.

## Mailboxes and addresses

- One paid mailbox per brand (`admin@brand`), one super-admin account for the owner. Mailboxes cost licences; addresses don't.
- Role addresses are **groups**, not aliases: `contact@`, `support@`, `privacy@`, `abuse@`, `security@`, `postmaster@`. Each group: access **public** (anyone may write), non-member mail **accepted**, the brand mailbox and the owner's admin account as members. A group left on "members only, hold" silently swallows bug reports and bounces.
- Every brand gets the full set. Mail providers and reporters expect `postmaster@` and `abuse@`; `security@` is what security.txt points to.
- The owner works from one inbox: the brand mailboxes are delegated to the admin account, and each group allows its members to **send as the group**. The group address then appears as a From address in the admin account. Name them "Brand Support", "Brand Contact" and so on.
- Alias domains: a `.de` next to a `.com` is added to the mail host, verified, and made a domain alias, so `anything@example.de` lands in the `.com` mailbox. Receive only; always reply from `.com`.

## Signatures

- One signature per brand, linked to that brand's From addresses for new mails and for replies. Signatures exist only in the provider's own web or app client; mail sent from another program needs its own.
- Table layout, inline styles, Arial, logo as a hosted PNG at 2x size (112 px shown at 56), small project logos as 40 px PNGs shown at 16. Never `data:` URIs or WebP (Outlook and Gmail drop them).
- Host the images on a domain you control with `Cross-Origin-Resource-Policy: cross-origin` on exactly those files (a site-wide `same-origin` header blocks them in webmail).
- The mail host caches an image URL it once failed to load. Publish the image first, then the signature; if a logo is missing in the preview, change the URL (`?v=2`).
- Content: brand name, one line of what it is, website and support address, and for product brands "a project by" the umbrella brand. The umbrella brand lists its products. No built-in greeting.

## DNS for every domain that sends

| Record | Value pattern | Notes |
| --- | --- | --- |
| MX | the mail host's three servers | |
| SPF | `v=spf1 include:<mail host> -all` | one record per name; hard fail |
| DKIM | the mail host's 2048-bit key, default and verified | delete old keys once the new one is default and matches DNS |
| DMARC | `v=DMARC1; p=reject; sp=reject; adkim=r; aspf=r; rua=<reports>` | relaxed alignment; reject once DKIM signs everything |
| MTA-STS | `_mta-sts` TXT `v=STSv1; id=<date>` plus a policy at `mta-sts.<domain>` | start `mode: testing`, move to `enforce` after clean TLS reports; bump the id on every change. Protects incoming mail, so every domain with an MX |
| TLS-RPT | `_smtp._tls` TXT `v=TLSRPTv1; rua=mailto:postmaster@<domain>` | to postmaster@, not the contact inbox |
| CAA | `issue` for the CAs you use, `iodef mailto:security@<domain>` | |
| security.txt | `/.well-known/security.txt` with `security@`, expiry within a year | the site's own file or the CDN's built-in one |

- DMARC reports: the CDN's free DMARC management adds its own `rua`; otherwise a `dmarc@` group with a filter into a folder. Reports to another domain need a `<domain>._report._dmarc` authorisation record.
- The MTA-STS policy can be a tiny Worker on a custom domain; it costs a few hundred requests a week.
- Keep one style across all brands. The brand that was set up first often has the weakest settings (soft-fail SPF, quarantine, testing mode, a stale key).

## DNS for a receive-only domain (an alias domain like `.de`)

MX to the mail host, `v=spf1 -all` (it never sends; replies go from the main domain), DMARC reject, no DKIM key needed. MTA-STS, TLS-RPT and CAA protect **incoming** mail and certificates, so they belong on every domain with an MX, receive-only ones included. Alias domains are where they are usually missing.

## DNS for every domain that does not send

Null MX (`MX 0 .`), `v=spf1 -all`, `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s`, an empty wildcard DKIM (`*._domainkey` `v=DKIM1; p=`). Do this for every parked or redirect-only domain, or anyone can send as it.

## App mail from the site

- Send from `noreply@brand` through the platform's mail binding; it signs with its own DKIM on the brand domain, so DMARC passes by DKIM even though SPF passes on a bounce subdomain. Check that before tightening to reject.
- Reply-To is the brand's own `contact@` or `support@`, never the umbrella brand's address.
- Mails to the owner (contact form) go from `noreply@` to one verified destination; the visitor's address goes in Reply-To.

## App mail that looks like the product

- Every mail the app sends (verify, reset, security notice, receipts, contract confirmation, operator notices) uses one layout in the site's colours: a header band of fixed height with the brand illustration, a white card, one button, a small facts row, a footer with the legal links.
- Images travel **inside** the mail as inline attachments (`cid:`), so clients show them without the "load external images" banner. Pass the bytes as a `Uint8Array`, not a base64 string: one mail service encoded the string again and every image arrived broken.
- Give all illustrations the same canvas size and the band a fixed height, or every mail looks different. A white edge around a transparent PNG keeps it readable when a client forces dark mode; declare `color-scheme: light only` and add Outlook's dark-mode attribute selectors.
- Attachments (terms, withdrawal notice) are real files: `disposition: 'attachment'`, a file name, the right type, raw bytes.
- At most three facts in a row; six got squeezed into one-letter columns on phones.
- Every mail type has a preview script that renders it to HTML for a look in the browser before it ships.
- Daily sending budget split into pools (sign-up vs. resets and receipts) so a flood of one kind never blocks the other.

## Payment provider sending from your domain

Stripe can send receipts from `brand.com`: it gives one TXT (`stripe-verification=…` on the apex), six DKIM CNAMEs (`<key>._domainkey`) and a `bounce` CNAME. Add them **DNS only** (grey cloud). Leave the existing DMARC record as it is; a domain has one. Check each CNAME resolves through to a key (`dig TXT <key>._domainkey.brand.com`); a key can be empty on the provider's side for a while, which is theirs to fix (re-add the domain after 72 hours to get new keys). Until verified, the provider keeps sending from its own domain.

## DKIM selector names

Don't assume the documented selector. A host's docs can name one selector while the live key has another; an empty wildcard `*._domainkey` record (set to block spoofing) then answered for the wrong name and made the key look missing. Read the selector from the mail host's console and query exactly that name.

## Accounts and privacy

- Two-step login on every mail account, and **enforced** org-wide, not just switched on.
- The super admin's recovery address can reset everything: it needs two-step login too.
- Never show a private address. OAuth consent screens (Google) only offer your own account or a group you manage as support email: create a group (`brand-support@googlegroups.com`), hide its members, let anyone post, add the brand's `support@` as its only delivering member, set your own delivery to none.
- Payment provider "public details": no personal phone number, the brand support address and a service address.

## Traps

- **A provider API call can reset what it doesn't mention.** Setting one group option through a mail host's API returned success, changed nothing, and reset every member's send-as right and post approval. Change group permissions in the admin console; read every setting back after any API write.
- APIs often cannot do the thing you need (group access level, send-as, linking a signature to an address, renaming a filter). Say so and give the owner exact clicks from the provider's own docs. Don't try the nearest call that sounds similar.
- Filters with "all of" conditions across two brands never match. Use "any of".
- Domain names in a filter or a group must be the real ones; an audit of filters is part of every mail audit.
- Mail-related security insights from the CDN (bot modes, paid image features) are suggestions. Fix what applies, dismiss the rest with a recorded reason (`cloudflare-cost-and-bots`).

## Audit checklist

1. Every domain: verified at the mail host; MX, SPF, DKIM default; DMARC policy and reports; MTA-STS mode; TLS-RPT; CAA; security.txt. Unused domains locked down.
2. Every group: access public, non-members accepted, members may send as group, nothing waiting in moderation.
3. Admin account: From addresses present and named; signatures linked; no forwards to private mail; no stray external accounts; filters sane.
4. Users: two-step login enforced; recovery address protected; login history from expected places only.
5. Send one test mail per brand from the web client and check From, signature and that it arrives.

Record each result as fixed, dismissed with reason, or owner action (`agent-workflow`).
