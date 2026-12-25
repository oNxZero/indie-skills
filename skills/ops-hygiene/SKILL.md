---
name: ops-hygiene
description: Keep a small stack recoverable and quiet: a VPS with a website, API, database and bot, or an app on Cloudflare Workers with D1 (Time Travel, export, Workers Issues alerts). Covers off-box encrypted backups to Cloudflare R2 that stay inside the free tier (encrypt before upload, skip if unchanged, byte budget prune), health alerts that fire only on change and watch backup freshness, deploy locks so two deploys never overlap, build retries with a clean cache, loopback-only service binds, restore drills, and runbooks in each repo's README. Use when setting up or reviewing backups, monitoring or alerts, writing deploy scripts, after a backup silently failed, before a server migration, or when writing a disaster recovery checklist.
---

# Ops hygiene

**Rule:** if a backup has never been restored, it is a hope. If an alert fires every five minutes, it is noise. Build both so they are trusted.

## Off-box backups

- **Off the box.** A backup on the same server dies with it. Use object storage (Cloudflare R2: no egress fees, no per-file size cap) instead of git (GitHub refuses files over about 100 MB; a growing archive breaks silently one day).
- **Encrypt before upload** with `age` to a public recipient. The storage only ever holds ciphertext; the private key lives off the server in the password manager.
- **Skip if unchanged:** hash the file tree (names, sizes, mtimes); if equal to last run, only refresh the freshness stamp.
- **Byte budget prune:** after each upload delete the oldest snapshots until the total is under a budget (for example 7 GiB when the free tier is 10 GB). R2 bills on peak storage, so the budget keeps it free forever. Deletes are free. Also cap the count. Always keep the newest.
- **Sanity checks:** fail if the archive is tiny (empty source) or huge (runaway directory).
- **Scoped credentials:** an R2 token with Object Read & Write on that one bucket, in a root-only env file.
- **Not configured yet:** exit 0 without refreshing the stamp, so monitoring keeps showing it as pending instead of the job failing loudly every day.
- Exclude regenerable data (build output, official assets).
- Separate jobs per data source (database dump, site data, bot data), each with its own stamp.

For an app on Workers and D1 (Time Travel, export, error alerts, restore drill): `references/cloudflare.md`.

## Health alerts

- A timer (every few minutes) checks: each systemd unit active, each container running and healthy, each HTTP health URL on loopback, each backup stamp younger than 36 hours.
- **Alert on change only:** keep the last state in a file; post "went down" and "came back" when a check flips. No repeats.
- Post to a private staff channel (a Discord webhook from a root-only env file). Also alert on SSH logins.
- Turn on 2FA and email alerts at every provider (GitHub, Cloudflare, host). Those are the other doors.

## Deploy scripts

- **Lock:** `exec 9>/var/lock/app-deploy.lock; flock -w 600 9 || exit 1`. Two overlapping builds writing the same output folder fail in strange ways.
- **Build retry:** if the build fails, clear the build cache and retry once. The running site keeps serving the old build until the restart, so a failed build never takes it down.
- `set -euo pipefail`. Pull with `--ff-only`. Restart, then print status.
- Post-deploy steps that are nice to have (CDN purge, cache warm) never fail the deploy.
- Services run as their own user, bind `127.0.0.1`, and sit behind nginx. Check with `ss -lntp` that nothing listens on `0.0.0.0` except nginx and SSH.
- Logs rotate with a fixed retention that matches the privacy policy.

## CI and platform traps

- **"Deployed" is not "served".** Return the build version in a response header and check it from outside after every deploy.
- **A green merge that deployed nothing:** a reusable workflow asked for more permissions than its caller, so every deploy run ended in `startup_failure`, unnoticed for days. After any workflow change, confirm a deploy actually ran.
- **Actions minutes are a budget** on the free plan (2,000 a month). A job every 15 minutes alone needs about 2,900, and Actions stops until the reset. Put frequent checks on the server's timers or the platform's cron.
- **Dashboard settings get overwritten** by deploys that ship config. Keep switches in the repo.
- **Mail:** SPF, DKIM, DMARC with reports, MTA-STS and TLS-RPT on every sending domain, and a full lockdown on every domain that never sends (`email-and-domains`). DMARC moves to reject once reports show only your own senders.
- **Keep an "owner actions" table** of what only a human can do (DNS, provider consoles, token expiry dates), each with a date.

## Runbooks

Each repo's README answers, for someone reading it in a year: what it owns, where it runs, how to deploy, how to bring it back after a crash, after a bad deploy, after a total wipe, and the smoke checks. Hostnames and paths yes; secrets never.

## Restore drill (do it once per quarter)

- [ ] Download the newest snapshot, decrypt, unpack into a scratch folder.
- [ ] Spot-check recent files are there.
- [ ] Time it. Write the exact commands into the README.

## Traps

- A backup job that fails every day for months because nobody watches its freshness. Monitor the stamp, not the exit code.
- Timers without `Persistent=true` skip runs that fell during downtime.
- Backups inside the git work tree get wiped by a clean checkout. Keep data under `/var/lib/<app>`.
- Root-owned build folders block later builds as the service user; build as the service user.

## Files

| File | Use |
| --- | --- |
| `scripts/r2-backup.sh` | Encrypted, skip-if-unchanged, budget-pruned backup to R2 via rclone |
| `scripts/health-alert.sh` | Change-only health checks with a Discord webhook |
| `references/cloudflare.md` | Backups, restore drill and error alerts for Workers and D1 |
| `references/systemd.md` | Timer and service units, and the install steps |
