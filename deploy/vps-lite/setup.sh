#!/usr/bin/env bash
# The CRM on a small server (1 GB is enough), with Supabase in Supabase Cloud:
#   - downloads the CRM's image that GitHub built (the server builds nothing);
#   - applies the migrations to the Supabase project;
#   - stores the address and secret the scheduled jobs need;
#   - runs the CRM behind Caddy with an https certificate.
#
#   cp deploy/vps-lite/config.example.env deploy/vps-lite/config.env   # then fill it in
#   sudo deploy/vps-lite/setup.sh
#
# Safe to run again: it keeps the secrets, applies new migrations, downloads
# the newest image and restarts the CRM. Steps: docs/VPS_LITE_DEPLOY.md.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ROOT="${SEON_ROOT:-/opt/seon}"
APP="$ROOT/crm"

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die() { printf '\nsetup.sh: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = "0" ] || die "run it as root: sudo deploy/vps-lite/setup.sh"
[ -f "$HERE/config.env" ] || die "copy deploy/vps-lite/config.example.env to deploy/vps-lite/config.env and fill it in"

# ── Settings ──
set -a
# shellcheck disable=SC1091
. "$HERE/config.env"
set +a
domain='^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
[[ "${CRM_DOMAIN:-}" =~ $domain ]] || die "CRM_DOMAIN in config.env is not a domain name: '${CRM_DOMAIN:-}'"
case "$CRM_DOMAIN" in *example.uz*) die "config.env still has the example domain" ;; esac
if [ -n "${FORMS_HOST:-}" ]; then
  [[ "$FORMS_HOST" =~ $domain ]] || die "FORMS_HOST in config.env is not a domain name: '$FORMS_HOST'"
fi
[[ "${SUPABASE_URL:-}" =~ ^https://[a-z0-9.-]+$ ]] || die "SUPABASE_URL should look like https://<project>.supabase.co (no slash at the end)"
case "$SUPABASE_URL" in *your-project*) die "config.env still has the example SUPABASE_URL" ;; esac
[ -n "${SUPABASE_PUBLISHABLE_KEY:-}" ] || die "SUPABASE_PUBLISHABLE_KEY is empty in config.env"
[ -n "${SUPABASE_SECRET_KEY:-}" ] || die "SUPABASE_SECRET_KEY is empty in config.env"
[[ "${SUPABASE_DB_URL:-}" =~ ^postgres(ql)?:// ]] || die "SUPABASE_DB_URL should be the Session pooler connection string, starting with postgresql://"
case "$SUPABASE_DB_URL" in *"[YOUR-PASSWORD]"* | *"YOUR-PASSWORD"*) die "put the database password into SUPABASE_DB_URL in place of [YOUR-PASSWORD]" ;; esac
[ -n "${CRM_IMAGE:-}" ] || die "CRM_IMAGE is empty in config.env"

# ── The server ──
say "Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl git openssl ufw python3 >/dev/null

# The name must already point here, or no certificate can be issued.
my_ip="$(curl -fsS -m 10 https://api.ipify.org || true)"
for name in "$CRM_DOMAIN" ${FORMS_HOST:+"$FORMS_HOST"}; do
  resolved="$(getent ahostsv4 "$name" | awk 'NR==1 {print $1}' || true)"
  [ -n "$resolved" ] || die "$name does not resolve yet. Add a DNS A record for it pointing at ${my_ip:-this server} and run this again."
  if [ -n "$my_ip" ] && [ "$resolved" != "$my_ip" ] && [ "${SKIP_DNS_CHECK:-}" != "1" ]; then
    die "$name points at $resolved, but this server is $my_ip. Fix the DNS record (or run with SKIP_DNS_CHECK=1 if a proxy stands in front)."
  fi
done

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

# What an earlier try at running everything on this server left behind.
if [ -f "$ROOT/supabase/docker-compose.yml" ]; then
  say "Removing the unfinished full installation"
  (cd "$ROOT/supabase" && docker compose down --remove-orphans >/dev/null 2>&1) || true
  docker builder prune -af >/dev/null 2>&1 || true
  docker image prune -af >/dev/null 2>&1 || true
  mv "$ROOT/supabase" "$ROOT/supabase.unused.$(date +%s)"
fi

# A little more swap, so a busy moment does not kill the CRM on a 1 GB server.
swap_mb="$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)"
if [ "$swap_mb" -lt 1500 ] && [ ! -f /swapfile-seon ]; then
  say "Swap (+1.5 GB)"
  if fallocate -l 1536M /swapfile-seon && chmod 600 /swapfile-seon && mkswap /swapfile-seon >/dev/null && swapon /swapfile-seon; then
    grep -q '^/swapfile-seon ' /etc/fstab || echo '/swapfile-seon none swap sw 0 0' >> /etc/fstab
  else
    echo "swap could not be added; continuing without it"
    rm -f /swapfile-seon
  fi
fi

say "Firewall: SSH, 80 and 443 only"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw allow 443/udp >/dev/null
ufw --force enable >/dev/null

# ── The CRM's own secrets, made once and kept ──
mkdir -p "$ROOT" "$APP"
chmod 700 "$ROOT"
touch "$ROOT/seon.env"
chmod 600 "$ROOT/seon.env"
grep -q '^CRON_SECRET=' "$ROOT/seon.env" || echo "CRON_SECRET=$(openssl rand -hex 32)" >> "$ROOT/seon.env"
grep -q '^FORM_SIGNING_SECRET=' "$ROOT/seon.env" || echo "FORM_SIGNING_SECRET=$(openssl rand -hex 32)" >> "$ROOT/seon.env"
CRON_SECRET="$(grep '^CRON_SECRET=' "$ROOT/seon.env" | tail -1 | cut -d= -f2-)"
FORM_SIGNING_SECRET="$(grep '^FORM_SIGNING_SECRET=' "$ROOT/seon.env" | tail -1 | cut -d= -f2-)"

say "Settings"
# The database's address, with its password, read by psql.sh and nothing else.
printf '%s' "$SUPABASE_DB_URL" > "$ROOT/db-url"
chmod 600 "$ROOT/db-url"
cat > "$ROOT/psql.sh" <<PSQL
#!/bin/sh
# psql against the Supabase project, from a small container (the server has
# no psql of its own). Used by the setup, migrate.sh, create-user.sh and demo.sh.
exec docker run --rm -i -e PGCONNECT_TIMEOUT=20 postgres:17-alpine psql "\$(cat "$ROOT/db-url")" "\$@"
PSQL
chmod 700 "$ROOT/psql.sh"

cp "$HERE/docker-compose.yml" "$APP/docker-compose.yml"
printf 'CRM_IMAGE=%s\n' "$CRM_IMAGE" > "$APP/.env"
{
  echo "$CRM_DOMAIN${FORMS_HOST:+, $FORMS_HOST} {"
  echo "    encode zstd gzip"
  echo "    reverse_proxy crm:3000"
  echo "    header -server"
  echo "}"
} > "$APP/Caddyfile"

# What the CRM container is given. Values are written as they are; nothing
# from here is ever printed.
{
  echo "NEXT_PUBLIC_SUPABASE_URL=$SUPABASE_URL"
  echo "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$SUPABASE_PUBLISHABLE_KEY"
  echo "SUPABASE_SECRET_KEY=$SUPABASE_SECRET_KEY"
  echo "APP_URL=https://$CRM_DOMAIN"
  echo "CRON_SECRET=$CRON_SECRET"
  echo "FORM_SIGNING_SECRET=$FORM_SIGNING_SECRET"
  for key in SEND_SMS_HOOK_SECRET ESKIZ_EMAIL ESKIZ_PASSWORD ESKIZ_SENDER TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET \
    FIREBASE_SERVICE_ACCOUNT APP_STORE_URL GOOGLE_PLAY_URL FORMS_HOST META_APP_ID META_APP_SECRET META_VERIFY_TOKEN; do
    value="${!key:-}"
    [ -z "$value" ] || printf '%s=%s\n' "$key" "$value"
  done
} > "$APP/crm.env"
chmod 600 "$APP/crm.env"

# ── The database ──
say "Checking the database connection"
"$ROOT/psql.sh" -X -At -c "select 'connected as ' || current_user" || die "the database did not answer. Check SUPABASE_DB_URL: it must be the Session pooler string, with the right password."

say "Migrations"
PSQL="$ROOT/psql.sh" "$REPO/deploy/vps/migrate.sh"

# The scheduled reminders job calls the CRM at this address with this secret.
"$ROOT/psql.sh" -X -v ON_ERROR_STOP=1 -q -v app_url="https://$CRM_DOMAIN" -v cron_secret="$CRON_SECRET" <<'SQL'
select set_config('seon.app_url', :'app_url', false) as a, set_config('seon.cron_secret', :'cron_secret', false) as b \gset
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

# ── The CRM ──
say "Downloading the CRM"
if [ -n "${GHCR_USER:-}" ] && [ -n "${GHCR_TOKEN:-}" ]; then
  printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null \
    || die "GitHub refused the login. GHCR_TOKEN must be a personal access token with the read:packages permission."
fi
cd "$APP"
docker compose pull crm || die "the image $CRM_IMAGE could not be downloaded. Has the \"CRM image\" workflow finished on GitHub, and are GHCR_USER and GHCR_TOKEN set?"

# The image carries the Supabase address it was built with: it must be this project's.
if ! docker run --rm --entrypoint sh "$CRM_IMAGE" -c "grep -rqF '$SUPABASE_URL' .next/static .next/server 2>/dev/null"; then
  die "the image was not built for $SUPABASE_URL. Set the repository variables NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY on GitHub to this project's values and run the \"CRM image\" workflow again."
fi

say "Starting"
docker compose up -d --remove-orphans
docker image prune -f >/dev/null 2>&1 || true

{
  echo "CRM:           https://$CRM_DOMAIN"
  echo "Supabase:      $SUPABASE_URL  (its dashboard is at supabase.com)"
  echo
  echo "For the phone app (both are public values):"
  echo "  SUPABASE_URL=$SUPABASE_URL"
  echo "  SUPABASE_PUBLISHABLE_KEY=$SUPABASE_PUBLISHABLE_KEY"
  echo
  echo "For the Send SMS hook in Supabase (Authentication → Hooks):"
  echo "  https://$CRM_DOMAIN/api/auth/send-sms"
  echo
  echo "Secrets are in $HERE/config.env, $ROOT/seon.env and $APP/crm.env."
} > "$ROOT/SUMMARY.txt"
chmod 600 "$ROOT/SUMMARY.txt"

say "Done"
cat "$ROOT/SUMMARY.txt"
echo
echo "Next: create the owner's login:"
echo "  sudo $HERE/create-user.sh owner \"Full Name\" you@example.com"
echo "The first https request takes a few seconds while the certificate is issued."
