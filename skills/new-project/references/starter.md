# The starter

`starter/` is a small working app to copy: one Cloudflare Worker with static pages, D1, accounts by e-mail and password, app mail, tests and a deploy workflow. No framework and no runtime dependency, so it is quick to read and easy to move into Vite, Hono or Next.js later. The site texts are plain English; translate them in `public/`, `src/` and the mails in `src/auth.ts`.

## What is in it

| Part | Where | What it does |
| --- | --- | --- |
| Accounts | `src/auth.ts` | One request for "new account" and "forgot password": a mail link, then the password. Sign in, sign out here or everywhere, export, delete |
| Request gate | `src/http.ts` | Exact origin, rate limit, JSON only, bounded body, Turnstile that fails closed, IPv6 counted per /56 |
| Passwords and tokens | `src/crypto.ts` | scrypt with a pepper, settings stored with the hash and renewed at sign-in, leak check, tokens stored hashed |
| Mail | `src/mail.ts` | One layout, text and HTML, through the Email Service binding |
| Pages | `public/` | Home, sign-in, choose a password, account, 404, an imprint and a privacy page to fill in; security headers in `_headers`; robots, security.txt |
| Tests | `test/` | 15 tests with the denied cases, on the real migrations, about a second |
| Deploy | `.github/workflows/deploy.yml` | Tests, placeholder check, migrations, Worker, optional secrets, and a check that the live site serves the commit |

**Not in it:** two-factor, Google sign-in, payments, legal texts, a changed e-mail address, the product's own look. Add them with `app-security`, `stripe-payments`, `privacy-legal` and `ui-quality`.

## Start a project with it

1. Copy the folder with its dot files into the new repo (`cp -r starter/. <repo>/`), then `node scripts/setup.mjs <worker-name> <domain> "<Brand>"`.
2. `npm install` and commit the lock file; `cp dev.vars.example .dev.vars`; `npm run dev`; open `http://localhost:8787`. Mails are not sent locally: the dev log names a file with the text, and the link in it works.
3. `npm run check` and `npm test`.
4. Database: `npx wrangler d1 create <name>` (with `--jurisdiction eu` to keep the data in the EU) and put the id into `wrangler.jsonc`. The jurisdiction can't be changed later.
5. Mail: onboard the domain in the Cloudflare Email Service (`email-and-domains`). Mail to anybody needs the Workers Paid plan, and so does the password hash (about 0.15 s of CPU; the free plan allows 10 ms).
6. Turnstile: make a widget for the domain. The site key goes into `wrangler.jsonc`, the secret into the GitHub secrets.
7. GitHub secrets, typed by the owner: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `TURNSTILE_SECRET`, `PEPPER`. Make the pepper in the password manager (32 characters or more) and **keep it there**: GitHub never shows a secret again, and without it no stored password works.
8. Fill in every `TODO`. `npm run ready` lists what is left; the deploy refuses to run until it is empty.
9. First deploy: run the workflow by hand with `push_secrets` on. Until the secrets are there, the API answers 500 on purpose.
10. Go through `cloudflare-zone.md`, then `launch-checklist.md`.

## Rules when you extend it

- A new route that changes something starts with `gate()`, then `userOf()`, then a limit. Add its denied cases to the tests.
- A new table with a `user_id` goes into `exportAll` and `remove`, and into the privacy policy.
- A new host goes into the CSP in `_headers` and into the privacy policy.
- Migrations only add. The workflow applies them before the new Worker is live, so the old Worker has to live with them for a moment.

## Traps

- `wrangler dev` with a domain in `routes` rewrites the browser's `Origin` to that domain, so an exact origin check refuses every local request while all tests are green. `--local-upstream localhost:8787` in the `dev` script fixes it. Start the app once and click through it; tests that call the handler directly can't see this.
- A `__Host-` cookie needs HTTPS. Chrome and Firefox accept it on `localhost`, Safari doesn't.
