# Leak and rotation checklist

## Per secret type

| Secret | How to rotate | Confirm the old one is dead |
| --- | --- | --- |
| Discord bot token | Developer Portal, Bot, Reset Token | Old token login fails |
| OAuth client secret | Provider console, reset secret, update env, restart | Old secret token exchange fails |
| Webhook URL | Delete the webhook, create a new one, put the URL only in env | Old URL returns 404 |
| Session secret (NextAuth etc.) | New random value, restart | Old sessions are logged out |
| Your own API keys | New random value on both sides, restart both | Old key gets 401 |
| HMAC or attestation secret | Dual-secret rotation (current and previous) | Remove previous; old builds refused |
| Cloud tokens (Cloudflare, AWS, R2) | Create a new scoped token, swap, then revoke the old | Old token API call returns 401/403 |
| SSH deploy key | New key pair, update authorized_keys and CI secret, remove the old line | Old key login refused |
| Payment provider keys | Roll keys in the dashboard | Old key rejected |
| Database user password | `ALTER USER` or the provider console, update the URI | Old URI auth fails |

## After rotation

- [ ] Every old value tested and rejected.
- [ ] No production secret left in any repo, paste, chat or ticket you control.
- [ ] Access logs checked for use during the exposure window.
- [ ] Note written: what, when, how confirmed. No values in the note.

## .gitignore block

```gitignore
.env
.env.*
!.env.example
**/credentials*
*.pem
*.p12
*.jks
*.key
settings.local.json
```

## Quick scan of a repo and its history

```bash
# Current tree
git grep -nIE '(api[_-]?key|secret|token|passwd|password|webhook)[^=:]{0,20}[=:]\s*["'"'"']?[A-Za-z0-9_\-]{16,}' -- ':!*.lock'
# Discord webhooks, private keys, AWS-style keys anywhere in history
git log -p --all | grep -nE 'discord(app)?\.com/api/webhooks/|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}' | head
```

For a thorough check use a dedicated scanner (gitleaks, trufflehog) and treat every hit in history as burned, even if it was later removed.
