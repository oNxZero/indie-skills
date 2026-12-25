# Auth details that held up

## Two-factor (TOTP)

- No session row exists until the second factor passes. The function that creates sessions refuses an account with two-factor in the same transaction, for every caller, so no race or cookie trick skips it.
- Pending second-step rows: 32 random bytes, only the SHA-256 stored, 10-minute life, 5 attempts. They end wherever the account's sessions end (password change, reset, ban, method change).
- Replay: accept a code only for a time step later than the last accepted one, with compare-and-set. Allow one step of drift each way.
- Lockout: ten wrong codes in a row lock the step for 15 minutes. Budgets per account and per address (for example 20 and 30 per 5 minutes). A failure that cannot be recorded still answers "wrong".
- The encryption key for stored secrets is never rotated: every enrolled account depends on it.

## Step-up and re-authentication

- Destructive actions (delete account, change sign-in method, transfer ownership) need a recent sign-in checked on the server from a stored timestamp, or the current password or code. The client's claim counts for nothing.
- A provider re-confirmation (OAuth again) must not renew a staff code proof: a stolen browser cookie could otherwise skip it. Test each privileged action for this.
- APIs answer 403 with a pointer to the step-up prompt.

## Login limits that strangers can't turn into a lockout

- A hard limit per address lets anyone lock the owner out by typing wrong passwords (401, 401, 401, 401, then 429 even for the correct password). Keep the per-IP limit hard; make the per-address limits soft: once they are used up the password is still checked, but a correct one gets no session, it sends a one-time sign-in link to the account's mailbox (15 minutes, single use, revoked by a password change or reset). Right and wrong passwords get the **same** answer ("if the details are right, we've sent a link"), so guessing past the limit learns nothing without the mailbox. Two-factor still follows the link.

## Email links (verify, reset, sign-in)

- Issue with the count check in the same statement: `INSERT … SELECT … WHERE (SELECT COUNT(*) … live links of this purpose) < 3`. Parallel requests otherwise created several live reset links. Deleting the old link when a new one is requested is no fix: a stranger's request would then kill the link in the owner's inbox. A successful reset or password change deletes every outstanding link of that account in the same transaction.

## Passwords

- **Hash:** Argon2id where the runtime has it (OWASP: 19 MiB, t=2, p=1). Cloudflare Workers doesn't (`node:crypto` there has no `argon2`), so use its **scrypt with N=2^14, r=8, p=5**, one of the settings OWASP lists as equal. OWASP's first choice, N=2^17, needs 128 MiB, which is the whole memory of an isolate that serves many requests at once; this one needs 16 MiB. Six at a time with 32 MiB each passed in local workerd, which doesn't enforce the limit, so that proves nothing for production. About 0.15 s of CPU: Workers Paid only, and a reason to limit sign-in per network. Not SHA-256, not a home-made loop. PBKDF2 (600,000 rounds, SHA-256) only where a rule asks for FIPS.
- **Salt** of 16 random bytes per password. **Pepper** outside the database: HMAC the password with it before hashing. It can never be changed without resetting everybody, so it lives in the password manager too.
- **Store the settings with the hash** (`scrypt$14$8$5$salt$hash`) and hash again at the next sign-in when they are older than today's. Write it with `WHERE pass = <old value>`, so a password change in the same moment wins.
- **Same work for unknown addresses:** verify against a fixed dummy hash, otherwise the answer time tells who has an account. Compare with `timingSafeEqual`.
- **Rules for people:** 10 characters or more, at most about 200 (a cap, so nobody makes you hash megabytes), any characters, NFKC-normalised, no "one digit and one symbol", no forced changes.
- **One way in:** let "new account" and "forgot password" be one request that mails a link, and choose the password behind the link. No unconfirmed accounts, nobody takes an address before its owner, and the answer never tells whether an account exists. Code and tests: the starter in `new-project`.
- Breached-password check with the k-anonymity range API: only the first 5 hex characters of the SHA-1 leave the server, with padding on. 2 s timeout, a site-wide budget, and it runs last so it is not a free oracle.

## Abuse and honeypots

- An invisible footer link (hidden, `aria-hidden`, `tabindex=-1`, `rel=nofollow`), disallowed in robots.txt. A hit marks the caller's rate identity for an hour; only API reads get penalized so shared addresses keep working. Never serve it to AI agents as hidden instructions (cloaking).
- Count IPv6 per /56, not per address.
- Captcha (Turnstile) on user-generated writes in production, failing closed when only partly configured. Check cheap budgets before the captcha.
- Weighted quotas: `rateLimit(key, limit, seconds, cost)` refuses a call that does not fit and spends nothing then.
- Per-account storage caps counted inside the create's transaction (items, revisions, bytes per day).

## User text

- Clean on the server: remove control, bidi and zero-width characters, cap combining marks, then check the length. NUL never reaches the database.
- Alerts to chat (Discord webhooks): validate the URL, never log it, `allowed_mentions` none, reduce user text so no mention or formatting gets through, no emails or IPs.

## Retention

- Scheduled batches with a row cap per rule; periods in one config that the privacy page quotes.
- A unit test fails when a new user-related table is classified as neither kept nor cleaned by the retention job.
