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

## The student app against the local stack

Phone sign-in is on locally, and no SMS is sent: a fixed list of numbers
takes the code **123456** (`[auth.sms.test_otp]` in `supabase/config.toml`).

| Number | Use |
|---|---|
| +998 90 000 02 01 … 02 05 | Free for new sign-ups in the app |
| +998 90 000 01 01, 01 02 | The store-review demo accounts, once the script above has run |

Any other number gets no code. To add numbers, add lines to that list and
restart Supabase (`npx supabase stop`, then `npx supabase start`). The same
code works for sign-up, a forgotten password and a change of phone, as long
as the number is on the list. To see a new account become a Student, give a
student in the CRM one of these phones before or after signing up.

Run the app from `mobile/` with the local address and the publishable key
from `npx supabase status`:

```bash
flutter run --dart-define=SUPABASE_URL=http://10.0.2.2:54321 --dart-define=SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

`10.0.2.2` is your computer as the Android emulator sees it. On the iOS
simulator use `http://localhost:54321`; on a real phone use your computer's
address on the Wi-Fi network (for example `http://192.168.1.20:54321`).

Limits of the local app:

- **Pay by card:** the app learns where to send a receipt from the Vault
  value `app_url`. Set it once, with the CRM's address as the phone sees it
  (the emulator example is shown), then send a receipt:

  ```bash
  psql "postgresql://postgres:postgres@localhost:54322/postgres" -c "select vault.create_secret('http://10.0.2.2:3000', 'app_url')"
  ```

- **Exam audio** may be refused on a phone: Android and iOS block media over
  plain `http://`. Everything else, pictures included, works.
- **Push** needs the Firebase files; without them the app runs with push off.
- The real project's SMS hook (Eskiz, three codes an hour) is not part of
  the local stack, so that limit is not exercised here.

`supabase/config.toml` describes the local stack only. Do not run
`supabase config push` with it: that would copy these test settings to the
linked project.

## How the container reaches Supabase

The browser and the CRM server must use the same Supabase address, because
the sign-in cookie is named after it. The browser uses
`http://localhost:54321`; inside the container that port is forwarded to
your computer (`docker/forward.mjs`), so the same address works there too.
