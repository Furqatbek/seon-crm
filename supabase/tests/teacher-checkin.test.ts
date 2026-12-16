/**
 * Teachers at the reception scanner: the fixed code on a teacher's badge
 * (supabase/migrations/20261221100000_teacher_badge.sql), verify_checkin()
 * for it, the late mark and who reads the visits
 * (20261220100000_teacher_checkin.sql). Everything is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
type Result = { who?: string; result: string; repeat?: boolean; late_minutes?: number | null; teacher?: { id: string; full_name: string }; lessons?: unknown[]; student?: unknown };
/** The code on the teacher's badge, as a manager reads it to print it. */
const badge = async (s: Session, teacher = TEACHER, by = MANAGER_ID) => {
  await actAs(s, by);
  return (await s.rows<{ code: string }>(`select public.teacher_badge_code($1) as code`, [teacher]))[0].code;
};
const scan = async (s: Session, text: string, by = MANAGER_ID) => {
  await actAs(s, by);
  return (await s.rows<{ r: Result }>(`select public.verify_checkin($1) as r`, [text]))[0].r;
};
const visits = (s: Session, teacher = TEACHER) =>
  asDb(s, () => s.rows<{ kind: string; method: string; late_minutes: number | null; scanned_by: string | null }>(`select kind, method, late_minutes, scanned_by from teacher_visits where teacher_id = $1 order by at, id`, [teacher]));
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

  describe("the badge", () => {
    it("the owner and managers read a teacher's code to print it, the same each time; a teacher and anyone else cannot", async () => {
      await as("manager", async (s) => {
        const code1 = await badge(s);
        expect(code1).toMatch(new RegExp(`^t2\\.${TEACHER}\\.[0-9a-f]{32}$`));
        expect(await badge(s, TEACHER, OWNER_ID)).toBe(code1);
        // Every teacher has one, with a login or without; each their own.
        const other = await badge(s, OTHER_TEACHER);
        expect(other).toMatch(new RegExp(`^t2\\.${OTHER_TEACHER}\\.[0-9a-f]{32}$`));
        expect(other.slice(-32)).not.toBe(code1.slice(-32));
        await actAs(s, TEACHER_USER_ID);
        expect(code(await s.attempt(`select public.teacher_badge_code($1)`, [TEACHER]))).toBe(DENIED);
        expect(code(await s.attempt(`select public.teacher_badge_rotate($1)`, [TEACHER]))).toBe(DENIED);
        expect(code(await s.attempt(`select public.record_teacher_visit($1, 'qr')`, [TEACHER]))).toBe(DENIED);
        // The token is kept in Vault, not in the table.
        expect(await asDb(s, () => s.rows(`select 1 from teachers t where t.id = $1 and t::text like '%' || $2 || '%'`, [TEACHER, code1.slice(-32)]))).toEqual([]);
      }, setup);
    });

    it("the owner makes a new code for a lost badge: the old one stops working; a manager cannot", async () => {
      await as("manager", async (s) => {
        const old = await badge(s);
        expect(code(await s.attempt(`select public.reissue_teacher_badge($1)`, [TEACHER]))).toBe(DENIED);
        await actAs(s, OWNER_ID);
        const [{ code: fresh }] = await s.rows<{ code: string }>(`select public.reissue_teacher_badge($1) as code`, [TEACHER]);
        expect(fresh).not.toBe(old);
        expect(await badge(s)).toBe(fresh);
        expect((await scan(s, old)).result).toBe("invalid");
        expect((await scan(s, fresh)).result).toBe("arrived");
      }, setup);
    });
  });

  describe("scanning", () => {
    it("the first scan of the day is Arrived, the next Left; a repeat within two minutes changes nothing", async () => {
      await as("manager", async (s) => {
        const text = await badge(s);
        const first = await scan(s, text);
        expect(first).toMatchObject({ who: "teacher", result: "arrived", repeat: false, late_minutes: null, teacher: { id: TEACHER }, lessons: [] });
        expect(first.student).toBeUndefined();
        // A handheld scanner may type it in capitals, with an Enter after it.
        expect(await scan(s, `${text.toUpperCase()}\n`)).toMatchObject({ result: "arrived", repeat: true });
        expect(await visits(s)).toEqual([{ kind: "arrived", method: "qr", late_minutes: null, scanned_by: MANAGER_ID }]);
        if (justAfterMidnight) return;
        await later(s, 5);
        expect(await scan(s, text, OWNER_ID)).toMatchObject({ result: "left", repeat: false });
        await later(s, 5);
        expect(await scan(s, text)).toMatchObject({ result: "arrived", late_minutes: null });
        expect((await visits(s)).map((visit) => visit.kind)).toEqual(["arrived", "left", "arrived"]);
        // A teacher's visits are not students' visits.
        expect(await asDb(s, () => s.rows(`select 1 from visits where at > now() - interval '1 hour'`))).toEqual([]);
      }, setup);
    });

    it("a teacher without a login checks in with their badge too", async () => {
      await as("manager", async (s) => {
        expect(await asDb(s, () => s.rows(`select 1 from profiles where teacher_id = $1`, [OTHER_TEACHER]))).toEqual([]);
        expect(await scan(s, await badge(s, OTHER_TEACHER))).toMatchObject({ who: "teacher", result: "arrived", teacher: { id: OTHER_TEACHER } });
        expect(await visits(s, OTHER_TEACHER)).toHaveLength(1);
      }, setup);
    });

    it("a made-up code, another teacher's token and an archived teacher's badge are refused; nothing is written", async () => {
      await as("manager", async (s) => {
        const text = await badge(s);
        const other = await badge(s, OTHER_TEACHER);
        expect((await scan(s, text.replace(/.$/, (last) => (last === "0" ? "1" : "0")))).result).toBe("invalid");
        // This teacher's id with another teacher's token.
        expect((await scan(s, `t2.${TEACHER}.${other.slice(-32)}`)).result).toBe("invalid");
        // The old kind of teacher code, and a badge dressed as a student's code.
        expect((await scan(s, `t1.${TEACHER}.59856330.${"a".repeat(64)}`)).result).toBe("invalid");
        expect((await scan(s, text.replace(/^t2/, "v1"))).result).toBe("invalid");
        // A teacher nobody asked a badge for has no code to guess.
        const [{ id: third }] = await asDb(s, () => s.rows<{ id: string }>(`select id from teachers where id not in ($1, $2) and archived_at is null order by id limit 1`, [TEACHER, OTHER_TEACHER]));
        expect((await scan(s, `t2.${third}.${"0".repeat(32)}`)).result).toBe("unknown");
        await asDb(s, () => s.rows(`update teachers set archived_at = now() where id = $1`, [TEACHER]));
        expect((await scan(s, text)).result).toBe("unknown");
        expect(await visits(s)).toEqual([]);
      }, setup);
    });

    it("only reception scans: a teacher cannot check a code", async () => {
      await as("manager", async (s) => {
        const text = await badge(s);
        await actAs(s, TEACHER_USER_ID);
        expect(code(await s.attempt(`select public.verify_checkin($1)`, [text]))).toBe(DENIED);
      }, setup);
    });
  });

  describe("late", () => {
    it.skipIf(minutesIntoDay < 60 || minutesIntoDay > 23 * 60)("the day's first arrival after the first lesson began is late by the minutes; before it, or a later arrival, is not", async () => {
      await as("manager", async (s) => {
        const text = await badge(s);
        await lessonStarted(s, 12);
        const arrived = await scan(s, text);
        expect(arrived).toMatchObject({ result: "arrived", late_minutes: 12 });
        expect(arrived.lessons).toHaveLength(1);
        expect((await visits(s))[0].late_minutes).toBe(12);
        // The repeat shows the same mark; leaving and coming back is not late again.
        expect(await scan(s, text)).toMatchObject({ repeat: true, late_minutes: 12 });
        await later(s, 5);
        expect(await scan(s, text)).toMatchObject({ result: "left", late_minutes: null });
        await later(s, 5);
        expect(await scan(s, text)).toMatchObject({ result: "arrived", late_minutes: null });
      }, setup);
      await as("manager", async (s) => {
        const text = await badge(s);
        // The lesson starts in twenty minutes: in time.
        await lessonStarted(s, -20);
        expect(await scan(s, text)).toMatchObject({ result: "arrived", late_minutes: null });
      }, setup);
    });
  });

  describe("who reads the visits", () => {
    it("the owner and managers read every teacher's; a teacher only their own; nobody writes them", async () => {
      await as("manager", async (s) => {
        await scan(s, await badge(s));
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
