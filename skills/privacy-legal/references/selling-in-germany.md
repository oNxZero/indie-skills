# Selling a subscription to German consumers

What a small site needs to sell subscriptions or digital goods to consumers in Germany through a payment provider (Stripe). **Not legal advice**, as of December 2026: put each point below on a numbered list for a lawyer to review before sales open, and keep that list in the repo.

## Pages every footer links

- Impressum (§ 5 DDG, plus § 18 MStV if you publish editorial content), Datenschutz, AGB, Widerrufsbelehrung with the model withdrawal form, and a cancellation page ("Verträge hier kündigen").
- **One language per footer.** Labels doubled up ("Impressum · Legal notice") made a footer twice as long. Pick the language from the browser (`navigator.language` via `useSyncExternalStore`, server snapshot English) so a cached page stays one copy for everyone: German browsers read Impressum, Kontakt, Datenschutz, AGB, Widerrufsbelehrung; others read Legal notice (Impressum), Contact, Privacy, Terms, Cancellation policy. Keep the statutory wording of "Verträge hier kündigen" and "Vertrag widerrufen" for everyone (an English gloss may follow), since the German terms bind. Never vary the server render by `Accept-Language`: that doubles every cached page.
- German is binding, English is a translation. Render the legal text from the same source the order page uses, so the steps it describes never drift from the real flow.
- Dispute resolution: say whether you take part in consumer arbitration (§ 36 VSBG applies to businesses with a website or AGB, with an exemption for 10 or fewer employees; state it anyway).

## The order step (§ 312j BGB)

- The pay button is labelled "Zahlungspflichtig bestellen" (or an equally clear wording such as "Jetzt kaufen"); in English "Subscribe and pay".
- An unticked, required terms box. Don't grey out the button; show an inline error when it is pressed unticked.
- Price, term, renewal and cancellation shown right above the button. Prices come from the provider's price object; no copy hard-codes an amount.

## After payment

- Confirmation on a durable medium (§ 312f BGB): an email with order time, price, term, the full AGB, the withdrawal notice and form. The provider's receipt does not count. With a webhook, send this one mail before answering; if it fails, answer 503 so the provider redelivers. Without a webhook, send it when the purchase is first confirmed, once per purchase (a per-purchase counter). Attach the AGB and Widerrufsbelehrung as files built from the live pages, so the mail always carries the version the buyer agreed to; the AGB say that this mail comes.
- Turn on the provider's own customer emails for cancellations and refunds.

## Withdrawal (§§ 355, 356, 356a BGB for digital services)

- Two routes, pick one per product with the owner:
  - **Generous** (one product): withdrawal within 14 days ends the plan at once and refunds every payment in full, with no deduction for days used; the order form asks for no waiver. An express request to start early is recorded as its own consent with a timestamp.
  - **Early start with loss of the right** (another product, digital content such as PDF downloads): one unticked box "Ich verlange ausdrücklich, dass mit der Bereitstellung der digitalen Inhalte sofort begonnen wird, und weiß, dass ich dadurch mein Widerrufsrecht verliere" right above the order button, linking Widerrufsrecht and AGB. Under it one plain line ("Kurz gesagt: …"). The **server** refuses the checkout without it and stores the time; the contract confirmation repeats the request with that time and says the right has ended (§ 356 Abs. 5 BGB). Whether a subscription counts as digital content or a digital service decides which rule applies: on the lawyer's list.
- Every place that sells asks for the box, the account page too.
- A withdrawal button or form that needs no sign-in, with a receipt mailed to the verified account address.

## Cancellation (§ 312k BGB)

- Reachable without signing in, and the answer is identical whether or not a contract matched, so it cannot be used to probe addresses.
- **Identify the sender before acting.** A form that cancels whatever contract belongs to a typed address lets anyone cancel anyone's contract. Two designs:
  - *Confirmation link:* proof (signed in to that account, or an order number of it, printed in the contract confirmation as the first 8 characters of the purchase id) takes effect at once; otherwise the account's address gets a one-click confirmation link (7 days, single use) and nothing happens until it is clicked. Whether that step is allowed under § 312k Abs. 2 BGB goes on the lawyer's list.
  - *Soft without proof:* with proof as above; without it the cancellation still takes effect, but only at the end of the paid period, never immediately, and the receipt to the account's address offers the undo ("Warst du das nicht?"). A stranger can't end anything early and the owner keeps the paid time. Store whether the request was proven, so a retry after a payment-provider error keeps it immediate. Lawyer's list too.
  - Either way, every request that actually changes a contract mails the owner, even past the per-address mail cap: with a cap of 3 receipts a day and no exception, a stranger could cancel again silently right after the owner undid it. Unknown addresses get the same answer and no mail. The same for the withdrawal form.
- Takes effect at the end of the paid period, no notice period; receipt mailed right away.
- Refunds and disputes don't end the plan by themselves: cancel the subscription in the same step.
- Set the provider to cancel after the final failed retry; a past-due subscription otherwise keeps its benefits unpaid.

## Buttons on every page

- "Verträge hier kündigen" (§ 312k BGB) and "Vertrag widerrufen" (§ 356a BGB, since 19 June 2026) in the footer of **every** page, app pages and dashboards included (a footer link or a menu entry there). Both work without sign-in and mail a receipt. Build every footer from one source, or a hand-written page keeps an old one.
- A contact form (honeypot, rate limits, a daily site-wide cap) next to the address, mailed to the inbox with Reply-To the sender, never to the address typed in.

## Tax

- Decide before the first sale: Kleinunternehmer (§ 19 UStG, no VAT shown, a note on every receipt) or regular VAT (prices include 19%). It must match how the provider's prices are set up (tax-inclusive prices mean VAT). Keep it as one config flag that the Impressum, AGB, receipts and checkout all read. Show the USt-IdNr (§ 27a UStG) in the Impressum once you have one.
- **Stripe Tax collects nothing until a registration exists.** Automatic tax can be on and still charge 0% VAT. For regular VAT: add the country registration (an EU seller under the cross-border threshold uses the small-seller scheme), fill the head office address, set a product tax code (online service) and default tax behaviour "inclusive", and turn on automatic tax on **each subscription** (or checkout session). Automatic tax also needs the customer's location: with a custom checkout (no address form) set it from the order IP (`tax[ip_address]` with `tax[validate_location]=immediately`) before creating the subscription, and name that IP use in the privacy policy. Every account setting can be right and the charge still 0% because the subscription call never asked for tax. Verify with an invoice preview for a customer address in the country (`taxability_reason` should be standard rated, e.g. 4.99 = 4.19 + 0.80) before the first sale.
- **Kleinunternehmer status belongs to the person, not the site.** It covers every business the operator runs, so one site cannot charge VAT while another doesn't. Ask the owner before switching any site's VAT setting, and record the answer for all their projects. With § 19, keep automatic tax off, send no order IP for tax, and put "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet." in the provider's invoice footer.
- Don't let the provider act as merchant of record ("Managed Payments" and similar): the provider becomes the seller and charges VAT, which contradicts § 19 and your own terms, and it costs a percentage on every sale.
- The provider must not charge VAT while the Impressum says Kleinunternehmer. Check all three (provider, Impressum, receipts) whenever the choice changes.
- The privacy policy names every payment-provider service the checkout can show, including its saved-payment wallet (Stripe Link, link.com), and the data you send for tax. PayPal and Klarna are their own controllers: name them with address (PayPal (Europe) S.à r.l. et Cie, S.C.A., Luxembourg; Klarna Bank AB (publ), Stockholm), say the buyer is redirected to them and that Klarna may check creditworthiness. The AGB say which methods the form offers ("zum Beispiel Karte, Apple Pay, Google Pay, PayPal oder Klarna").
- When files are made on the server instead of in the browser (see `app-security`, paid output), the privacy policy must say so: what is sent (the document's data, photo, signature), that nothing is stored or logged, where it runs (the provider's nearest data centre), the legal basis (Art. 6 (1) b GDPR). A policy that promises "your browser makes the files" becomes false the day rendering moves.
- The provider's public business details (support phone, address) appear on receipts: no personal phone number.

## Go-live

- Two steps: keys configured, then one launch date in code switches sales on. The legal pages are published before that date.
- Payment scripts and origins enter the CSP only when every config value exists, so a half-configured site fails closed.
- Record every change to a promise made to users (a launch grant, a free tier) as a dated decision in the product doc, with the lawyer's point number it affects.

## Points that changed or are easy to miss

- **No link to the EU online dispute resolution (ODR) platform.** The platform closed on 20 July 2025 and the duty to link it went with it; remove old links.
- **Accessibility law (BFSG, since 28 June 2025)** covers consumer e-commerce services, but micro-enterprises providing services (under 10 employees and up to EUR 2 million turnover or balance sheet) are exempt. Note the exemption in the project's legal notes and re-check when the business grows.
- **Order buttons:** "Kostenpflichtig kaufen" or "Kostenpflichtig abonnieren" are as clear as "zahlungspflichtig bestellen" (§ 312j Abs. 3 BGB).

## Platform rules (EU DSA, micro-enterprise)

- A named point of contact, a notice form for illegal content that needs no account, a statement of reasons sent to anyone whose content was hidden or removed, and the redress route. Micro-enterprises are exempt from the internal complaints system.

## Privacy points that are easy to miss

- A cookieless analytics beacon that reads device information still needs consent (§ 25 TDDDG). An alternative is counting visits on your own server: a daily salted hash, 16 bytes kept, no IP, user agent or URL stored, no third-party script.
- Per-account usage statistics: one row per account per day, no time, IP or user agent, an objection switch that deletes the rows at once, and an entry in the record of processing (Art. 30 GDPR).
- Posting user activity to the operator's own Discord channel is processing too: put it on the lawyer's list and keep emails, IPs and private content out of the messages.
- Minimum age: stated in the AGB or enforced with an age gate? An owner decision, flagged for the lawyer.
