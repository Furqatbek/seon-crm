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

- Demo questions and mock exams: 72 questions for the 1v1 game (TOPIK I
  and TOPIK II, enough for both banks to be playable) and two short
  published mock exams with listening audio. It uses the keys in `.env`,
  and is safe to run again:

  ```bash
  node scripts/demo-content.mjs
  ```

  The content is in `supabase/demo/content.mjs`. The recordings are a
  synthesized voice: fine for testing, not for students.

- The demo accounts for the student app (docs/MOBILE_RELEASE.md, section 8).
  Run it after the demo content, so the student gets a game and an exam
  result too:

  ```bash
  psql "postgresql://postgres:postgres@localhost:54322/postgres" -v ON_ERROR_STOP=1 -v password='demo-pass-123' -f supabase/demo/store_review.sql
  ```

## What does not work locally

- **SMS, Telegram, push, Meta lead ads:** they need their real keys. Leave
  them empty; the screens work and the messages are simply not sent.
- **SMS delivery reports:** Eskiz reports deliveries to a public https
  address, which your computer does not have. Locally an SMS sent on its own
  still turns to Delivered, because the reminders job asks Eskiz about it;
  bulk SMS goes one by one instead of in batches.

## Scheduled jobs

The jobs are in the database (Supabase Cron), not in the CRM's menus, and
the local stack has them too. To see them open Studio → Integrations → Cron,
or run:

```bash
psql "postgresql://postgres:postgres@localhost:54322/postgres" -c "select jobname, schedule, active from cron.job order by jobname"
```

Jobs that work inside the database (lessons, monthly charges, coins, group
start dates, vouchers, abandoned games) run by themselves. The reminders job
calls the CRM, and for that the database needs two values in Vault: where
the CRM is, and the `CRON_SECRET` from your `.env`. Use your computer's
address on the Wi-Fi network (for example `192.168.1.20`), because both the
database's container and a phone can reach it:

```bash
psql "postgresql://postgres:postgres@localhost:54322/postgres" -c "select vault.create_secret('http://192.168.1.20:3000', 'app_url'); select vault.create_secret('local-cron-secret-change-me', 'cron_secret');"
```

To run the reminders job now instead of waiting up to 15 minutes:

```bash
curl -i -X POST http://localhost:3000/api/jobs/reminders -H "Authorization: Bearer local-cron-secret-change-me"
```

Reminders are only sent when Telegram or Eskiz keys are set; without them
the job runs and records that nothing could be sent.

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
  value `app_url` (see "Scheduled jobs" above for the command). On the
  Android emulator `http://10.0.2.2:3000` also works as that value.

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
