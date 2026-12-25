#!/usr/bin/env bash
# Purge Cloudflare's edge cache after a deploy.
#
#   cloudflare-purge.sh                 purge everything (manual use, or the safe fallback)
#   cloudflare-purge.sh <url-list.txt>  purge only those URLs (one per line), 100 per call
#
# Env: CF_ZONE_ID, CF_PURGE_TOKEN (Zone > Cache Purge only, one zone), SITE (https://example.com).
# Or set ENV_FILE to a .env holding CF_ZONE_ID and CF_PURGE_TOKEN.
# Missing config is a clean no-op. Any failed batch falls back to purging everything.
# Always exits 0: a purge problem must never fail a deploy (the edge refreshes at TTL anyway).
set -euo pipefail

if [[ -n "${ENV_FILE:-}" ]]; then
  get() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
  CF_ZONE_ID="${CF_ZONE_ID:-$(get CF_ZONE_ID)}"
  CF_PURGE_TOKEN="${CF_PURGE_TOKEN:-$(get CF_PURGE_TOKEN)}"
fi
ZONE="${CF_ZONE_ID:-}"; TOKEN="${CF_PURGE_TOKEN:-}"; SITE="${SITE:-}"

if [[ -z "$ZONE" || -z "$TOKEN" ]]; then
  echo "Cloudflare purge not configured; skipping."; exit 0
fi
if [[ ! "$ZONE" =~ ^[0-9a-f]{32}$ ]]; then
  echo "CF_ZONE_ID does not look like a zone id; skipping." >&2; exit 0
fi

purge() {
  curl -s --max-time 20 -X POST "https://api.cloudflare.com/client/v4/zones/${ZONE}/purge_cache" \
    -H "Authorization: Bearer ${TOKEN}" -H "Content-Type: application/json" --data "$1"
}
purge_everything() {
  local r; r="$(purge '{"purge_everything":true}')"
  echo "$r" | grep -q '"success":true' && echo "Cloudflare: purged everything." \
    || echo "Cloudflare purge did not succeed: $r" >&2
}

LIST="${1:-}"
if [[ -z "$LIST" || ! -s "$LIST" ]]; then purge_everything; exit 0; fi

if [[ -n "$SITE" ]]; then
  mapfile -t URLS < <(grep -F "${SITE%/}/" "$LIST" | sort -u)
else
  mapfile -t URLS < <(grep -E '^https://' "$LIST" | sort -u)
fi
if [[ ${#URLS[@]} -eq 0 ]]; then
  echo "Purge list had no usable URLs; purging everything." >&2; purge_everything; exit 0
fi

batches=0
for ((i = 0; i < ${#URLS[@]}; i += 100)); do
  body="$(printf '%s\n' "${URLS[@]:i:100}" | python3 -c 'import json,sys; print(json.dumps({"files":[l.strip() for l in sys.stdin if l.strip()]}))')"
  r="$(purge "$body")"
  if ! echo "$r" | grep -q '"success":true'; then
    echo "A batch failed ($r); purging everything instead." >&2; purge_everything; exit 0
  fi
  batches=$((batches + 1))
done
echo "Cloudflare: purged ${#URLS[@]} URLs in ${batches} calls."
exit 0
