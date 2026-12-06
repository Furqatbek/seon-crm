#!/usr/bin/env bash
# Applies the migrations in supabase/migrations that this database has not
# had yet, in order, each in one transaction, and writes each down in
# supabase_migrations.schema_migrations (the table the Supabase CLI uses, so
# `supabase db push` and this script agree about what is applied).
#
#   deploy/vps/migrate.sh
#
# PSQL can name another way to reach the database (the tests use it).
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PSQL="${PSQL:-docker exec -i supabase-db psql -U postgres -d postgres}"
run() { $PSQL -v ON_ERROR_STOP=1 -X -q "$@"; }

run <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
SQL

applied=0
for file in "$REPO"/supabase/migrations/*.sql; do
  base="$(basename "$file" .sql)"
  version="${base%%_*}"
  name="${base#*_}"
  if [ "$(run -At -c "select 1 from supabase_migrations.schema_migrations where version = '$version'")" = "1" ]; then
    continue
  fi
  echo "applying $base"
  # The file and its record together: a migration that fails leaves nothing behind.
  {
    echo "begin;"
    cat "$file"
    echo
    echo "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name');"
    echo "commit;"
  } | run > /dev/null
  applied=$((applied + 1))
done
echo "migrations: $applied applied, database is up to date"
