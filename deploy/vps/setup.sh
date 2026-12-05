#!/usr/bin/env bash
# Puts the whole backend on one fresh Ubuntu server, in Docker:
#   - Supabase (database, sign-in, storage, realtime, Studio), from Supabase's
#     own self-hosting files, with secrets generated here;
#   - the CRM, built from this repository;
#   - Caddy in front of both, with https certificates for the two domains.
#
#   cp deploy/vps/config.example.env deploy/vps/config.env   # then fill it in
#   sudo deploy/vps/setup.sh
#
# Safe to run again: it keeps the secrets and the data, applies new
# migrations, rebuilds the CRM and restarts what changed. deploy/vps/update.sh
# is "git pull" and then this. Steps and troubleshooting: docs/VPS_DEPLOY.md.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ROOT="${SEON_ROOT:-/opt/seon}"
SUPA="$ROOT/supabase"
# Supabase's self-hosting files at a commit this script was written against.
SUPABASE_REF="${SUPABASE_REF:-9140cc71a49e5d90fd83ce740655bb5c661ec2ff}"

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die() { printf '\nsetup.sh: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = "0" ] || die "run it as root: sudo deploy/vps/setup.sh"
[ -f "$HERE/config.env" ] || die "copy deploy/vps/config.example.env to deploy/vps/config.env and fill it in"

# ── Settings ──
set -a
# shellcheck disable=SC1091
. "$HERE/config.env"
set +a
domain='^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
[[ "${CRM_DOMAIN:-}" =~ $domain ]] || die "CRM_DOMAIN in config.env is not a domain name: '${CRM_DOMAIN:-}'"
[[ "${API_DOMAIN:-}" =~ $domain ]] || die "API_DOMAIN in config.env is not a domain name: '${API_DOMAIN:-}'"
[ "$CRM_DOMAIN" != "$API_DOMAIN" ] || die "CRM_DOMAIN and API_DOMAIN must be two different names"
case "$CRM_DOMAIN$API_DOMAIN" in *example.uz*) die "config.env still has the example domains" ;; esac
if [ -n "${FORMS_HOST:-}" ]; then
  [[ "$FORMS_HOST" =~ $domain ]] || die "FORMS_HOST in config.env is not a domain name: '$FORMS_HOST'"
fi

# ── The server ──
say "Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl git openssl ufw python3 >/dev/null

# The names must already point here, or no certificate can be issued.
my_ip="$(curl -fsS -m 10 https://api.ipify.org || true)"
for name in "$CRM_DOMAIN" "$API_DOMAIN" ${FORMS_HOST:+"$FORMS_HOST"}; do
  resolved="$(getent ahostsv4 "$name" | awk 'NR==1 {print $1}' || true)"
  if [ -z "$resolved" ]; then
    die "$name does not resolve yet. Add a DNS A record for it pointing at ${my_ip:-this server} and run this again."
  fi
  if [ -n "$my_ip" ] && [ "$resolved" != "$my_ip" ] && [ "${SKIP_DNS_CHECK:-}" != "1" ]; then
    die "$name points at $resolved, but this server is $my_ip. Fix the DNS record (or run with SKIP_DNS_CHECK=1 if a proxy stands in front)."
  fi
done

# Building the CRM and running Supabase together want memory: add swap on a small server.
if [ "$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)" -lt 7500 ] && [ "$(swapon --noheadings | wc -l)" = "0" ]; then
  say "Swap (4 GB)"
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if ! command -v docker >/dev/null 2>&1; then
  say "Docker"
  curl -fsSL https://get.docker.com | sh >/dev/null
fi
docker compose version >/dev/null 2>&1 || die "docker compose is missing; install the Docker Compose plugin"
if [ ! -f /etc/docker/daemon.json ]; then
  # Container logs are kept small, so they never fill the disk.
  printf '{\n  "log-driver": "json-file",\n  "log-opts": { "max-size": "20m", "max-file": "3" }\n}\n' > /etc/docker/daemon.json
  systemctl restart docker
fi

say "Firewall: SSH, 80 and 443 only"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw allow 443/udp >/dev/null
ufw --force enable >/dev/null

# ── Supabase's files and secrets, once ──
mkdir -p "$ROOT" "$ROOT/backups"
chmod 700 "$ROOT"
if [ ! -f "$SUPA/.env" ]; then
  say "Supabase files"
  tmp="$(mktemp -d)"
  git -C "$tmp" init -q
  git -C "$tmp" remote add origin https://github.com/supabase/supabase.git
  git -C "$tmp" config core.sparseCheckout true
  echo "docker/" > "$tmp/.git/info/sparse-checkout"
  git -C "$tmp" fetch -q --depth 1 --filter=blob:none origin "$SUPABASE_REF"
  git -C "$tmp" checkout -q FETCH_HEAD
  rm -rf "$SUPA"
  cp -a "$tmp/docker" "$SUPA"
  rm -rf "$tmp"
  cp "$SUPA/.env.example" "$SUPA/.env"
  say "Secrets"
  (cd "$SUPA" && sh utils/generate-keys.sh --update-env >/dev/null)
  rm -f "$SUPA/.env.old"
  chmod 600 "$SUPA/.env"
fi

# The CRM's own secrets, made once and kept.
if [ ! -f "$ROOT/seon.env" ]; then
  {
    echo "CRON_SECRET=$(openssl rand -hex 32)"
    echo "FORM_SIGNING_SECRET=$(openssl rand -hex 32)"
    echo "SEND_SMS_HOOK_SECRET=v1,whsec_$(openssl rand -base64 32)"
    echo "POOLER_TENANT_ID=seon$(openssl rand -hex 4)"
  } > "$ROOT/seon.env"
  chmod 600 "$ROOT/seon.env"
fi
# shellcheck disable=SC1091
. "$ROOT/seon.env"

# One line of Supabase's .env: replaced when it is there, added when it is not.
set_env() {
  local key="$1" value="$2" file="$SUPA/.env"
  grep -v "^${key}=" "$file" > "$file.tmp" || true
  printf '%s=%s\n' "$key" "$value" >> "$file.tmp"
  mv "$file.tmp" "$file"
  chmod 600 "$file"
}
get_env() { grep "^$1=" "$SUPA/.env" | tail -1 | cut -d= -f2-; }

say "Settings"
set_env COMPOSE_FILE "docker-compose.yml:docker-compose.caddy.yml:docker-compose.seon.yml"
set_env PROXY_DOMAIN "$API_DOMAIN"
set_env SUPABASE_PUBLIC_URL "https://$API_DOMAIN"
set_env API_EXTERNAL_URL "https://$API_DOMAIN/auth/v1"
set_env SITE_URL "https://$CRM_DOMAIN"
set_env ADDITIONAL_REDIRECT_URLS "https://$CRM_DOMAIN/**"
set_env POOLER_TENANT_ID "$POOLER_TENANT_ID"
set_env STUDIO_DEFAULT_ORGANIZATION "Seon"
set_env STUDIO_DEFAULT_PROJECT "CRM"
# The phone app signs up by phone, with a code sent by the CRM (the Send SMS hook below).
set_env ENABLE_PHONE_SIGNUP "true"
set_env ENABLE_PHONE_AUTOCONFIRM "false"
# Read by docker-compose.seon.yml.
set_env CRM_DOMAIN "$CRM_DOMAIN"
set_env SEON_REPO "$REPO"
set_env SEON_ROOT "$ROOT"
set_env SEND_SMS_HOOK_SECRET "$SEND_SMS_HOOK_SECRET"
if [ -n "${SMTP_HOST:-}" ]; then
  set_env SMTP_HOST "$SMTP_HOST"
  set_env SMTP_PORT "${SMTP_PORT:-587}"
  set_env SMTP_USER "${SMTP_USER:-}"
  set_env SMTP_PASS "${SMTP_PASS:-}"
  set_env SMTP_ADMIN_EMAIL "${SMTP_ADMIN_EMAIL:-$SMTP_USER}"
  set_env SMTP_SENDER_NAME "${SMTP_SENDER_NAME:-Seon}"
  set_env ENABLE_EMAIL_AUTOCONFIRM "false"
else
  # No mail server: an address cannot be confirmed by email, so a login made
  # with create-user.sh is confirmed as it is made.
  set_env ENABLE_EMAIL_AUTOCONFIRM "true"
fi

cp "$HERE/docker-compose.seon.yml" "$SUPA/docker-compose.seon.yml"

# Caddy: Supabase's own block serves API_DOMAIN; this adds the CRM's.
caddyfile="$SUPA/volumes/proxy/caddy/Caddyfile"
[ -f "$caddyfile" ] || die "Supabase's Caddyfile is not where this script expects it: $caddyfile"
sed -i '/^# seon-crm begin$/,/^# seon-crm end$/d' "$caddyfile"
{
  echo "# seon-crm begin"
  echo "$CRM_DOMAIN${FORMS_HOST:+, $FORMS_HOST} {"
  echo "    encode zstd gzip"
  echo "    reverse_proxy crm:3000"
  echo "    header -server"
  echo "}"
  echo "# seon-crm end"
} >> "$caddyfile"

# What the CRM container is given. Values are written as they are; nothing
# from here is ever printed.
anon_key="$(get_env ANON_KEY)"
service_key="$(get_env SERVICE_ROLE_KEY)"
[ -n "$anon_key" ] && [ -n "$service_key" ] || die "Supabase's keys are missing from $SUPA/.env"
{
  echo "NEXT_PUBLIC_SUPABASE_URL=https://$API_DOMAIN"
  echo "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$anon_key"
  echo "SUPABASE_SECRET_KEY=$service_key"
  echo "APP_URL=https://$CRM_DOMAIN"
  echo "CRON_SECRET=$CRON_SECRET"
  echo "FORM_SIGNING_SECRET=$FORM_SIGNING_SECRET"
  echo "SEND_SMS_HOOK_SECRET=$SEND_SMS_HOOK_SECRET"
  for key in ESKIZ_EMAIL ESKIZ_PASSWORD ESKIZ_SENDER TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET FIREBASE_SERVICE_ACCOUNT \
    APP_STORE_URL GOOGLE_PLAY_URL FORMS_HOST META_APP_ID META_APP_SECRET META_VERIFY_TOKEN; do
    value="${!key:-}"
    [ -z "$value" ] || printf '%s=%s\n' "$key" "$value"
  done
} > "$ROOT/crm.env"
chmod 600 "$ROOT/crm.env"

cd "$SUPA"
compose() { docker compose "$@"; }

say "Building the CRM (several minutes the first time)"
compose build crm

say "Starting the database, sign-in and storage"
compose up -d --wait db auth storage rest

say "Migrations"
"$HERE/migrate.sh"

# The scheduled reminders job calls the CRM at this address with this secret.
docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q \
  -v app_url="https://$CRM_DOMAIN" -v cron_secret="$CRON_SECRET" <<'SQL'
select set_config('seon.app_url', :'app_url', false), set_config('seon.cron_secret', :'cron_secret', false) \gset
do $$
declare
  item record;
  found uuid;
begin
  for item in select * from (values ('app_url', current_setting('seon.app_url')), ('cron_secret', current_setting('seon.cron_secret'))) as v (name, value) loop
    select s.id into found from vault.secrets s where s.name = item.name;
    if found is null then
      perform vault.create_secret(item.value, item.name);
    else
      perform vault.update_secret(found, item.value);
    end if;
  end loop;
end;
$$;
notify pgrst, 'reload schema';
SQL

say "Starting everything"
compose up -d --remove-orphans

# A daily backup of the database and the uploaded files, kept for two weeks.
cat > /etc/cron.d/seon-backup <<CRON
30 22 * * * root $HERE/backup.sh >> $ROOT/backups/backup.log 2>&1
CRON

{
  echo "CRM:                 https://$CRM_DOMAIN"
  echo "Supabase API:        https://$API_DOMAIN"
  echo "Supabase Studio:     https://$API_DOMAIN   (user: $(get_env DASHBOARD_USERNAME), password: $(get_env DASHBOARD_PASSWORD))"
  echo
  echo "For the phone app (both are public values):"
  echo "  SUPABASE_URL=https://$API_DOMAIN"
  echo "  SUPABASE_PUBLISHABLE_KEY=$anon_key"
  echo
  echo "Secrets are in $SUPA/.env, $ROOT/seon.env and $ROOT/crm.env. Keep a copy somewhere safe:"
  echo "with the database backups in $ROOT/backups they are everything needed to rebuild this server."
} > "$ROOT/SUMMARY.txt"
chmod 600 "$ROOT/SUMMARY.txt"

say "Done"
cat "$ROOT/SUMMARY.txt"
echo
echo "Next: create the owner's login:"
echo "  sudo $HERE/create-user.sh owner \"Full Name\" you@example.com"
echo "The first https request to each address takes a few seconds while its certificate is issued."
