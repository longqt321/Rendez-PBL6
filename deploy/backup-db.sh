#!/usr/bin/env bash

set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-/var/backups/rendez}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CONTAINER="${CONTAINER:-rendez-postgres}"
PG_USER="${POSTGRES_USER:-rendez}"
PG_DB="${POSTGRES_DB:-rendez}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/rendez-$STAMP.dump"
TMP="$(mktemp "$BACKUP_DIR/.rendez-$STAMP-XXXXXX.dump")"

cleanup() {
  rm -f "$TMP"
}
trap cleanup EXIT

docker exec "$CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" -Fc > "$TMP"

if [[ ! -s "$TMP" ]]; then
  echo "Backup rỗng: $TARGET" >&2
  exit 1
fi

if ! docker exec -i "$CONTAINER" pg_restore --list < "$TMP" > /dev/null; then
  echo "Backup hỏng (không đọc được archive): $TARGET" >&2
  exit 1
fi

mv "$TMP" "$TARGET"
trap - EXIT

echo "Đã backup: $TARGET ($(du -h "$TARGET" | cut -f1))"

find "$BACKUP_DIR" \( -name 'rendez-*.dump' -o -name 'rendez-*.sql.gz' \) -mtime "+$RETENTION_DAYS" -delete
