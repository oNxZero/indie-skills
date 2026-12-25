---
name: stripe-payments
description: Take payments with Stripe as a small seller in Germany, from setup to the live switch. Covers one Stripe account per brand inside one organisation, the onboarding choices (no Managed Payments, no Stripe Tax for a Kleinunternehmer, Radar Lite), keys and modes (sandbox test keys, restricted live keys, publishable key in the same mode), test mode on the production site for the owner only, the three checkout shapes and why building your own payment step pays off, the server-side consent and contract confirmation mail, the § 19 invoice footer, the customer portal created by code, payment methods (PayPal, wallets, fees, why SEPA waits), the email domain, receipts, the product catalog, customers per mode, the signed webhook for refunds, cancellations and renewals, which mails buyer and seller get, test cards, and the go-live order. Use when adding payments to a project, setting up or auditing a Stripe account, changing the checkout, switching from test to live, or when a payment, invoice or receipt looks wrong.
---

# Stripe payments

**Rule:** money settings are owner decisions. The agent reads, builds and checks; the owner types keys, accepts terms and clicks dashboard settings, with exact click paths from the agent (`agent-workflow`). German consumer rules live in `privacy-legal` (`references/selling-in-germany.md`); this skill is the Stripe side.

**Written for sellers in Germany.** Accounts, keys, checkout, webhook, testing and traps apply anywhere; the § references, the consent box and the Kleinunternehmer footer (small business without VAT) are German. Prices and fees are as of late 2026: check them. Not legal or tax advice.

## Accounts

- One **organisation** for the operator, one **account per brand** inside it ("Create account in an organisation", reuse the verified business details). Customers, payouts, branding, invoices and keys stay separate; reporting is shared.
- A new account copies fields from the account it was created from. Check and fix every one: public business name, **product description**, support email, support URL, statement descriptor, logo, icon, colours, time zone.
- Public details appear on receipts and the checkout: brand support address, the service address from the Impressum (not the home address), no personal phone number.
- Statement descriptor: the brand's domain in capitals (`BRAND.COM`), so buyers recognise the charge. The shortened descriptor is optional and at most 10 characters; leave it empty unless products set their own.

## Onboarding choices

| Screen | Pick | Why |
| --- | --- | --- |
| Products | Payments and subscriptions; **untick "Collect tax"** for a Kleinunternehmer | Stripe Tax costs per transaction and would add VAT |
| "Let us handle it" (Managed Payments) | **Pick what you need** | Merchant of record: about 3.5 % extra, Stripe becomes the seller and charges VAT, your AGB and Widerruf texts no longer fit |
| Fraud protection | **Radar Lite (included)** | Standard costs per screened payment; upgrade only when disputes show up |
| Tax calculation | Skip | |
| Climate | Skip | |
| Review | statement descriptor, support phone | both are customer-facing |

## Keys and modes

- Test keys come from a **sandbox** (account menu, "Switch to sandbox"); its standard `sk_test_` and `pk_test_` are shown directly. A restricted `rk_test_` only exists there, so an `rk_live_` made by mistake means you were in live mode.
- Live secret key: **restricted**, "Full access except sensitive operations" (no payouts, transfers, issuing). Stripe shows it once; it goes straight into the repo secret, never into chat.
- The publishable key must be in the **same mode** as the secret key. The code checks the prefixes and falls back to the hosted page when they differ.
- Mode follows the secret key prefix: none = free launch phase, test = paywall only for browsers with a test cookie (`/api/paytest?on=1`), live = paywall for everyone. This lets the owner test on the real domain while visitors see nothing.
- Purchases and customers are per mode. Never reuse a stored customer id across modes: after switching keys, a test-mode customer makes live checkout fail with "No such customer". Reuse a customer only if a paid purchase exists in the current mode.
- **A deploy pushes the secrets.** Once the live keys are in the repo, the next merge goes live. Give the Deploy workflow a manual input `push_secrets` (default true) and skip the secret-sync step when it is false: fixes then ship with `[skip ci]` on the merge and a manual deploy that keeps the test keys in the platform until the owner says go.

## Checkout shapes

1. **Hosted Checkout** (redirect to checkout.stripe.com): least code, always the fallback.
2. **Embedded Checkout** (`ui_mode: 'embedded'`): Stripe's whole page in an iframe, with its own coloured header and "Powered by Stripe". It looks foreign on a site with its own style.
3. **Your own payment step** (Checkout Session in `custom` UI mode plus the Payment Element): your summary, your consent box, your final button, only the card fields from Stripe in your font and colours. Worth it once the product sells. Details and code: `references/custom-checkout.md`.

The final button carries the legal wording ("Kostenpflichtig abonnieren", "Kostenpflichtig kaufen"); the plan step's button says "Weiter zur Zahlung".

## What the server does on checkout

- Refuses without `consent: true` (the immediate-start box, § 356 Abs. 5 BGB) and stores the consent time in the session metadata.
- Creates or updates the Stripe customer with `invoice_settings.footer` = "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet." for a Kleinunternehmer. Every invoice, renewals included, then carries it without a dashboard setting. Use an idempotency key per user, mode and day.
- `automatic_tax: false` and no order IP for tax under § 19. With regular VAT see `privacy-legal`.
- **No payment method list in code.** Leave `payment_method_types` out, so Checkout uses the account's Default payment method configuration, and curate that list in the dashboard (see Payment methods). A hard-coded `['card']` keeps PayPal out, and in Germany customers ask for it.
- Set `preferred_locales: ['de']` on the customer you create or update, or Stripe's receipts and invoices come out in English ("1 × Product (at €4.90 / month)").
- One open checkout per account; reuse it only if the amount, kind and UI mode match **and** it carries `payment_method_configuration_details`. A session made under an older method list keeps that list for 24 hours: after switching methods you still see cards only until the old session was expired and replaced.
- Rate limit per account and per IP; require a verified email before money moves.

## After payment

- Confirm on return (`?paid=<session>`) and again later with growing gaps for lost redirects.
- **Build the webhook before launch.** Without it, anything done in the Stripe dashboard never reaches the site: after a refund and cancellation there, the site still shows the plan as paid. Endpoint `POST /api/stripe/webhook`, signature checked first (Stripe SDK `constructEventAsync` with `createSubtleCryptoProvider()` on Workers, 300 s tolerance), events of the other mode acknowledged and ignored, each event id handled once (released on error so Stripe's retry runs it), and every handler re-reads the object from Stripe instead of trusting the payload. Subscribe: `checkout.session.completed`, `.async_payment_succeeded`, `.expired`; `customer.subscription.updated`, `.deleted`; `invoice.paid`, `.payment_failed`; `charge.refunded`; `charge.dispute.created`. A **full** refund or a dispute ends access now and cancels the subscription at Stripe (a refund alone doesn't cancel it); a partial refund changes nothing. The signing secret is a repo secret like the keys; without it the endpoint answers 404 and the re-read-when-expired fallback stays. Read the invoice's subscription in both API shapes (`invoice.subscription` and `invoice.parent.subscription_details.subscription`).
- Send **your own contract confirmation mail** once per purchase (§ 312f BGB): product, price, term, how to cancel, the consent with its time, the AGB and Widerrufsbelehrung attached. Stripe's receipt does not cover this.
- Turn on Stripe's customer emails anyway: successful payments, refunds, failed card payments, expiring cards, finalized invoices. Payment-method update links go to the Stripe-hosted page.
- Failed payments: if all retries fail, **cancel the subscription**. Past-due must not keep benefits.

## Payment methods

- The **Default** configuration in Settings → Payments → Payment methods decides what the payment form shows, at once, for every open form. Stripe switches on a long list by default (Amazon Pay, Bancontact, BLIK, EPS, Kakao Pay, Naver Pay, PAYCO, Pix, Samsung Pay, Satispay, MB Way, Link). For German consumers keep: Cards, Apple Pay, Google Pay, PayPal, Klarna; Revolut Pay if the owner wants it. Checkout hides what can't pay the purchase (no recurring support for a subscription).
- The Stripe connector can only **read** payment method configurations; the owner clicks the toggles (⋯ on each row). Read the configuration back through the API to check.
- **PayPal** needs a PayPal **business** account linked from that screen: an address not on the owner's personal PayPal (a non-public role address such as `admin@` is safer than the Impressum's `contact@`), "Einzelunternehmer" for a sole trader, the personal **Steuer-ID** (11 digits) as TIN when there is no USt-IdNr., the registered home address as business address (a c/o Impressum service is usually rejected), category "Digitale Güter – Anwendungen" for software, the tax-residence self-certification. Untick PayPal's marketing box.
- **Fees on small amounts:** PayPal takes 2.99 % + 0.39 € (0.54 € of 4.90 €); EU cards through Stripe about 1.5 % + 0.25 €. Still offer PayPal: in Germany many buyers won't buy without it.
- **SEPA direct debit stays off** until the webhook exists and the owner accepts the risk: it confirms after 2 to 14 days, and the buyer can reverse it for 8 weeks after downloading everything.

## Portal, wallets, mail domain, catalog

- **Customer portal:** create its configuration from code (find by metadata, else create): invoices, payment method, name and address. Turn cancelling and plan changes **off** when the site does them, so records and mails stay in step. Without a saved configuration, live portal sessions fail.
- **Payment method domains:** register the site's domain (API `POST /v1/payment_method_domains`, the Stripe connector can do it) or Apple Pay and Google Pay never show in a custom payment form.
- **Custom email domain** (receipts from `brand.com`): Stripe gives a TXT, six DKIM CNAMEs and a `bounce` CNAME. Add them "DNS only"; keep the existing DMARC (one per domain). A DKIM key can stay empty on Stripe's side for a while; if it does not verify within 72 hours, remove and re-add the domain to get new keys.
- **Which mails go out** for one purchase: yours (contract confirmation) and Stripe's receipt to the buyer, plus PayPal's own payment mail in the buyer's PayPal; the seller gets PayPal's "Zahlungseingang" (gross) and "Zahlung erhalten" (net of fee). Stripe's mails come from `@stripe.com` until the custom email domain is verified, and in English without `preferred_locales`. Stripe also mails the buyer on every refund.
- **Product catalog:** inline `price_data` works but leaves the catalog and reports empty. Prefer catalog products and prices with `lookup_key`s, created per mode, and look them up by key; keep inline data as a fallback.

## Testing

Cards: `4242 4242 4242 4242` paid, `4000 0000 0000 0002` declined, `4000 0027 6000 3184` 3-D Secure (click Complete). Any future date, any CVC. Test every path in test mode on the production site: subscription, one-off, declined, 3-D Secure, plan switch, cancel (account and public button), withdraw, portal, contract mail with attachments, invoice footer. Then live: one real small purchase, checked and refunded. Pay that one by card: a PayPal test costs its fee. A refund in the dashboard does not cancel the subscription on its own; the webhook does.

## Go-live order

1. Owner: account settings done (`references/dashboard-setup.md`).
2. Owner + agent: full test-mode run passed.
3. Owner: live keys into the repo secrets.
4. Owner says go; agent deploys and checks `payments: live`, the payment form, the hosted fallback.
5. Owner: one real purchase, mail and invoice checked, refunded.

## Traps

- Copied account fields from a sibling brand (see Accounts).
- Live keys in the repo make every deploy a launch.
- `customer_update` needs `customer`; creating the customer yourself lets you set the footer and avoids `customer_creation`.
- The custom UI mode and Stripe.js must speak the same API version. Pin the version on the session create call only, load the matching versioned Stripe.js, and don't let a dependabot SDK major bump change the default version for every other call unnoticed.
- A dialog rendered inside an element with a CSS transform (slide-in cards) is trapped in that element: the payment window gets cut off and its button can't be reached. Render it into `body`.
- A refund in the dashboard doesn't cancel the subscription and, without the webhook, doesn't end access on the site.
- Payment method changes don't reach a checkout session that is already open (see the reuse rule above).
- Show a declined card once: Stripe already prints card errors under its fields; show your own message only for other errors.
- Receipts and invoices go to the address stored on the Stripe customer, not the account. When a user changes their account e-mail, update `customers.update(id, { email })` after the database change; a Stripe error is logged and must not undo the change (data accuracy, Art. 5(1)(d) GDPR).

- **Idempotency keys are unique per intended change**, not built from the values alone. A key like `upgrade-<user>-<price>` repeats on upgrade, downgrade, upgrade, and Stripe replays the first answer without changing anything: the customer gets the higher plan at the lower price. Include a per-change id (the purchase or change record's id). Sync the stored amount from Stripe's billed price on every webhook and keep a test that replays that sequence.

## Ending early with a pro-rata refund

When the owner wants withdrawals and extraordinary cancellations without the inbox:
- Only for proven requests (signed in, contract number, or a confirmation link); anyone else gets the normal end of the paid period, so a stranger can't end someone's contract with a refund.
- Refund by time: every paid invoice of the running period for the time it still has (an upgrade invoice counts from its own date); a pass for its own period, and a pass stacked behind another one that has not started goes back in full.
- Claim the purchase row first (`status = 'ending'`), mark each refund with metadata naming the purchase and the reason, and skip a payment that already has one, so a repeated request never refunds twice.
- If any Stripe call fails, give the row back its state, enter the cancellation for the end of the period and send the owner one mail. Access must not stop while the contract still runs.
- Test the routes end to end with a fake Stripe client that keeps state (subscriptions, invoices, refunds), including a repeat request, a failure and stacked passes.

## Files

| File | Use |
| --- | --- |
| `references/dashboard-setup.md` | Every dashboard setting with its click path, in order |
| `references/custom-checkout.md` | Your own payment step: session, Stripe.js, appearance, fonts, CSP, consent, confirmation mail |
