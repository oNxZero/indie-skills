# Sign in with Google

The setup for a small web app on Cloudflare Workers, in order.

## Google Cloud console

1. One project per product.
2. Before the consent screen: create a Google Group for the public support address (`email-and-domains`), so the screen never shows a private address.
3. Google Auth Platform: app name, the group as user support email, audience **External**, the brand's `support@` as developer contact (not public).
4. Branding: app domain, privacy policy and terms links on the product's own domain, authorised domain. **No logo at first**: uploading one sends the app to a review that takes days.
5. Data access: only `openid`, `userinfo.email`, `userinfo.profile`. These are non-sensitive, so no review.
6. Audience: **Publish app**. In testing mode only listed test users can sign in.
7. Clients: one Web application client. JavaScript origin `https://<domain>`, redirect URI exactly the callback the code builds (`https://<domain>/api/auth/google/callback`). A trailing slash or `www` mismatch gives `redirect_uri_mismatch`.

## Keys

- Client ID and secret are runtime secrets on the Worker (dashboard "Secret" type or `wrangler secret put`), never CI secrets and never pasted into chat. Secrets apply without a deploy.
- Check afterwards that the Worker lists both secret names; never print values.

## Code rules

- PKCE and a signed `state`; compare state before exchanging the code.
- Accept only `email_verified=true`.
- Never merge a Google sign-in into an existing password account just because the email matches. Require proof (sign in with the password first, or a confirmation mail).
- If the account has two-step login on, a Google sign-in still asks for the code, or the docs say why not.
- A cancelled consent and a bad state land on a page with a retry button, not a raw error.

## Legal

The privacy policy names the provider, the data received (name, email, picture, account id), purpose, legal basis and third-country transfer, and how to disconnect the app in the Google account (`privacy-legal`).
