# The CRM on a small server, Supabase in the cloud

For a server too small to run everything (1 GB of RAM is enough here):

- **Supabase Cloud** holds the database, sign-in and file storage;
- **GitHub** builds the CRM's image, because a small server cannot;
- **the server** only downloads that image and runs it behind https.

To run everything on one larger server instead, see docs/VPS_DEPLOY.md.

Menu names in Supabase and GitHub change from time to time. If a label
differs, look for the nearest match.

## 1. Create the Supabase project

1. supabase.com → sign in → **New project**. Choose a region near
   Uzbekistan (Frankfurt is a good choice), and set a **database password**
   of letters and digits only. Keep it.
2. When the project is ready, collect four values:

   | Value | Where |
   |---|---|
   | Project URL (`https://xxxx.supabase.co`) | Project Settings → API (or the **Connect** button) |
   | Publishable key (`sb_publishable_...`) | Project Settings → API Keys |
   | Secret key (`sb_secret_...`) | Project Settings → API Keys |
   | Session pooler connection string | **Connect** → Connection string → **Session pooler**; put the database password in place of `[YOUR-PASSWORD]` |

   Use the Session pooler string, not "Direct connection": the direct one
   needs IPv6, which many servers do not have.

## 2. Let GitHub build the CRM

1. On GitHub open the repository → **Settings → Secrets and variables →
   Actions → Variables** → **New repository variable**, twice:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the Publishable key |

   Both are public values; they are written into the pages when the CRM is
   built.
2. **Actions** tab → **CRM image**. The first run, started by the push that
   added the workflow, has failed with "Set the repository variables": open
   it and press **Re-run all jobs**. It takes about five minutes and ends
   with a green tick. From then on it runs by itself after every push that
   changes the CRM.
3. Make a token the server can download the image with: your GitHub avatar →
   **Settings → Developer settings → Personal access tokens → Tokens
   (classic)** → Generate new token → tick only **read:packages** → copy it.

## 3. Set up the server

One DNS "A" record is needed: `crm.<your domain>` pointing at the server.

```bash
ssh root@<server ip>
```

If the code is not on the server yet:

```bash
apt-get update && apt-get install -y git
```

```bash
mkdir -p /opt/seon && git clone -b claude/confident-mayer-kkbbmc https://github.com/furqatbek/seon-crm.git /opt/seon/seon-crm
```

If it already is, bring it up to date:

```bash
cd /opt/seon/seon-crm && git pull
```

Fill in the settings:

```bash
cd /opt/seon/seon-crm && cp deploy/vps-lite/config.example.env deploy/vps-lite/config.env
```

```bash
nano deploy/vps-lite/config.env
```

Required: `CRM_DOMAIN`, the four Supabase values, `GHCR_USER` (your GitHub
user name) and `GHCR_TOKEN` (the token from step 2). The rest can wait.

Run the setup (a few minutes):

```bash
sudo deploy/vps-lite/setup.sh
```

It installs Docker, opens only ports 22, 80 and 443, applies all migrations
to the Supabase project, stores what the scheduled jobs need, downloads the
CRM and starts it with an https certificate. It removes what an earlier
attempt to run everything on this server left behind. It can be run again
at any time.

## 4. Sign-in settings in Supabase

In the Supabase dashboard → **Authentication**:

1. **URL Configuration**: Site URL `https://crm.<your domain>`; add the
   redirect URL `https://crm.<your domain>/**`.
2. **Sign In / Providers → Phone**: enable it. Leave "Allow new users to
   sign up" **on**: the phone app's students sign up themselves. (A stranger
   who signs up by email gets an inactive profile and sees nothing.)
3. **Hooks → Send SMS hook**: enable, type **HTTPS**, URL
   `https://crm.<your domain>/api/auth/send-sms`, then **Generate secret**
   and save. Copy the secret (`v1,whsec_...`) into `SEND_SMS_HOOK_SECRET` in
   `config.env` on the server and run the setup again. With the hook, the
   sign-up code is sent by the CRM through Eskiz; no other SMS provider is
   needed in Supabase.
4. **Email**: Supabase's built-in sender is for testing only (a few emails
   an hour). For staff invitations set up custom SMTP there, or create
   logins with the script below.

## 5. Create the owner's login

```bash
sudo deploy/vps-lite/create-user.sh owner "Full Name" you@example.com
```

It asks for a password. Then open `https://crm.<your domain>` and sign in.
`manager` works the same way; a `teacher` login needs the teacher's id as a
fourth argument (the last part of the teacher's page address in the CRM).

## 6. Demo data (optional)

```bash
sudo deploy/vps-lite/demo.sh
```

It asks for a password and loads 72 game questions, two mock exams with
audio, a demo reward and open lesson, and two accounts that sign in to the
phone app with a phone number and that password:

| Account | Phone |
|---|---|
| Student in the group "Demo · TOPIK I" | +998 90 000 01 01 |
| App user with a voucher and a booking | +998 90 000 01 02 |

## Check it

- `https://crm.<your domain>` shows the sign-in page.
- In Supabase → **Integrations → Cron** the jobs are listed.
- On the server:

  ```bash
  cd /opt/seon/crm && docker compose ps
  ```

## Adding keys later (Eskiz, Telegram, Firebase)

Edit `deploy/vps-lite/config.env` and run the setup again:

```bash
sudo deploy/vps-lite/setup.sh
```

Eskiz (`ESKIZ_EMAIL`, `ESKIZ_PASSWORD`) is needed before anyone can sign up
in the phone app, because the code is sent by SMS.

## Updating to a newer version

After new code is pushed, wait for the **CRM image** workflow on GitHub to
finish (green tick), then:

```bash
cd /opt/seon/seon-crm && sudo deploy/vps-lite/update.sh
```

## Backups

The data is in Supabase. The free plan keeps no downloadable backups; paid
plans keep daily ones. To save a copy yourself at any time:

```bash
docker run --rm postgres:17-alpine pg_dump "$(cat /opt/seon/db-url)" --no-owner --schema=public | gzip > /opt/seon/backup-$(date +%Y%m%d).sql.gz
```

Also note: a free Supabase project is **paused after about a week without
activity**. A CRM in daily use stays active; a test project left alone will
need to be resumed from the dashboard.

## When something goes wrong

- **The setup stopped.** Read the last lines, fix the cause, run it again.
- **"the image could not be downloaded".** The workflow on GitHub has not
  finished, or `GHCR_USER` / `GHCR_TOKEN` are wrong.
- **"the image was not built for ...".** The two repository variables on
  GitHub do not match this Supabase project. Fix them and run the workflow
  again.
- **"the database did not answer".** `SUPABASE_DB_URL` is not the Session
  pooler string, or the password in it is wrong.
- **The CRM shows an error.**

  ```bash
  cd /opt/seon/crm && docker compose logs --tail 120 crm
  ```

- **No certificate.** The DNS record does not point at the server yet, or
  ports 80 and 443 are closed in the hosting provider's firewall.

  ```bash
  cd /opt/seon/crm && docker compose logs --tail 80 caddy
  ```
