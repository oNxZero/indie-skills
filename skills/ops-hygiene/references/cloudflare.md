# Backups and error alerts for an app on Workers and D1

Checked against Cloudflare's docs in December 2026.

## Backups of D1

| Layer | Protects against | Effort |
| --- | --- | --- |
| **Time Travel** (always on): any minute of the last 7 days (free) or 30 days (paid) | a bad migration, a wrong `DELETE` | none |
| **Export to a file or R2** | noticing after more than 30 days, losing the account | a job plus a watch on it |

- Before every risky migration write down the bookmark: `npx wrangler d1 time-travel info <name>`.
- Go back: `npx wrangler d1 time-travel restore <name> --timestamp <RFC3339>` or `--bookmark <id>`. It **overwrites the live database in place**, new sign-ups and orders since then included. The answer names a bookmark that undoes it; write it down. For one lost table, export the current state first and copy only what is missing.
- A deleted database can be undeleted only within 7 days.
- Export: `npx wrangler d1 export <name> --remote --output=dump.sql`. It **blocks the database while it runs**, so at night, and it needs a token with D1 **Edit**, not Read. Databases with full-text tables need `--compatibility sqlite3_cli_only`, and that file can't be imported into D1 again.
- The dump holds personal data: encrypt it before it is stored anywhere (`age`, `scripts/r2-backup.sh`), never commit it, and give it a deletion date that matches the privacy policy. A deleted account lives on in backups until then; say so in the policy.
- On a schedule without a server: a Workflow with a schedule that calls the export API and streams the file to R2 (Cloudflare's example "Export and save D1 database"). Its token can write the database, so it belongs in its own small Worker without a route, and the bucket gets a lifecycle rule.
- **R2 has no Time Travel.** A deleted file is gone. Give files people paid for or uploaded a second copy or a bucket lock.
- Secrets aren't in any backup. The pepper and encryption keys belong in the password manager; without them a restored database is useless.

### Restore drill

Every quarter, and once before launch. Into an empty local database, never the live one:

```bash
npx wrangler d1 export DB --remote --output=dump.sql
npx wrangler d1 execute DB --local --persist-to /tmp/drill --file=dump.sql
npx wrangler d1 execute DB --local --persist-to /tmp/drill --command "SELECT COUNT(*) FROM users"
```

- [ ] The counts match the live database, and `d1_migrations` is in it.
- [ ] The app starts on the copy and a test account can sign in (this proves the pepper is the right one).
- [ ] The time it took and the commands are in the README; the dump and the copy are deleted.

## Hearing about errors

- **Workers Issues** groups uncaught exceptions, 5xx answers and `console.error`. Turn it on in the config (`"observability": { "issues": { "enabled": true } }`, wrangler 4.134 or newer); a switch in the dashboard is undone by the next deploy. `upload_source_maps: true` makes the stack readable.
- Add an **automation** to a chat webhook or mail with threshold 1, and a recurrence trigger. Without one, nobody looks.
- An error you catch is invisible until you pass it on: `console.error(error)` before the friendly answer, the error object and not only a text. Never put addresses, tokens or request bodies into it.
- **What should be loud although nothing breaks:** a used-up mail budget, a missing secret, a payment event that couldn't be booked.
- **What stays quiet:** 4xx, wrong passwords, a challenged bot. An alert people mute is worth nothing.
- **Outside view:** Issues can't report a Worker that never runs (DNS, certificate, a WAF rule that blocks everybody). One uptime check from outside on `/api/health` covers that.
- **Test it:** after the first deploy cause one error on purpose and see the message arrive.
