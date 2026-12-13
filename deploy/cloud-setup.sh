#!/usr/bin/env bash
# Sets up a Supabase Cloud project from any Linux machine that has Docker
# (nothing else is needed: no Node, no psql, no Supabase CLI):
#   1. applies every migration;
#   2. loads the course content (the books' topics, words and questions) and,
#      optionally, the demo data: a demo reward and open lesson, and the two
#      demo accounts for the app.
#
#   sudo deploy/cloud-setup.sh
#
# It asks for the project's values and stores none of them. Safe to run
# again: migrations already applied are skipped and nothing is added twice.
# The CRM itself is deployed separately (Vercel: docs/DEPLOY.md).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
die() { echo "cloud-setup.sh: $*" >&2; exit 1; }
command -v docker >/dev/null 2>&1 || die "Docker is needed. Install it with: curl -fsSL https://get.docker.com | sh"

echo "Values from the Supabase project (nothing typed here is saved):"
read -r -p "Project URL (https://xxxx.supabase.co): " api
[[ "$api" =~ ^https://[a-z0-9.-]+$ ]] || die "the Project URL should look like https://xxxx.supabase.co, with no slash at the end"
read -r -s -p "Session pooler connection string, with the database password in it: " db_url; echo
[[ "$db_url" =~ ^postgres(ql)?:// ]] || die "the connection string starts with postgresql://"
case "$db_url" in *"YOUR-PASSWORD"*) die "put the database password in place of [YOUR-PASSWORD]" ;; esac

# psql from a small container. The address goes in through the environment,
# so it is not shown in the process list.
psql_db() { docker run --rm -i -e PGCONNECT_TIMEOUT=20 -e DB_URL="$db_url" postgres:17-alpine sh -c 'exec psql "$DB_URL" "$@"' psql "$@"; }

echo "==> Checking the connection"
psql_db -X -At -c "select 'connected as ' || current_user" || die "the database did not answer. Use the Session pooler string (not Direct connection) and check the password."

echo "==> Migrations (a few minutes the first time)"
wrapper="$(mktemp)"
trap 'rm -f "$wrapper"' EXIT
cat > "$wrapper" <<'WRAP'
#!/bin/sh
exec docker run --rm -i -e PGCONNECT_TIMEOUT=20 -e DB_URL="$CLOUD_DB_URL" postgres:17-alpine sh -c 'exec psql "$DB_URL" "$@"' psql "$@"
WRAP
chmod 700 "$wrapper"
CLOUD_DB_URL="$db_url" PSQL="$wrapper" "$REPO/deploy/vps/migrate.sh"

read -r -p "Load the demo data and the two demo accounts for the phone app? [y/N] " answer
case "$answer" in [Yy]*) ;; *) echo "Done. No demo data loaded."; exit 0 ;; esac

read -r -s -p "Secret key (sb_secret_...), to store the exams' audio: " secret_key; echo
[ -n "$secret_key" ] || die "the secret key is empty"
read -r -s -p "Password for the two demo accounts (8 characters or more): " password; echo
[ "${#password}" -ge 8 ] || die "the password is too short"
case "$password" in *"'"*) die "choose a password without the ' character" ;; esac

echo "==> Course content: topics, words and questions"
# Node in a container, with only the library the loader needs.
docker run --rm -e SUPABASE_DB_URL="$db_url" -e NEXT_PUBLIC_SUPABASE_URL="$api" -e SUPABASE_SECRET_KEY="$secret_key" \
  -v "$REPO:/src:ro" node:22-slim sh -c '
    set -e
    mkdir /work && cd /work
    cp -r /src/scripts scripts && mkdir supabase && cp -r /src/supabase/content supabase/content
    npm init -y >/dev/null 2>&1
    npm install --no-audit --no-fund pg >/dev/null 2>&1
    node scripts/course-content.mjs'

echo "==> A reward and an open lesson, if there are none"
psql_db -X -v ON_ERROR_STOP=1 -q < "$REPO/supabase/demo/demo_extras.sql"

echo "==> The two accounts"
psql_db -X -v ON_ERROR_STOP=1 -v password="$password" < "$REPO/supabase/demo/store_review.sql" 2>&1 | grep -iv 'set_config\|^-*$\|^(1 row)$\|^BEGIN$\|^COMMIT$\|^DO$' || true

echo
echo "Done. In Supabase, enable Authentication → Sign In / Providers → Phone, then sign in to the app"
echo "with phone and password (Log in on the first screen):"
echo "  Student:  +998 90 000 01 01"
echo "  App user: +998 90 000 01 02"
