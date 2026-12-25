# CI workflow: main builds beta, tags promote to stable

A GitHub Actions workflow you can adapt, saved as `.github/workflows/publish.yml`. Replace `app.jar`, the build command, the host and the paths. Secrets used: `DEPLOY_SSH_KEY` (a key whose server-side forced command confines it to the downloads folder), `DEPLOY_HOST`, `DEPLOY_HOST_KEY` (the server's public host key line, so the runner does not trust on first use), and optionally `CF_ZONE_ID` and `CF_PURGE_TOKEN`.

```yaml
name: Build & publish

on:
  push:
    branches: [main]
    tags: ['v*']
    paths-ignore: ['**.md', 'docs/**']   # ignored for tag pushes, which is what we want
  workflow_dispatch:

permissions:
  contents: read
  actions: read            # the promote job lists runs and downloads artifacts

jobs:
  build:
    if: ${{ !startsWith(github.ref, 'refs/tags/') }}
    runs-on: ubuntu-latest
    concurrency: { group: beta, cancel-in-progress: true }
    steps:
      - uses: actions/checkout@v4
      # ... toolchain setup ...
      - name: Build
        run: ./build.sh                       # produces out/app.jar
      - name: Stage
        run: |
          set -euo pipefail
          mkdir -p cdn
          cp out/app.jar cdn/app.jar
          sha1sum cdn/app.jar | tee cdn/app.jar.sha1
      - uses: actions/upload-artifact@v4
        with:
          name: app-build
          retention-days: 90
          path: |
            cdn/app.jar
            cdn/app.jar.sha1
          if-no-files-found: error
      - name: Publish to beta
        env:
          KEY: ${{ secrets.DEPLOY_SSH_KEY }}
          HOST: ${{ secrets.DEPLOY_HOST }}
          HOST_KEY: ${{ secrets.DEPLOY_HOST_KEY }}
        run: |
          set -euo pipefail
          mkdir -p ~/.ssh
          printf '%s\n' "$KEY" > ~/.ssh/k && chmod 600 ~/.ssh/k
          printf '%s\n' "$HOST_KEY" >> ~/.ssh/known_hosts
          scp -i ~/.ssh/k -o IdentitiesOnly=yes cdn/app.jar "deploy@${HOST}:app-beta.jar"

  promote:
    if: ${{ startsWith(github.ref, 'refs/tags/v') }}
    runs-on: ubuntu-latest
    concurrency: { group: stable, cancel-in-progress: false }
    steps:
      - name: Find the main build of this commit
        id: find
        env: { GH_TOKEN: '${{ github.token }}' }
        run: |
          set -euo pipefail
          run_id="$(gh run list -R "$GITHUB_REPOSITORY" --workflow publish.yml \
            --commit "$GITHUB_SHA" --status success --limit 20 --json databaseId,headBranch \
            -q '[.[] | select(.headBranch == "main")][0].databaseId')"
          if [[ -z "$run_id" || "$run_id" == null ]]; then
            echo "::error::No green main build for $GITHUB_SHA. Tag a commit on main whose build passed."
            exit 1
          fi
          echo "run_id=$run_id" >> "$GITHUB_OUTPUT"
      - name: Download and verify
        env: { GH_TOKEN: '${{ github.token }}' }
        run: |
          set -euo pipefail
          gh run download "${{ steps.find.outputs.run_id }}" -R "$GITHUB_REPOSITORY" -n app-build -D cdn
          expected="$(cut -d' ' -f1 cdn/app.jar.sha1)"     # compare hashes, not sha1sum -c (paths differ)
          actual="$(sha1sum cdn/app.jar | cut -d' ' -f1)"
          [[ -n "$expected" && "$expected" == "$actual" ]] || { echo "::error::hash mismatch"; exit 1; }
      - name: Publish to stable (scp overwrites in place, keeps inode and hardlinks)
        env:
          KEY: ${{ secrets.DEPLOY_SSH_KEY }}
          HOST: ${{ secrets.DEPLOY_HOST }}
          HOST_KEY: ${{ secrets.DEPLOY_HOST_KEY }}
        run: |
          set -euo pipefail
          mkdir -p ~/.ssh
          printf '%s\n' "$KEY" > ~/.ssh/k && chmod 600 ~/.ssh/k
          printf '%s\n' "$HOST_KEY" >> ~/.ssh/known_hosts
          scp -i ~/.ssh/k -o IdentitiesOnly=yes cdn/app.jar "deploy@${HOST}:app.jar"
      - name: Purge CDN for the stable URLs (never fatal)
        env:
          CF_ZONE_ID: ${{ secrets.CF_ZONE_ID }}
          CF_PURGE_TOKEN: ${{ secrets.CF_PURGE_TOKEN }}
        run: |
          [[ -z "$CF_ZONE_ID" || -z "$CF_PURGE_TOKEN" ]] && { echo "no purge config"; exit 0; }
          curl -s -X POST "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/purge_cache" \
            -H "Authorization: Bearer $CF_PURGE_TOKEN" -H "Content-Type: application/json" \
            --data '{"files":["https://example.com/downloads/app.jar"]}' | grep -q '"success":true' \
            && echo purged || echo "purge failed (non-fatal)"
```

## The server side

- Confine the CI key with a forced command in `authorized_keys` (for example an `rrsync` or a small script that only accepts writes into the downloads folder). A leaked CI key then cannot do anything else.
- The downloads folder and the files in it belong to a shared group with group-write, so in-place writes by the CI user work and the web process can still read.
- If the download API reports hashes, compute them from the file on disk, cached by mtime.

## Why tags do not rebuild

If the build is deterministic, rebuilding on tag would be harmless but slower. If it is not (obfuscation, signing with a timestamp, random layout), the rebuilt file is untested. Promoting the artifact is correct in both cases, so always do it.

## Rolling back

Re-run the promote job of the previous tag (its run still has the artifact for 90 days), or copy the kept previous build back in place with the manual script.
