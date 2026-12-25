#!/usr/bin/env bash
# Promote the beta build to stable on the server, byte for byte, without a rebuild.
#
#   sudo BETA=/srv/site/downloads/app-beta.jar STABLE=/srv/site/downloads/app.jar \
#        LINKS="/srv/site/legacy/app.jar" OWNER=app bash promote-in-place.sh
#
# Optional: CF_ZONE_ID, CF_PURGE_TOKEN and PURGE_URLS (space separated) to purge the CDN.
#
# The copy rewrites the existing stable file in place (same inode), so hardlinks listed in
# LINKS stay in sync and owner and mode are kept. Never cp/mv/install a new file over stable.
set -euo pipefail

: "${BETA:?set BETA}"; : "${STABLE:?set STABLE}"
OWNER="${OWNER:-$(stat -c %U "$STABLE" 2>/dev/null || id -un)}"
LINKS="${LINKS:-}"

[[ -f "$BETA" ]] || { echo "No beta file at $BETA" >&2; exit 1; }
beta_sha="$(sha256sum "$BETA" | cut -d' ' -f1)"
old_sha="$(sha256sum "$STABLE" 2>/dev/null | cut -d' ' -f1 || echo none)"
echo "beta   $beta_sha"
echo "stable $old_sha (before)"

if [[ "$beta_sha" != "$old_sha" ]]; then
  if [[ -f "$STABLE" ]]; then
    sudo -u "$OWNER" bash -c "cat '$BETA' > '$STABLE'"
  else
    sudo -u "$OWNER" cp "$BETA" "$STABLE"
  fi
  echo "Promoted."
else
  echo "Stable already matches beta."
fi

new_sha="$(sha256sum "$STABLE" | cut -d' ' -f1)"
[[ "$new_sha" == "$beta_sha" ]] || { echo "ERROR: stable does not match beta" >&2; exit 1; }
echo "stable $new_sha ($(stat -c '%U:%G %a, links=%h' "$STABLE"))"
for l in $LINKS; do
  s="$(sha256sum "$l" 2>/dev/null | cut -d' ' -f1 || echo missing)"
  if [[ "$s" != "$new_sha" ]]; then
    echo "ERROR: $l is out of sync ($s). Re-link: sudo -u $OWNER ln -f '$STABLE' '$l'" >&2
    exit 1
  fi
done

if [[ -n "${CF_ZONE_ID:-}" && -n "${CF_PURGE_TOKEN:-}" && -n "${PURGE_URLS:-}" ]]; then
  files="$(printf '"%s",' $PURGE_URLS)"
  resp="$(curl -s --max-time 20 -X POST "https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/purge_cache" \
    -H "Authorization: Bearer ${CF_PURGE_TOKEN}" -H "Content-Type: application/json" \
    --data "{\"files\":[${files%,}]}")"
  echo "$resp" | grep -q '"success":true' && echo "CDN purged." || echo "CDN purge failed (non-fatal): $resp" >&2
fi
echo "Done. Stable is $new_sha."
