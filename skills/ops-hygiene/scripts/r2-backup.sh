#!/usr/bin/env bash
# Off-box backup of one folder to Cloudflare R2, built to stay inside R2's free tier.
#
#   * age-encrypted before upload: the bucket only holds ciphertext
#   * skip if unchanged (tree hash): only a few writes a month
#   * byte budget prune: total stays under R2_BUDGET_BYTES (R2 bills on peak storage)
#
# Env file (root, chmod 600), default /etc/backup/r2-backup.env:
#   R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=...   (token: Object R&W, one bucket)
#   R2_BUCKET=my-backups  R2_PREFIX=site  BACKUP_SRC=/var/lib/myapp
#   BACKUP_AGE_RECIPIENT=age1...        (public key; the private key is NOT on this server)
#   BACKUP_EXCLUDE="cache tmp"          (optional, space separated, relative to BACKUP_SRC)
#   NOTIFY=/usr/local/sbin/notify       (optional: called as NOTIFY "title" "body" on failure)
set -euo pipefail

ENV_FILE="${R2_ENV:-/etc/backup/r2-backup.env}"
# shellcheck disable=SC1090
[[ -f "$ENV_FILE" ]] && source "$ENV_FILE"

SRC="${BACKUP_SRC:?set BACKUP_SRC}"
BUCKET="${R2_BUCKET:?set R2_BUCKET}"
PREFIX="${R2_PREFIX:-backup}"
NAME="${BACKUP_NAME:-$PREFIX}"
BUDGET="${R2_BUDGET_BYTES:-7516192768}"     # 7 GiB, free tier is 10 GB
MAX_ARCHIVE="${R2_MAX_ARCHIVE_BYTES:-4294967296}"
KEEP_MAX="${R2_KEEP_MAX:-30}"
STATE="${BACKUP_STATE_DIR:-/var/lib/backup-state}"
STAMP="$STATE/${NAME}.at"; HASHF="$STATE/${NAME}.hash"

fail() { echo "ERROR: $1" >&2; [[ -n "${NOTIFY:-}" && -x "$NOTIFY" ]] && "$NOTIFY" "Backup $NAME failed" "$1" || true; exit 1; }

if [[ -z "${R2_ACCESS_KEY_ID:-}" || -z "${R2_SECRET_ACCESS_KEY:-}" || -z "${R2_ACCOUNT_ID:-}" ]]; then
  echo "R2 not configured yet; skipping (stamp not refreshed, so monitoring shows it pending)."; exit 0
fi
[[ -n "${BACKUP_AGE_RECIPIENT:-}" ]] || fail "BACKUP_AGE_RECIPIENT missing"
command -v age >/dev/null || fail "age not installed"
command -v rclone >/dev/null || fail "rclone not installed"
[[ -d "$SRC" ]] || fail "source missing: $SRC"

export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare RCLONE_CONFIG_R2_REGION=auto
export RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
export RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true RCLONE_CONFIG_R2_ACL=private
REMOTE="R2:${BUCKET}/${PREFIX}"

mkdir -p "$STATE"; chmod 700 "$STATE"
write_stamp() { date +%s > "$STAMP"; chmod 600 "$STAMP"; }

excl_find=(); excl_tar=()
for e in ${BACKUP_EXCLUDE:-}; do excl_find+=(-path "./$e" -prune -o); excl_tar+=(--exclude="./$e"); done
tree_hash() { (cd "$SRC" && find . "${excl_find[@]}" -type f -printf '%P %s %T@\n' | sort | sha256sum | cut -d' ' -f1); }

H="$(tree_hash)"
if [[ -f "$HASHF" && "$(cat "$HASHF")" == "$H" ]]; then write_stamp; echo "Unchanged; stamp refreshed."; exit 0; fi

W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
tar -C "$SRC" "${excl_tar[@]}" -czf "$W/data.tar.gz" .
age -r "$BACKUP_AGE_RECIPIENT" -o "$W/data.tar.gz.age" "$W/data.tar.gz"
BYTES="$(stat -c %s "$W/data.tar.gz.age")"
(( BYTES > 1000 )) || fail "archive only $BYTES bytes; source empty?"
(( BYTES <= MAX_ARCHIVE )) || fail "archive $BYTES bytes, over cap $MAX_ARCHIVE"

OBJ="${NAME}-$(date -u +%Y-%m-%dT%H%M%SZ).tar.gz.age"
rclone copyto "$W/data.tar.gz.age" "$REMOTE/$OBJ" 2>"$W/err" || fail "upload failed: $(tail -c 300 "$W/err")"

# Prune: names are UTC timestamps, so lexical order is chronological. Keep at least the newest.
mapfile -t rows < <(rclone lsf --format sp --separator '|' "$REMOTE" | grep -E "\|${NAME}-.*\.tar\.gz\.age$" | sort -t'|' -k2)
names=(); sizes=(); total=0
for r in "${rows[@]}"; do sizes+=("${r%%|*}"); names+=("${r#*|}"); total=$(( total + ${r%%|*} )); done
n=${#names[@]}; i=0
while (( total > BUDGET && n - i > 1 )); do rclone deletefile "$REMOTE/${names[$i]}" || true; total=$(( total - sizes[i] )); i=$(( i + 1 )); done
while (( n - i > KEEP_MAX )); do rclone deletefile "$REMOTE/${names[$i]}" || true; total=$(( total - sizes[i] )); i=$(( i + 1 )); done

echo "$H" > "$HASHF"; chmod 600 "$HASHF"
write_stamp
echo "Uploaded $OBJ ($BYTES bytes); $(( n - i )) snapshot(s), about $total bytes stored."
