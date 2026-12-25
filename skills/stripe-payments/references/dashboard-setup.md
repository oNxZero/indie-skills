# Stripe dashboard setup, in order

Click paths as of late 2026; menus move, so if a screen differs ask the owner for a screenshot before guessing. The owner does every step; the agent checks what the connector can read (account details, branding, payment method domains, portal configurations, tax settings).

## 1. Create the account

- Account menu → **Create account** → **Create an account in an organisation** (name the organisation after the legal business).
- Account name = brand, country of operation.
- "Select an existing account to get paid sooner": reuse the verified person and bank.
- Onboarding screens: see the table in `SKILL.md`. Its picks are for a seller without VAT (Kleinunternehmer); with regular VAT, "Collect tax" is the other choice.
- Review: change the statement descriptor to the brand domain; check the support phone.

## 2. Business settings (⚙️ → Business)

- **Business details / Public details:** public name, product description (what is sold and the prices), support email (brand), support URL (contact page), support address (Impressum service address), privacy policy URL, terms URL.
- **Account details:** time zone (Europe/Berlin).
- **Branding:** icon and logo (square PNG, 512 px works), brand colour and accent colour, checkout button style. The agent can set colours through the API but not upload files.
- **Customer emails:** successful payments, refunds. Optional custom email domain (DNS records added by the agent in Cloudflare, "DNS only").

## 3. Billing settings (⚙️ → Billing)

- **Subscriptions and emails → Customer emails:** emails when card payments fail, about expiring cards; no trial or renewal reminders unless trials exist.
- **Payment method updates:** "Link to a Stripe-hosted page".
- **Subscription management link:** off when the site handles cancelling.
- **Manage failed payments:** if all retries fail → cancel the subscription.
- **Manage invoices sent to customers:** send finalized invoices.
- **Invoice template footer:** only needed when the code does not set `invoice_settings.footer` on customers.
- **Customer portal:** nothing to do when the code creates its configuration.

## 4. Payments

- **Payment method domains:** add the site's domain (or let the agent create it through the API).
- Payment methods (⚙️ → Payments → Payment methods → Default): keep Cards, Apple Pay, Google Pay, Klarna, PayPal on and switch the rest off with the ⋯ on each row; the form shows the list at once, because the code sets none. PayPal opens PayPal's own signup for a business account (see SKILL.md, Payment methods). The agent reads the configuration back.
- Webhooks (Developers → Webhooks → Add destination): endpoint `https://<domain>/api/stripe/webhook`, your account, the API version the dashboard suggests, the events listed in SKILL.md. Copy the signing secret (`whsec_…`) straight into the repo secret `STRIPE_WEBHOOK_SECRET`, deploy, then "Send test event" or wait for a real one and check the 200 in the event log.

## 5. Keys (Developers → API keys)

- Sandbox: copy `sk_test_` and `pk_test_` into the repo secrets for the test run.
- Live: copy `pk_live_`; **Create secret key** → "Full access except sensitive operations" → name `<project>-worker-live`, note where it is stored → copy once into the repo secret. Delete unused live keys.

## 6. Organisation-wide

- Every brand account gets the same settings; compare them side by side once a year. A missing payment method domain or customer email on one brand is the usual gap.
