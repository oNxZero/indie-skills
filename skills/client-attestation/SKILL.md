---
name: client-attestation
description: Make a server tell genuine copies of your own client (game client, mod, launcher, desktop app) from modified, cracked or scripted ones, and trace leaked builds. Covers per-connection nonce plus HMAC attestation, an integrity-keyed key derived from the client's own jar or binary checksum, off/soft/hard rollout modes, dual-secret rotation, a legacy switch, per-download watermarks, and scoped obfuscation that does not cost frame rate. Use when building or hardening a client-server handshake, when forks or bots impersonate the official client, when rotating a baked-in secret, when adding obfuscation, or when a leaked build must be traced.
---

# Client attestation and anti-tamper

**Truth first:** any secret inside a client can be extracted. Attestation raises the cost of faking the client; it is not a wall. Anything that really matters (payments, ownership, permissions, anti-cheat decisions) must be decided on the server. Tell the owner this plainly.

What it does buy: lazy forks, casual edits and protocol-only bots stop working, and every release forces a cracker to start over.

## The design (layer by layer)

1. **Nonce per connection.** On connect the server sends a fresh random nonce (20+ bytes from a CSPRNG). Never reuse, never accept a client-chosen one. Bonus: if a third party needs a "server id" for an ownership proof (Minecraft `joinServer`), use the same nonce so one round trip proves both.
2. **v1 answer:** `HMAC_SHA256(secret, nonce)`, base64url. The secret is injected at CI build time from a CI secret, never in the repo, empty in dev builds.
3. **v2, integrity-keyed:** the client hashes its **own** jar or binary (stable canonical form, see reference), derives `key = HMAC(secret, DOMAIN + checksum)` and answers `HMAC(key, nonce)`. The server holds the checksums of the official builds (it hashes the files it serves). A modified jar answers wrong **even if the secret leaked**.
4. **Compare in constant time** (`MessageDigest.isEqual`, `crypto.timingSafeEqual`).
5. **Modes:** `off`, `soft` (verify and log only), `hard` (refuse). Ship the server in `soft` first, watch real logs (`genuine=true/false`), then flip to `hard`. Hard mode must only bite when a secret is configured, so a missing env never locks everyone out.
6. **Legacy switch:** keep accepting v1 while old clients update, then turn it `off` so only v2 passes.
7. **Dual-secret rotation:** accept `SECRET` and `SECRET_PREV` while rotating; remove `PREV` once clients are on the new build.
8. **Accept the previous build for a grace window** (for example 48 hours) after a release so players mid-update are not refused.

## Watermarked downloads

Give each signed-in user a stamped copy: an encrypted, authenticated marker (AES-256-GCM of the account id under a server key) in a place every loader ignores. A file format usually has several; use more than one, and **never write down in public which ones you use**. Exclude them from the integrity checksum so all stamped copies of one build share one checksum. Make stamping deterministic per (account, build) so the file is cacheable and has one stable hash. Without the watermark key, serve the unstamped file rather than failing. Disclose the watermark in the privacy policy. Phase it in so old launchers that do not send credentials still get a file.

## Obfuscation without losing FPS

- Obfuscate in the **release CI step only**; dev builds stay readable and fast.
- Scope string, flow and number obfuscation to **cold code** (network handshake, auth, commands, integrations). Leave per-frame and per-tick code (render, hooks, mixins, module loops) untouched.
- Add a build guard that fails if cold classes still hold plaintext strings, so a silently disabled obfuscator cannot ship.
- Renaming often breaks reflection, package scans and hardcoded class names. Test it on the real artifact before enabling; prefer leaving it off.

## Rollout checklist

- [ ] Secret generated on the server, set in CI secrets and server env, never printed (see `secrets-handling`).
- [ ] Server deployed in `soft`; logs show `genuine=true` from a real beta client.
- [ ] Old clients still connect in `soft`.
- [ ] Client release promoted to stable; grace window covers the previous build.
- [ ] Flip to `hard`, then `legacy=off` once logs show no v1 answers from real players.
- [ ] Rollback path written down (previous server jar kept, mode switch documented).

## Traps

- The checksum algorithm must match **byte for byte** on client and server. Put the spec in a comment on both sides, add a test with a fixture jar, and bump a versioned prefix in the hashed text when it changes.
- Exclude anything that legitimately differs per copy (watermark, signatures) from the checksum, and shaded libraries that the build tool may reorder.
- Hash the official files off the request thread at startup, or the first connection stalls.
- Never send the user's third-party access token to your server for an ownership check; use the provider's server-side "has joined" style check.
- The obfuscator may do nothing: a task not wired into the build, or exclusion rules scoped to a renamed package. Inspect the shipped artifact, not the config.

## Files

| File | Use |
| --- | --- |
| `references/protocol.md` | Message flow, canonical checksum spec, server verify code, env switches, watermark format |
