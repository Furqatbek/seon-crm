#!/usr/bin/env bash
# One backup: the whole database and the uploaded files, into /opt/seon/backups.
# Run every night by cron (set up by setup.sh); backups older than 14 days are
# removed. Copy them off the server regularly: a backup on the same disk does
# not survive the disk.
#
# To restore the database into an empty one:
#   gunzip -c db-<date>.sql.gz | docker exec -i supabase-db psql -U supabase_admin -d postgres
set -euo pipefail

ROOT="${SEON_ROOT:-/opt/seon}"
DIR="$ROOT/backups"
stamp="$(date +%Y%m%d-%H%M)"
mkdir -p "$DIR"
umask 077

docker exec supabase-db pg_dumpall -U supabase_admin --clean --if-exists | gzip > "$DIR/db-$stamp.sql.gz.part"
mv "$DIR/db-$stamp.sql.gz.part" "$DIR/db-$stamp.sql.gz"
if [ -d "$ROOT/supabase/volumes/storage" ]; then
  tar -C "$ROOT/supabase/volumes" -czf "$DIR/files-$stamp.tar.gz" storage
fi
find "$DIR" -name 'db-*.sql.gz' -mtime +14 -delete
find "$DIR" -name 'files-*.tar.gz' -mtime +14 -delete
echo "$(date -Is) backup $stamp done: $(du -sh "$DIR/db-$stamp.sql.gz" | cut -f1)"
