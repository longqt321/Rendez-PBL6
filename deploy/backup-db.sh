#!/usr/bin/env bash









set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/rendez}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CONTAINER="${CONTAINER:-rendez-postgres}"
PG_USER="${POSTGRES_USER:-rendez}"
PG_DB="${POSTGRES_DB:-rendez}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/rendez-$STAMP.dump"


docker exec "$CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" -Fc > "$TARGET"


if [[ ! -s "$TARGET" ]]; then
  echo "Backup rỗng: $TARGET" >&2
  rm -f "$TARGET"
  exit 1
fi

echo "Đã backup: $TARGET ($(du -h "$TARGET" | cut -f1))"


find "$BACKUP_DIR" \( -name 'rendez-*.dump' -o -name 'rendez-*.sql.gz' \) -mtime "+$RETENTION_DAYS" -delete
