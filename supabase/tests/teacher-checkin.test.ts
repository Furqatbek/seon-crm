/**
 * Teachers at the reception scanner
 * (supabase/migrations/20261220100000_teacher_checkin.sql): the teacher's own
 * secret and code, verify_checkin() for both kinds of code, the late mark and
 * who reads the visits. Everything is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { teacherQrCode } from "../../src/lib/domain/teacher-qr";

import { DB_URL, DENIED, MANAGER_ID, OWNER_ID, TEACHER_USER_ID, as, connect, disconnect, teacherId, type Attempt, type Session } from "./helpers";

const code = (result: Attempt) => (result.ok ? "allowed" : result.code);
const TEACHER = teacherId(2);
const OTHER_TEACHER = teacherId(1);

async function actAs(s: Session, userId: string) {
  await s.rows(`reset role`);
  await s.rows(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role: "authenticated" })]);
  await s.rows(`set local role authenticated`);
}
const asDb = async <T>(s: Session, fn: () => Promise<T>): Promise<T> => {
  await s.rows(`reset role`);
  try {
    return await fn();
  } finally {
    await s.rows(`set local role authenticated`);
  }
};
type Mine = { teacher_id: string; secret: string; server_now: string };
type Result = { who?: string; result: string; repeat?: boolean; late_minutes?: number | null; teacher?: { id: string; full_name: string }; lessons?: unknown[]; student?: unknown };
/** The teacher opens their page: their secret, as the signed-in teacher. */
const mine = async (s: Session) => {
  await actAs(s, TEACHER_USER_ID);
  return (await s.rows<{ r: Mine }>(`select public.teacher_qr_secret() as r`))[0].r;
};
/** The code the teacher's page shows `seconds` from now, as the database makes it. */
const codeAt = (s: Session, secret: string, seconds = 0) =>
  asDb(s, async () => (await s.rows<{ code: string }>(`select public.teacher_qr_code_at($1, $2, now() + make_interval(secs => $3)) as code`, [secret, TEACHER, seconds]))[0].code);
const scan = async (s: Session, text: string, by = MANAGER_ID) => {
  await actAs(s, by);
  return (await s.rows<{ r: Result }>(`select public.verify_checkin($1) as r`, [text]))[0].r;
};
const visits = (s: Session) =>
  asDb(s, () => s.rows<{ kind: string; method: string; late_minutes: number | null; scanned_by: string | null }>(`select kind, method, late_minutes, scanned_by from teacher_visits where teacher_id = $1 order by at, id`, [TEACHER]));
const later = (s: Session, minutes: number) => asDb(s, () => s.rows(`update teacher_visits set at = at - $1::numeric * interval '1 minute'`, [minutes]));
/** Early in the Tashkent day "minutes ago" is yesterday, where a visit no longer counts for today. */
const minutesIntoDay = (Math.floor(Date.now() / 60_000) + 5 * 60) % (24 * 60);
const justAfterMidnight = minutesIntoDay < 15;

/** No lessons today for the teacher unless a test gives one. */
const setup = async (s: Session) => {
  await s.rows(`update lessons set status = 'cancelled', cancel_reason = 'Test' where teacher_id = $1 and lesson_date = public.tashkent_today() and status <> 'cancelled'`, [TEACHER]);
};
/** A lesson of the teacher today that started `minutes` ago, to the minute (or starts in -minutes). */
const lessonStarted = (s: Session, minutes: number) =>
  asDb(s, () =>
    s.rows(
      `insert into lessons (group_id, teacher_id, lesson_date, start_time, status)
       select g.id, $1, public.tashkent_today(), (date_trunc('minute', now() at time zone 'Asia/Tashkent') - make_interval(mins => $2))::time, 'scheduled'
       from groups g where g.teacher_id = $1 and g.archived_at is null order by g.id limit 1`,
      [TEACHER, minutes],
    ),
  );

describe.skipIf(!DB_URL)("Teachers at the reception scanner", () => {
  beforeAll(connect);
  afterAll(disconnect);

  describe("the teacher's code", () => {
    it("the signed-in teacher gets their own secret, the same each time; nobody else gets one", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const first = await mine(s);
        expect(first.teacher_id).toBe(TEACHER);
        expect(first.secret).toMatch(/^[0-9a-f]{64}$/);
        expect((await mine(s)).secret).toBe(first.secret);
        for (const user of [MANAGER_ID, OWNER_ID]) {
          await actAs(s, user);
          expect(code(await s.attempt(`select public.teacher_qr_secret()`))).toBe(DENIED);
        }
        await actAs(s, TEACHER_USER_ID);
        expect(code(await s.attempt(`select public.teacher_qr_secret_rotate($1)`, [TEACHER]))).toBe(DENIED);
        expect(code(await s.attempt(`select public.record_teacher_visit($1, 'qr')`, [TEACHER]))).toBe(DENIED);
      }, setup);
    });

    it("the page and the database write the very same code", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        const at = new Date("2026-11-26T10:45:00Z");
        const fromDb = await asDb(s, async () => (await s.rows<{ code: string }>(`select public.teacher_qr_code_at($1, $2, $3) as code`, [secret, TEACHER, at.toISOString()]))[0].code);
        expect(await teacherQrCode(secret, TEACHER, at)).toBe(fromDb);
        expect(fromDb).toMatch(new RegExp(`^t1\\.${TEACHER}\\.59856330\\.[0-9a-f]{64}$`));
      }, setup);
    });

    it("a new password replaces the secret: the old code stops working", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        const old = await codeAt(s, secret);
        await asDb(s, () => s.rows(`update auth.users set encrypted_password = extensions.crypt('another-password', extensions.gen_salt('bf')) where id = $1`, [TEACHER_USER_ID]));
        expect((await mine(s)).secret).not.toBe(secret);
        expect((await scan(s, old)).result).toBe("invalid");
      }, setup);
    });
  });

  describe("scanning", () => {
    it("the first scan of the day is Arrived, the next Left; a repeat within two minutes changes nothing", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        const first = await scan(s, await codeAt(s, secret));
        expect(first).toMatchObject({ who: "teacher", result: "arrived", repeat: false, late_minutes: null, teacher: { id: TEACHER }, lessons: [] });
        expect(first.student).toBeUndefined();
        expect(await scan(s, (await codeAt(s, secret)).toUpperCase())).toMatchObject({ result: "arrived", repeat: true });
        expect(await visits(s)).toEqual([{ kind: "arrived", method: "qr", late_minutes: null, scanned_by: MANAGER_ID }]);
        if (justAfterMidnight) return;
        await later(s, 5);
        expect(await scan(s, await codeAt(s, secret), OWNER_ID)).toMatchObject({ result: "left", repeat: false });
        await later(s, 5);
        expect(await scan(s, await codeAt(s, secret))).toMatchObject({ result: "arrived", late_minutes: null });
        expect((await visits(s)).map((visit) => visit.kind)).toEqual(["arrived", "left", "arrived"]);
        // A teacher's visits are not students' visits.
        expect(await asDb(s, () => s.rows(`select 1 from visits where at > now() - interval '1 hour'`))).toEqual([]);
      }, setup);
    });

    it("an old code, one from the future, a changed one and a teacher without a login are refused; nothing is written", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        expect((await scan(s, await codeAt(s, secret, -30))).result).toBe("arrived");
        await asDb(s, () => s.rows(`delete from teacher_visits`));
        expect((await scan(s, await codeAt(s, secret, -90))).result).toBe("expired");
        expect((await scan(s, await codeAt(s, secret, 90))).result).toBe("clock");
        const good = await codeAt(s, secret);
        expect((await scan(s, good.replace(/.$/, (last) => (last === "0" ? "1" : "0")))).result).toBe("invalid");
        // The same signature under a student's first part is not a student's code.
        expect((await scan(s, good.replace(/^t1/, "v1"))).result).toBe("unknown");
        // Another teacher never opened their page: no secret, no code.
        const forged = await asDb(s, async () => (await s.rows<{ code: string }>(`select public.teacher_qr_code_at($1, $2, now()) as code`, [secret, OTHER_TEACHER]))[0].code);
        expect((await scan(s, forged)).result).toBe("unknown");
        // The login is switched off: the code stops working.
        await asDb(s, () => s.rows(`update profiles set is_active = false where id = $1`, [TEACHER_USER_ID]));
        expect((await scan(s, good)).result).toBe("unknown");
        expect(await visits(s)).toEqual([]);
      }, setup);
    });

    it("only reception scans: a teacher cannot check a code, their own included", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        const text = await codeAt(s, secret);
        await actAs(s, TEACHER_USER_ID);
        expect(code(await s.attempt(`select public.verify_checkin($1)`, [text]))).toBe(DENIED);
      }, setup);
    });
  });

  describe("late", () => {
    it.skipIf(minutesIntoDay < 60 || minutesIntoDay > 23 * 60)("the day's first arrival after the first lesson began is late by the minutes; before it, or a later arrival, is not", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        await lessonStarted(s, 12);
        const arrived = await scan(s, await codeAt(s, secret));
        expect(arrived).toMatchObject({ result: "arrived", late_minutes: 12 });
        expect(arrived.lessons).toHaveLength(1);
        expect((await visits(s))[0].late_minutes).toBe(12);
        // The repeat shows the same mark; leaving and coming back is not late again.
        expect(await scan(s, await codeAt(s, secret))).toMatchObject({ repeat: true, late_minutes: 12 });
        await later(s, 5);
        expect(await scan(s, await codeAt(s, secret))).toMatchObject({ result: "left", late_minutes: null });
        await later(s, 5);
        expect(await scan(s, await codeAt(s, secret))).toMatchObject({ result: "arrived", late_minutes: null });
      }, setup);
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        // The lesson starts in twenty minutes: in time.
        await lessonStarted(s, -20);
        expect(await scan(s, await codeAt(s, secret))).toMatchObject({ result: "arrived", late_minutes: null });
      }, setup);
    });
  });

  describe("who reads the visits", () => {
    it("the owner and managers read every teacher's; a teacher only their own; nobody writes them", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const { secret } = await mine(s);
        await scan(s, await codeAt(s, secret));
        await asDb(s, () => s.rows(`insert into teacher_visits (teacher_id, kind, method) values ($1, 'arrived', 'manual')`, [OTHER_TEACHER]));
        for (const user of [OWNER_ID, MANAGER_ID]) {
          await actAs(s, user);
          expect(await s.rows(`select teacher_id from teacher_visits order by teacher_id`)).toHaveLength(2);
        }
        await actAs(s, TEACHER_USER_ID);
        expect(await s.rows(`select teacher_id from teacher_visits`)).toEqual([{ teacher_id: TEACHER }]);
        for (const user of [OWNER_ID, TEACHER_USER_ID]) {
          await actAs(s, user);
          expect(code(await s.attempt(`insert into teacher_visits (teacher_id, kind, method) values ($1, 'arrived', 'manual')`, [TEACHER]))).toBe(DENIED);
          expect(code(await s.attempt(`delete from teacher_visits`))).toBe(DENIED);
        }
      }, setup);
    });
  });
});
