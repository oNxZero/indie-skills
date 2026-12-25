---
name: secrets-handling
description: Create, store, move and rotate secrets (API keys, HMAC secrets, session secrets, bot tokens, webhooks, CI secrets) without ever printing, committing or pasting them. Covers generating on the server, piping into env files and CI secret stores without echo, .env hygiene, scoped tokens, dual-secret rotation with a transition window, and what to do after a leak. Use when adding a new secret or API token, wiring CI secrets, rotating keys, migrating off an old codebase, reviewing a repo for leaked credentials, or when a secret was exposed.
---

# Secrets handling

**Rule:** a secret should never pass through a chat, a terminal scrollback, a log, a commit or a paste. Generate it where it is used and move it by pipe.

## Creating a secret

- Generate on the machine that needs it: `openssl rand -base64 48` or `openssl rand -hex 32`. At least 32 bytes for HMAC and session keys.
- Write it straight into the env file without echoing:
  ```bash
  ssh host 'umask 077; v=$(openssl rand -hex 32); sudo sed -i "/^APP_SECRET=/d" /srv/app/.env; echo "APP_SECRET=$v" | sudo tee -a /srv/app/.env >/dev/null'
  ```
- If CI needs the same value, pipe it from the server into the CI store without it touching your screen:
  ```bash
  ssh host 'sudo grep -m1 "^APP_SECRET=" /srv/app/.env | cut -d= -f2-' | gh secret set APP_SECRET -R owner/repo
  ```
- Env file: owned by the service user, mode `600`. Load it with systemd `EnvironmentFile=` or the framework's loader.
- Verify a secret exists by its **length or a hash prefix**, never by printing it: `awk '/^APP_SECRET=/{sub(/^[^=]*=/, ""); print length}' .env`.

## Storing

- `.env`, `.env.*` in `.gitignore`, with a committed `.env.example` holding names and comments only.
- Never in client-visible variables (`NEXT_PUBLIC_*`, `VITE_*`): they ship to every browser.
- Scope every token to the least it needs: one zone, one bucket, one permission ("Cache Purge" only, "Object Read & Write" on one bucket). A separate token per job.
- CI deploy keys get a server-side forced command that confines them to one folder.
- A password manager holds the master copy of anything that cannot be regenerated.

## Rotating without downtime

1. Accept **two** values: `SECRET` (new) and `SECRET_PREV` (old). Verification tries both, in constant time.
2. Deploy the server with the new value as current and the old as previous.
3. Update every client or CI build that uses it; ship it.
4. Once logs show nobody uses the old value, remove `SECRET_PREV`.

For session secrets (NextAuth and similar), rotation logs everyone out; announce it or accept it.

## After a leak

- Treat anything that ever lived in git history, a chat, a shared drive or a public paste as **burned**. Deleting the commit does not unleak it.
- Rotate first, clean up second. Reset at the provider (bot token, OAuth client secret, webhooks: delete and recreate), replace in env, restart, then confirm the old value is rejected.
- Check access logs for use of the old value during the exposure window.
- Write down what leaked, when it was rotated, and how it was confirmed dead (checklist in the reference).

## Checklist before every commit

- [ ] `git diff --cached` has no keys, tokens, webhook URLs, private keys, passwords, IPs of private hosts.
- [ ] No `.env`, `*.pem`, `*.p12`, `*.jks`, `credentials*` staged.
- [ ] Logs and error messages added in this change do not print secrets or tokens.

## CI and tooling

- Jobs that hold production secrets install with `npm ci --ignore-scripts`, then run only named toolchain installs. Pin actions to commit SHAs. One least-privilege token per job.
- Scan the source and the **built bundle** for secrets in CI.
- Wrap CLIs that hold credentials in a script that redacts output and refuses interactive `login` and `logout` (for example `npm run cloudflare -- <args>`).
- One credential file per purpose (app env, deploy token, runtime secrets, CI token, bot token), all git-ignored, mode `600`.
- Prefer commands that prompt for the value (`wrangler secret put NAME`) so it never appears in a shell line.
- Keep a dated table of token expiry dates with a reminder before each one.

## Traps

- `echo $SECRET` in a script ends up in CI logs. GitHub masks registered secrets, but not values derived from them.
- `set -x` prints every expanded variable.
- Old secrets in query strings (`?token=...`) end up in proxy logs and analytics. Use headers.
- **Some keys must never rotate:** the key that encrypts stored two-factor secrets or other data at rest. Rotating it locks out every user who depends on it. Keep a copy in the password manager and say so in the runbook.
- A secret used for two purposes is rotated for both at once. Derive separate subkeys per purpose: `sha256("purpose|" + secret)`.

## Files

| File | Use |
| --- | --- |
| `references/leak-checklist.md` | Rotation checklist per secret type, a gitignore block, and a quick repo scan |
