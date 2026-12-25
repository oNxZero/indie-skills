# Attestation protocol reference

## Message flow

```
client                                   server
  | ---- connect ----------------------->  |
  | <--- hello { nonce } ----------------  |   nonce = 20 random bytes, hex
  |  (optional) third-party ownership      |
  |  proof using nonce as the server id    |
  | ---- bind { token, attest, v } ----->  |   v = 1 or 2
  |                                        |   verify attest, ownership, token
  | <--- ok / refused -------------------  |
```

Old clients that ignore `nonce` should still bind in `soft` mode, so the rollout breaks nobody. Give the client a short fallback (for example 3 seconds) if the nonce never arrives.

## Canonical checksum (v2)

The checksum must be identical whether computed by the client on its own file or by the server on the file it serves. ZIP files are not canonical (entry order, timestamps, compression, comments), so hash the **content**, not the file:

1. Covered entries: every `.class` plus the config files that change behavior (for example `mixins.*.json`). Skip directories, shaded third-party packages, signatures and anything stamped per download.
2. Sort entries by name.
3. For each: int32 big-endian name length, UTF-8 name, int64 big-endian data length, data.
4. SHA-256 over the whole stream, lowercase hex.

For a native binary, hash the file minus the regions you stamp, or sign a manifest.

## Keys and answer

```
key    = HMAC_SHA256(secret, "<your prefix and version>:" + checksum)
attest = base64url_nopad(HMAC_SHA256(key, nonce))      # v2
attest = base64url_nopad(HMAC_SHA256(secret, nonce))   # v1 (legacy)
```

## Server verify (Java sketch)

```java
static boolean verifyV2(String nonce, String attest, List<String> secrets, Collection<String> checksums) {
    if (nonce == null || attest == null) return false;
    byte[] got = attest.getBytes(UTF_8);
    boolean ok = false;
    for (String s : secrets) {                // current and previous secret
        if (s == null || s.isEmpty()) continue;
        for (String sum : checksums) {        // stable, beta, previous build in grace window
            ok |= MessageDigest.isEqual(got, attest(s, sum, nonce).getBytes(UTF_8));
        }
    }
    return ok;                                 // loop over all, no early exit
}
```

The server learns the official checksums by hashing the files it serves (stable and beta paths), cached by file mtime, so a release needs no config change.

## Environment switches

| Variable | Values | Meaning |
| --- | --- | --- |
| `ATTEST_MODE` | `off` / `soft` / `hard` | hard refuses non-genuine clients; soft only logs |
| `ATTEST_SECRET` | random, 32+ bytes | must equal the CI secret baked into the release build |
| `ATTEST_SECRET_PREV` | optional | accepted only during rotation |
| `ATTEST_LEGACY` | `on` / `off` | `off` accepts only v2 |
| `CLIENT_FILES` | list of paths | official builds whose checksums v2 accepts |

Log one line per bind: `[attest=soft genuine=true ownership=premium v=2]`. No secrets, no raw tokens.

## Rotation

1. Generate the new secret on the server; set it as `ATTEST_SECRET`, move the old one to `ATTEST_SECRET_PREV`; restart.
2. Set the same new value as the CI secret; build; test on beta; promote.
3. After clients have auto-updated (watch logs), remove `ATTEST_SECRET_PREV`.

## Watermark format

- The marker is `iv || ciphertext || tag`, AES-256-GCM over the account id, encoded for the place it goes to. Choose the places yourself and keep them private.
- One subkey per purpose, derived from one secret with an HMAC or HKDF: encryption, IV, log id.
- A deterministic IV (an HMAC of account id and build hash, cut to 12 bytes) makes the stamp repeatable. It is safe only because each (key, IV) pair then ever encrypts that one plaintext; don't reuse the subkey for anything else.
- A short HMAC of the account id gives a cache filename and log id that can't be reversed.
- Keep a `trace` script that reads the marker from a leaked file and decrypts it.
- If the secret is missing or shorter than 32 characters, refuse to stamp and serve the plain build.
