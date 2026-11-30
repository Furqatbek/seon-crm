# Testing on your own computer with Docker

The CRM runs in one container. The database, sign-in and file storage come
from the Supabase command-line tool, which runs its own containers. Nothing
here touches the real project.

You need Docker Desktop (or Docker Engine on Linux) and Node.js 20 or later.

## 1. Start Supabase

In the repository's root:

```bash
npx supabase start
```

The first run downloads the images (several minutes). It creates the
database from `supabase/migrations/` and loads the demo data from
`supabase/seed.sql`. At the end it prints the addresses and keys; to see
them again:

```bash
npx supabase status
```

## 2. Give the CRM its keys

```bash
cp docker/env.example .env
```

Open `.env` and paste the **Publishable key** and the **Secret key** from
the previous step. Leave the address as `http://localhost:54321`. The file
is ignored by git.

## 3. Build and start the CRM

```bash
docker compose up --build -d
```

Open http://localhost:3000. The demo logins from the seed all use the
password `EduCrm-demo-2026`:

| Role | Email |
|---|---|
| Owner | owner@demo.educrm.uz |
| Manager | manager@demo.educrm.uz |
| Teacher | teacher@demo.educrm.uz |

Logs, and stopping:

```bash
docker compose logs -f crm
```

```bash
docker compose down
```

```bash
npx supabase stop
```

After changing code, or the two public keys, build again with
`docker compose up --build -d`: the public values are written into the pages
at build time.

## Useful while testing

- Supabase Studio (tables, users, storage): http://localhost:54323
- Emails Supabase would send (invites, password resets): http://localhost:54324
- Start again from an empty database with the demo data:

  ```bash
  npx supabase db reset
  ```

- The demo accounts for the student app (docs/MOBILE_RELEASE.md, section 8):

  ```bash
  psql "postgresql://postgres:postgres@localhost:54322/postgres" -v ON_ERROR_STOP=1 -v password='demo-pass-123' -f supabase/demo/store_review.sql
  ```

## What does not work locally

- **SMS, Telegram, push, Meta lead ads:** they need their real keys. Leave
  them empty; the screens work and the messages are simply not sent.
- **Scheduled jobs** (monthly charges, reminders): they call the CRM through
  two Vault values, `app_url` and `cron_secret`, which the local database
  does not have. Run a job by hand when you need it.
- **The student app's phone sign-up and sign-in:** phone sign-in is switched
  off in `supabase/config.toml` (`[auth.sms]`), so the app cannot log in
  against the local stack as it stands. Test the app against the dev
  project, or ask for the local phone settings to be added.

## How the container reaches Supabase

The browser and the CRM server must use the same Supabase address, because
the sign-in cookie is named after it. The browser uses
`http://localhost:54321`; inside the container that port is forwarded to
your computer (`docker/forward.mjs`), so the same address works there too.
