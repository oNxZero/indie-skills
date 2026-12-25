#!/usr/bin/env bash
# Change-only health alerts. Run from a systemd timer every few minutes.
# Posts "went down" / "came back" to a Discord webhook only when a check flips.
#
# Env file (root, chmod 600), default /etc/health-alert.env:
#   DISCORD_WEBHOOK_ALERTS=https://discord.com/api/webhooks/...
# Edit the CHECKS section for your stack.
set -euo pipefail
ENV_FILE="${HEALTH_ENV:-/etc/health-alert.env}"
# shellcheck disable=SC1090
[[ -f "$ENV_FILE" ]] && source "$ENV_FILE"
STATE_DIR=/var/lib/health-alert; STATE="$STATE_DIR/state"
mkdir -p "$STATE_DIR"; chmod 700 "$STATE_DIR"

unit_ok()   { systemctl is-active --quiet "$1"; }
docker_ok() { case "$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$1" 2>/dev/null)" in
                "running healthy"|"running none") return 0;; *) return 1;; esac; }
http_ok()   { curl -fsS -m 3 -o /dev/null "$1"; }
fresh()     { local f="$1" max="$2" at; [[ -f "$f" ]] || return 1; at="$(tr -cd 0-9 < "$f")"; [[ -n "$at" ]] && (( $(date +%s) - at < max )); }
check()     { local name="$1"; shift; if "$@" >/dev/null 2>&1; then echo "$name=1"; else echo "$name=0"; fi; }

# ---- CHECKS: one line each ----
NOW="$(
  check website     unit_ok my-website
  check api         unit_ok my-api
  check db          docker_ok my-db
  check site_http   http_ok http://127.0.0.1:3000/
  check api_http    http_ok http://127.0.0.1:8080/health
  check site_backup fresh /var/lib/backup-state/site.at 129600     # 36 hours
)"
NOW="$(sort <<<"$NOW")"

notify() {
  [[ -z "${DISCORD_WEBHOOK_ALERTS:-}" ]] && { echo "no webhook: $1 $2" >&2; return 0; }
  python3 - "$DISCORD_WEBHOOK_ALERTS" "$1" "$2" <<'PY'
import json, sys, urllib.request
hook, title, body = sys.argv[1:4]
data = json.dumps({"username": "Server Alerts", "embeds": [{"title": title[:256], "description": body[:4000] or "-"}]}).encode()
req = urllib.request.Request(hook, data=data, headers={"Content-Type": "application/json", "User-Agent": "health-alert"})
urllib.request.urlopen(req, timeout=8).read()
PY
}

if [[ ! -f "$STATE" ]]; then echo "$NOW" > "$STATE"; exit 0; fi
PREV="$(sort "$STATE")"
[[ "$NOW" == "$PREV" ]] && exit 0

down=""; up=""
while IFS='=' read -r k v; do
  [[ -n "$k" ]] || continue
  old="$(awk -F= -v k="$k" '$1==k{print $2; exit}' <<<"$PREV")"; old="${old:-1}"
  if [[ "$v" == 0 && "$old" != 0 ]]; then down+="- $k went down"$'\n'
  elif [[ "$v" == 1 && "$old" == 0 ]]; then up+="- $k came back"$'\n'; fi
done <<<"$NOW"
echo "$NOW" > "$STATE"
[[ -n "$down" ]] && notify "Service down" "$down" || true
[[ -n "$up" ]] && notify "Service recovered" "$up" || true
