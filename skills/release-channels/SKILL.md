---
name: release-channels
description: Set up or run a two-channel release pipeline where a merge to main builds once and publishes to beta, and a version tag promotes that exact tested build to stable without rebuilding. Covers CI layout, finding the right build artifact, hash checks, in-place copies that keep hardlinks and file modes, CDN purges and a manual fallback. Use when designing CI for a downloadable app, game client, launcher, mod or binary; when a build is non-deterministic (obfuscation, signing, timestamps); when someone wants to "tag a release", "promote beta", "put it on stable"; or when a stable download differs from what was tested.
---

# Release channels: beta builds, stable promotes

**Rule:** stable is never a fresh build. CI builds once on `main`, that file goes to beta, people test it, and a tag copies the same bytes to stable.

Why: many builds are not byte-for-byte reproducible (obfuscators, code signing, embedded timestamps, random seeds). A rebuild on tag produces a file nobody tested. Promoting the artifact keeps "what we tested" and "what we shipped" identical, provably, by hash.

Example: a desktop client is obfuscated and the output differs on every run. A push to `main` builds and publishes `app-beta.jar`. A `vX.Y` tag downloads that file from the commit's green `main` run and publishes it as `app.jar`.

## Checklist: setting it up

1. **Build job** runs on push to `main` only (skip tags). Path-ignore docs (`**.md`, `docs/**`) so a README edit does not replace beta. Path filters do not apply to tag pushes, which is fine.
2. Build, then stage the file under its public name and write its hash next to it (`sha1sum file | tee file.sha1`).
3. **Upload it as a CI artifact** with long retention (GitHub allows up to 90 days). This artifact is the only thing stable will ever receive.
4. Publish to the beta slot (for example `app-beta.jar`). Use `concurrency` with `cancel-in-progress: true` so the newest push wins.
5. **Promote job** runs on `v*` tags only, with `cancel-in-progress: false` (never abort a half-written stable).
6. Find the successful `main` run for the tagged commit (`gh run list --commit $SHA --status success`, filter `headBranch == main`). No green run: fail with a clear message ("tag a commit whose main build went green").
7. Download that run's artifact, recompute the hash and compare with the stored one. Mismatch: fail.
8. Publish to the stable slot **in place** (see traps), then purge the CDN for just those URLs.
9. Keep a **manual fallback script** on the server that copies beta to stable in place, verifies hashes and links, and purges. CI will be down some day.

## Checklist: each release

- [ ] The commit is on `main` and its build went green.
- [ ] The owner (or tester) ran the beta file for real, not just "CI passed".
- [ ] Version number bumped in every place it lives, and they agree.
- [ ] Tag `vX.Y` pushed; promote job green; stable hash equals beta hash.
- [ ] CDN purged for the stable URLs; a fresh download returns the new hash.
- [ ] Old builds pruned to the last two (see `ship-discipline`).

## Traps learned the hard way

- **`cp` or `install` over the stable file breaks hardlinks.** They create a new inode. If an old path is a hardlink to stable (old clients still fetch it), it silently keeps the old build. Rewrite in place instead: `cat beta > stable`, or SFTP/scp overwrite, which truncates the existing inode. Verify with `stat -c %h` and by hashing the link.
- **New files get the wrong mode or owner.** If a CI key writes through a shared group, a fresh `644` file makes the next publish fail. In-place rewrite keeps owner and mode. Document the required mode (for example `664 app:app`).
- **Leading dots in public filenames.** Some web servers (Next.js) refuse `/.name.jar`. Keep internal names if needed, but serve a plain name.
- **Tagging a commit that never built on main** (for example a branch commit) leaves the promote job with nothing to promote. That failure is correct; do not "fix" it by rebuilding.
- **Retention.** If the artifact expired (90 days), you cannot promote that commit. Rebuild on `main`, re-test on beta, then tag the new commit.
- **Short tag names already used** by old releases must not be moved. Pick a scheme that cannot collide (for example `vX.Y.0`).
- **Server-side hashes.** Have the download API hash files on disk (cached by mtime) instead of hardcoding hashes in code, so a promote needs no code change.

## Files

| File | Use |
| --- | --- |
| `references/ci-workflow.md` | A complete GitHub Actions workflow for build-to-beta and tag-to-stable |
| `scripts/promote-in-place.sh` | Manual fallback: copy beta to stable in place, verify hash, links and mode, purge the CDN |
