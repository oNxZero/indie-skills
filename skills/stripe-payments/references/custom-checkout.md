# Your own payment step (Checkout Session, custom UI mode)

The site shows the summary, the consent box and the final button; Stripe supplies only the card fields (Payment Element), styled to the site. The server keeps Checkout Sessions, so prices, invoices, customers and subscriptions work as with hosted Checkout.

## Server (Workers, stripe-node)

```js
const CHECKOUT_UI_API = '2025-09-30.clover'; // must match the Stripe.js build the page loads

const session = await stripe.checkout.sessions.create({
  mode: 'subscription',                // or 'payment' for a pass / one-off
  ui_mode: 'custom',
  return_url: `${origin}/app?paid={CHECKOUT_SESSION_ID}`,
  customer,                            // created or updated with invoice_settings.footer and preferred_locales: ['de']
  customer_update: { address: 'auto', name: 'auto' },
  // no payment_method_types: the account's Default payment method configuration decides (SKILL.md)
  automatic_tax: { enabled: false },   // Kleinunternehmer
  line_items: [/* catalog price by lookup_key, or price_data */],
  metadata: { purchaseId, userId, consentAt },
  subscription_data: { metadata: { purchaseId, userId, consentAt } },
}, { idempotencyKey: `checkout-${purchaseId}`, apiVersion: CHECKOUT_UI_API });

return json({ clientSecret: session.client_secret, publishableKey });
```

- Pin the API version per request only for this call; the rest of the code keeps the SDK default.
- With newer API versions a subscription session creates the subscription only after payment; read it from the completed session (`expand: ['subscription']`).
- A pass (`mode: 'payment'`) adds `invoice_creation: { enabled: true, invoice_data: { footer } }`.
- Answer `{ url }` (hosted Checkout) when no publishable key of the same mode is configured.

## Client

```js
// Load only when a payment starts; must come from js.stripe.com
s.src = 'https://js.stripe.com/clover/stripe.js';

const checkout = Stripe(pk, { locale: 'de' }).initCheckout({   // synchronous in clover
  clientSecret,
  elementsOptions: { appearance, fonts: [{ family: 'Brand Sans', src: `url(${origin}/fonts/brand-400.woff2)`, weight: '400' }] },
});
const el = checkout.createPaymentElement({ layout: { type: 'tabs' }, wallets: { link: 'never' } });
el.on('ready', ...); el.on('change', (e) => setComplete(e.complete)); el.mount(box);
const loaded = await checkout.loadActions();          // { type: 'success', actions } or error
// on submit:
const r = await loaded.actions.confirm();             // success redirects to return_url
if (r.type === 'error' && !['card_error', 'validation_error'].includes(r.error.type)) showError(r.error.message);
```

- Appearance: `theme: 'stripe'`, the brand's primary, text, danger and background colours, radius, `focusBoxShadow`, and rules for `.Input`, `.Input:focus`, `.Input--invalid`, `.Label`, `.Tab--selected`. The fields then look like the site's own inputs.
- Fonts load inside Stripe's iframe from your domain: serve `/fonts/*` with `Access-Control-Allow-Origin: *`.
- `wallets: { link: 'never' }` hides the Link sign-up box (phone and name fields) under the card.

## Headers

```
script-src 'self' https://js.stripe.com
frame-src  https://js.stripe.com https://*.js.stripe.com https://checkout.stripe.com https://hooks.stripe.com
connect-src https://api.stripe.com https://checkout.stripe.com https://*.stripe.com
img-src    https://*.stripe.com
Permissions-Policy: payment=(self "https://js.stripe.com" "https://checkout.stripe.com")
Cross-Origin-Opener-Policy: same-origin-allow-popups
```

Name js.stripe.com, Stripe's cookies for fraud prevention and Link in the privacy policy; say that Stripe loads only when a payment starts.

## The page

1. Plan step: plans as one list (radio dot, name, short line, price right), the consent box, a plain line under it ("Kurz gesagt: …"), button "Weiter zur Zahlung".
2. Payment step: a summary box (product, price, "im Monat"/"einmalig"), the card fields, the final button with the legal wording and the price, a back link, one line on what happens after paying.
3. On the account page the same step opens in a dialog rendered into `body`, consent first, checkout created only after the box is ticked.

## Contract confirmation mail

- Sent once per purchase when the purchase is first confirmed (idempotency by a per-purchase counter).
- Product, price, term, renewal and cancellation, the consent time, the § 19 note, and the terms and the withdrawal notice as attachments: fetch the built pages from the asset binding, cut to `<main>`, wrap in a minimal HTML document, attach as `text/html` files (raw bytes, not a base64 string).
- At most three facts in the mail's fact row; more get crushed on phones.
