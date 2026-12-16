# Running the backend on your own server

Everything on one Ubuntu server, in Docker: Supabase (database, sign-in,
file storage, live updates, Studio), the CRM, and Caddy in front with https.
One script does the setup. For Supabase Cloud and Vercel instead, see
docs/DEPLOY.md.

## What you need

- A server with **Ubuntu 22.04 or 24.04**, at least **4 GB RAM** (8 GB is
  more comfortable) and 40 GB disk, and root access over SSH.
- **Two domain names pointing at the server** (DNS "A" records with the
  server's IP address), for example:
  - `crm.yourcentre.uz` for the CRM, which staff open in the browser;
  - `api.yourcentre.uz` for Supabase, which the CRM and the phone app talk to.

  Add both records before you start and wait until they resolve; the script
  checks them and stops if they do not point at the server.
- Access to this repository from the server (a GitHub login and a personal
  access token, if the repository is private).

## 1. Get the code onto the server

```bash
ssh root@<server ip>
```

```bash
apt-get update && apt-get install -y git
```

```bash
mkdir -p /opt/seon && git clone -b claude/confident-mayer-kkbbmc https://github.com/furqatbek/seon-crm.git /opt/seon/seon-crm
```

If Git asks for a password, give a GitHub personal access token (GitHub →
Settings → Developer settings → Personal access tokens, with read access to
the repository), not your account password.

## 2. Fill in the settings

```bash
cd /opt/seon/seon-crm && cp deploy/vps/config.example.env deploy/vps/config.env
```

```bash
nano deploy/vps/config.env
```

Only the two domain names are required. Everything else (mail, Eskiz,
Telegram, Firebase) can stay empty and be added later.

## 3. Run the setup

```bash
sudo deploy/vps/setup.sh
```

It takes 10 to 20 minutes the first time. It:

1. installs Docker, opens only ports 22, 80 and 443, and adds swap on a
   small server;
2. downloads Supabase's own self-hosting files and generates every secret;
3. builds the CRM;
4. starts the database, applies all migrations, and stores the address and
   secret the scheduled jobs need;
5. starts everything, with https certificates issued automatically;
6. sets up a nightly backup.

At the end it prints the addresses, the Studio login, and the two values the
phone app is built with. The same text is kept in `/opt/seon/SUMMARY.txt`.

The script can be run again at any time. It keeps the data and the secrets.

## 4. Create the owner's login

```bash
sudo deploy/vps/create-user.sh owner "Full Name" you@example.com
```

It asks for a password. Then open `https://crm.yourcentre.uz` and sign in.
Managers are made the same way with `manager`; a teacher's login needs the
teacher's id as a fourth argument (the last part of the teacher's page
address in the CRM). Once a mail server is set in `config.env`, the owner
can invite people from Settings → Users instead.

## 5. Check it

- `https://crm.yourcentre.uz` shows the sign-in page.
- `https://api.yourcentre.uz` asks for the Studio user and password from the
  summary, then shows Supabase Studio.
- Settings → Notifications in the CRM shows the Eskiz and Telegram status.
- All containers are up:

  ```bash
  cd /opt/seon/supabase && docker compose ps
  ```

- The scheduled jobs exist:

  ```bash
  docker exec -i supabase-db psql -U postgres -d postgres -c "select jobname, schedule, active from cron.job order by jobname"
  ```

## Adding keys later (Eskiz, Telegram, mail, Firebase)

Edit `deploy/vps/config.env`, then run the setup again:

```bash
sudo deploy/vps/setup.sh
```

- **Eskiz** (`ESKIZ_EMAIL`, `ESKIZ_PASSWORD`): needed before anyone can sign
  up in the phone app, because the sign-up code is sent by SMS. Then
  Settings → Notifications → Send test SMS.
- **Telegram** (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`): then
  Settings → Notifications → Connect webhook. See docs/DEPLOY.md, step 9.
- **Mail** (`SMTP_*`): turns on invitations and password-reset emails.
- **Firebase** (`FIREBASE_SERVICE_ACCOUNT`, the JSON on one line inside
  single quotes): push notifications.

## Updating to a newer version

```bash
cd /opt/seon/seon-crm && sudo deploy/vps/update.sh
```

It pulls the branch, applies new migrations and rebuilds the CRM.

## Backups

Every night at 22:30 server time (03:30 in Tashkent when the server clock is UTC, as it usually is) the database and the uploaded files are
saved to `/opt/seon/backups` and kept for 14 days. To make one now:

```bash
sudo /opt/seon/seon-crm/deploy/vps/backup.sh
```

**Copy the backups and the three secret files off the server** (for example
with `scp` to your computer): `/opt/seon/supabase/.env`,
`/opt/seon/seon.env`, `/opt/seon/crm.env`. A backup on the same disk does
not survive the disk, and without the secrets a restored database cannot be
read by a new installation (Vault values are encrypted with one of them).

## Demo data and demo accounts

Not loaded by default. One command loads everything needed to try the phone
app without SMS:

```bash
sudo deploy/vps/demo.sh
```

It asks for a password, then adds:

- the course content: book 1A's eight topics with their word lists and questions;
- a demo reward and a demo open lesson, when the centre has none yet;
- two accounts that sign in with a phone number and that password (Log in on
  the app's first screen):

| Account | Phone | What it shows |
|---|---|---|
| Student | +998 90 000 01 01 | The group "Demo · TOPIK I" with lessons, attendance, coins, a shop order, a finished game and a mock exam result, the QR code |
| App user | +998 90 000 01 02 | The guest version: a voucher and a booked open lesson |

It can be run again: nothing is added twice, the password is set again and
the voucher and booking are renewed. Everything it adds is named "Demo" and
adds no charges or payments; archive it in the CRM when you are done.

## When something goes wrong

- **The setup stopped.** Read the last lines, fix the cause and run it
  again; it continues from what is already done.
- **A page does not open, or the certificate is missing.** Check that both
  names resolve to the server and that ports 80 and 443 are open at your
  hosting provider's firewall too. Caddy's log:

  ```bash
  cd /opt/seon/supabase && docker compose logs --tail 80 caddy
  ```

- **The CRM shows an error.**

  ```bash
  cd /opt/seon/supabase && docker compose logs --tail 120 crm
  ```

- **Sign-in or sign-up fails.**

  ```bash
  cd /opt/seon/supabase && docker compose logs --tail 120 auth
  ```

- **Restart everything.**

  ```bash
  cd /opt/seon/supabase && docker compose up -d
  ```

## What this setup does not do

- It is one server: if it is down, everything is down. Keep the off-server
  copies described under Backups.
- Supabase's own containers are pinned to the version the script was written
  against. Updating them is a deliberate step (`SUPABASE_REF` in
  `deploy/vps/setup.sh`), not part of `update.sh`.
- The database port is not open to the internet. Reach it over SSH, as in
  the demo data example.
