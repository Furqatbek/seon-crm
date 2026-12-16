#!/usr/bin/env bash
# Loads demo data into the Supabase project, for testing the phone app
# without SMS:
#   - the course content: book 1A's topics, word lists and questions;
#   - a demo reward and a demo open lesson, when the centre has none yet;
#   - two accounts that sign in with a phone number and a password:
#       +998 90 000 01 01  a student in the group "Demo · TOPIK I"
#       +998 90 000 01 02  an App user with a voucher and a booked open lesson
#
#   sudo deploy/vps-lite/demo.sh
#
# It asks for the password the two accounts get. Safe to run again: nothing
# is added twice, the password is set again, the voucher and the booking are
# renewed. Everything it adds is named "Demo"; archive it in the CRM when you
# no longer need it. It adds no charges and no payments.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ROOT="${SEON_ROOT:-/opt/seon}"
APP="$ROOT/crm"
die() { echo "demo.sh: $*" >&2; exit 1; }
[ "$(id -u)" = "0" ] || die "run it with sudo"
[ -f "$APP/crm.env" ] && [ -x "$ROOT/psql.sh" ] || die "run deploy/vps-lite/setup.sh first"

read -r -s -p "Password for the two demo accounts (8 characters or more): " password; echo
[ "${#password}" -ge 8 ] || die "the password is too short"
case "$password" in *"'"*) die "choose a password without the ' character" ;; esac

echo "==> Course content: topics, words and questions"
# Run with the CRM's own image (it has Node and the libraries), with the
# repository's scripts and content mounted in.
(cd "$APP" && docker compose run --rm --no-deps -T \
  -v "$REPO/scripts:/app/scripts:ro" -v "$REPO/supabase:/app/supabase:ro" \
  -e SUPABASE_DB_URL="$(cat "$ROOT/db-url")" \
  crm node scripts/course-content.mjs)

echo "==> A reward and an open lesson, if there are none"
"$ROOT/psql.sh" -X -v ON_ERROR_STOP=1 -q <<'SQL'
insert into public.rewards (name, cost, stock)
select 'Demo notebook', 40, 20
where not exists (select 1 from public.rewards r where r.is_active and r.archived_at is null and r.cost <= 100);

insert into public.open_lesson_slots (title, korean_level, weekday, start_time, seats)
select 'Demo open lesson', null, 6, '11:00', 12
where not exists (select 1 from public.open_lesson_slots s where s.is_active and s.archived_at is null);

-- Coins are shown and earned only while the programme is on.
update public.points_settings set enabled = true where not enabled;
SQL

echo "==> The two accounts"
"$ROOT/psql.sh" -X -v ON_ERROR_STOP=1 -v password="$password" < "$REPO/supabase/demo/store_review.sql" 2>&1 | grep -iv 'set_config\|^-*$\|^(1 row)$\|^BEGIN$\|^COMMIT$\|^DO$' || true

echo
echo "Sign in to the app with phone and password (Log in on the first screen):"
echo "  Student:  +998 90 000 01 01"
echo "  App user: +998 90 000 01 02"
