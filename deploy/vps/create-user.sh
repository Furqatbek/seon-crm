#!/usr/bin/env bash
# Creates a staff login by hand: the first owner, and anyone else while there
# is no mail server for invitations.
#
#   sudo deploy/vps/create-user.sh owner   "Full Name" you@example.com
#   sudo deploy/vps/create-user.sh manager "Full Name" manager@example.com
#   sudo deploy/vps/create-user.sh teacher "Full Name" teacher@example.com <teacher id>
#
# The teacher id is the last part of the teacher's page address in the CRM.
# The password is asked for and never shown or stored here.
set -euo pipefail

ROOT="${SEON_ROOT:-/opt/seon}"
ENV="$ROOT/supabase/.env"
die() { echo "create-user.sh: $*" >&2; exit 1; }
[ "$(id -u)" = "0" ] || die "run it with sudo"
[ -f "$ENV" ] || die "run deploy/vps/setup.sh first"

role="${1:-}"; name="${2:-}"; email="${3:-}"; teacher="${4:-}"
case "$role" in owner | manager) ;; teacher) [[ "$teacher" =~ ^[0-9a-f-]{36}$ ]] || die "a teacher login needs the teacher's id as the fourth argument" ;; *) die "the role is owner, manager or teacher" ;; esac
[ -n "$name" ] && [[ "$email" == *@*.* ]] || die "usage: create-user.sh <owner|manager|teacher> \"Full Name\" email [teacher id]"

read -r -s -p "Password for $email (8 characters or more): " password; echo
read -r -s -p "Again: " again; echo
[ "$password" = "$again" ] || die "the two passwords differ"
[ "${#password}" -ge 8 ] || die "the password is too short"

get() { grep "^$1=" "$ENV" | tail -1 | cut -d= -f2-; }
api="$(get SUPABASE_PUBLIC_URL)"
key="$(get SERVICE_ROLE_KEY)"

body="$(EMAIL="$email" PASSWORD="$password" NAME="$name" python3 -c '
import json, os
print(json.dumps({"email": os.environ["EMAIL"], "password": os.environ["PASSWORD"], "email_confirm": True,
                  "user_metadata": {"full_name": os.environ["NAME"]}}))')"
answer="$(curl -sS -m 30 -X POST "$api/auth/v1/admin/users" \
  -H "apikey: $key" -H "Authorization: Bearer $key" -H "Content-Type: application/json" --data "$body")"
id="$(printf '%s' "$answer" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("id") or "")' 2>/dev/null || true)"
[[ "$id" =~ ^[0-9a-f-]{36}$ ]] || die "the login was not created: $answer"

# A login made this way starts as an inactive manager; the role is set here.
docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q \
  -v id="$id" -v role="$role" -v name="$name" -v teacher="$teacher" <<'SQL'
update public.profiles
set role = :'role'::public.user_role, is_active = true, full_name = :'name',
    teacher_id = nullif(:'teacher', '')::uuid
where id = :'id'::uuid;
SQL
echo "Created: $email ($role). Sign in at $(get SITE_URL)"
