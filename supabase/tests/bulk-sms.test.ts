/**
 * Bulk SMS: a saved text to every active student or to the students of
 * chosen groups (supabase/migrations/20261217100000_bulk_sms.sql). Same
 * setup as permissions.test.ts; every test is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, MANAGER_ID, TEACHER_USER_ID, as, connect, disconnect, type Attempt, type Session } from "./helpers";

const code = (result: Attempt) => (result.ok ? "allowed" : result.code);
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

let template = "";
let group = "";
let inGroup = 0;
let active = 0;

/** One saved text, and a group that has active students. */
const setup = async (s: Session) => {
  template = (
    await s.rows<{ id: string }>(
      `insert into sms_templates (name, body_uz, body_ru) values ('Holiday', 'Hurmatli {student}, ertaga dars yoʻq.  {centre}', 'Уважаемый {student}, завтра занятий нет. {centre}') returning id`,
    )
  )[0].id;
  await s.rows(`update centre_settings set centre_name = 'Seon Topik'`);
  const busiest = (
    await s.rows<{ group_id: string; n: number }>(
      `select e.group_id, count(distinct e.student_id)::int as n from enrollments e join students st on st.id = e.student_id
       where e.status = 'active' and st.status = 'active' and st.archived_at is null group by 1 order by 2 desc, 1 limit 1`,
    )
  )[0];
  group = busiest.group_id;
  inGroup = busiest.n;
  active = (await s.rows<{ n: number }>(`select count(*)::int as n from students where status = 'active' and archived_at is null`))[0].n;
};

describe.skipIf(!DB_URL)("Bulk SMS", () => {
  beforeAll(connect);
  afterAll(disconnect);

  describe("saved texts", () => {
    it("the owner saves and archives a text; a manager reads them and changes nothing; a teacher sees none", async () => {
      await as("owner", async (s) => {
        const id = (await s.rows<{ id: string }>(`insert into sms_templates (name, body_uz) values ('Exam day', 'Ertaga imtihon.') returning id`))[0].id;
        await s.rows(`update sms_templates set archived_at = now() where id = $1`, [id]);
        await actAs(s, MANAGER_ID);
        expect((await s.rows(`select name from sms_templates order by name`)).map((row) => row.name)).toEqual(["Exam day", "Holiday"]);
        expect(code(await s.attempt(`insert into sms_templates (name, body_uz) values ('Mine', 'Salom')`))).toBe(DENIED);
        expect(await s.rows(`update sms_templates set body_uz = 'Changed' returning id`)).toEqual([]);
        await actAs(s, TEACHER_USER_ID);
        expect(await s.rows(`select id from sms_templates`)).toEqual([]);
      }, setup);
    });
  });

  describe("who gets what", () => {
    it("every active student once, at the parent's phone or else their own, in their language with Uzbek as the fallback", async () => {
      await as("manager", async (s) => {
        const [uz, ru, en] = (await asDb(s, () => s.rows<{ id: string }>(`select id from students where status = 'active' and archived_at is null order by id limit 3`))).map((row) => row.id);
        await asDb(s, async () => {
          await s.rows(`update students set language = 'uz', full_name = 'Aziza Karimova', parent_phone = '+998901110001', phone = '+998901110002' where id = $1`, [uz]);
          await s.rows(`update students set language = 'ru', full_name = 'Timur Aliev', parent_phone = null, phone = '+998901110003' where id = $1`, [ru]);
          await s.rows(`update students set language = 'en', full_name = 'John Smith', parent_phone = null where id = $1`, [en]);
        });
        const rows = await s.rows<{ student_id: string; recipient: string; body: string }>(`select * from public.bulk_sms_bodies($1)`, [template]);
        expect(rows).toHaveLength(active);
        expect(new Set(rows.map((row) => row.student_id)).size).toBe(active);
        const of = (id: string) => rows.find((row) => row.student_id === id)!;
        // The Uzbek ʻ becomes a straight apostrophe and double spaces one, as in every SMS.
        expect(of(uz)).toMatchObject({ recipient: "+998901110001", body: "Hurmatli Aziza Karimova, ertaga dars yo'q. Seon Topik" });
        expect(of(ru)).toMatchObject({ recipient: "+998901110003", body: "Уважаемый Timur Aliev, завтра занятий нет. Seon Topik" });
        // No English text was saved: the Uzbek one goes.
        expect(of(en).body).toBe("Hurmatli John Smith, ertaga dars yo'q. Seon Topik");
      }, setup);
    });

    it("chosen groups: their active students only; paused, left and archived students get nothing", async () => {
      await as("manager", async (s) => {
        expect(await s.rows(`select student_id from public.bulk_sms_bodies($1, $2)`, [template, [group]])).toHaveLength(inGroup);
        const one = (await s.rows<{ student_id: string }>(`select student_id from public.bulk_sms_bodies($1, $2) limit 1`, [template, [group]]))[0].student_id;
        await asDb(s, () => s.rows(`update students set status = 'paused' where id = $1`, [one]));
        expect(await s.rows(`select student_id from public.bulk_sms_bodies($1, $2)`, [template, [group]])).toHaveLength(inGroup - 1);
        expect(await s.rows(`select student_id from public.bulk_sms_bodies($1)`, [template])).toHaveLength(active - 1);
        // A student who left the group is no longer in it.
        await asDb(s, () => s.rows(`update enrollments set status = 'left', left_on = current_date where group_id = $1`, [group]));
        expect(await s.rows(`select student_id from public.bulk_sms_bodies($1, $2)`, [template, [group]])).toEqual([]);
      }, setup);
    });
  });

  describe("sending", () => {
    it("a manager starts a send: one waiting SMS per student, each taken by one sender only, and the history counts them", async () => {
      await as("manager", async (s) => {
        const [started] = await s.rows<{ broadcast_id: string; recipients: number }>(`select * from public.start_bulk_sms($1, $2)`, [template, [group]]);
        expect(started.recipients).toBe(inGroup);
        const waiting = await s.rows<{ status: string; channel: string; type: string; n: number }>(
          `select status, channel, type, count(*)::int as n from messages where broadcast_id = $1 group by 1, 2, 3`, [started.broadcast_id]);
        expect(waiting).toEqual([{ status: "queued", channel: "sms", type: "custom", n: inGroup }]);

        const first = await s.rows<{ id: string }>(`select id from public.claim_bulk_sms($1, 2)`, [started.broadcast_id]);
        const rest = await s.rows<{ id: string }>(`select id from public.claim_bulk_sms($1, 100)`, [started.broadcast_id]);
        expect(first).toHaveLength(Math.min(2, inGroup));
        expect(first.length + rest.length).toBe(inGroup);
        expect(new Set([...first, ...rest].map((row) => row.id)).size).toBe(inGroup);
        // Everything is taken: a second sender gets nothing.
        expect(await s.rows(`select id from public.claim_bulk_sms($1, 100)`, [started.broadcast_id])).toEqual([]);
        // A sender that stopped: its SMS can be taken again after two minutes.
        await asDb(s, () => s.rows(`update messages set claimed_at = now() - interval '3 minutes' where id = $1`, [first[0].id]));
        expect(await s.rows(`select id from public.claim_bulk_sms($1, 100)`, [started.broadcast_id])).toEqual([{ id: first[0].id }]);

        // The server records what happened to each.
        await asDb(s, () => s.rows(`update messages set status = 'sent', sent_at = now() where id = $1`, [first[0].id]));
        const history = () => s.rows<Record<string, unknown>>(`select template_name, group_names, sender is not null as has_sender, recipients, sent, delivered, failed, waiting from public.bulk_sms_history()`);
        const [row] = await history();
        expect(row).toMatchObject({ template_name: "Holiday", has_sender: true, recipients: inGroup, sent: 1, delivered: 0, failed: 0, waiting: inGroup - 1 });
        // The SMS service reports that it arrived.
        await asDb(s, () => s.rows(`update messages set provider_id = 'req-1/0', delivered_at = now() where id = $1`, [first[0].id]));
        expect((await history())[0]).toMatchObject({ sent: 1, delivered: 1 });
        expect(row.group_names).toHaveLength(1);
      }, setup);
    });

    it("to everyone when no group is chosen; an archived or unknown text and an empty audience are refused", async () => {
      await as("manager", async (s) => {
        expect((await s.rows<{ recipients: number }>(`select recipients from public.start_bulk_sms($1)`, [template]))[0].recipients).toBe(active);
        expect((await s.rows<{ recipients: number }>(`select recipients from public.start_bulk_sms($1, '{}')`, [template]))[0].recipients).toBe(active);
        await asDb(s, () => s.rows(`update enrollments set status = 'left', left_on = current_date where group_id = $1`, [group]));
        expect(code(await s.attempt(`select * from public.start_bulk_sms($1, $2)`, [template, [group]]))).toBe("EB002");
        expect(code(await s.attempt(`select * from public.start_bulk_sms(gen_random_uuid())`))).toBe("EB001");
        await asDb(s, () => s.rows(`update sms_templates set archived_at = now()`));
        expect(code(await s.attempt(`select * from public.start_bulk_sms($1)`, [template]))).toBe("EB001");
      }, setup);
    });

    it("a teacher can neither see who would get a text, nor start, take or list a send", async () => {
      await as({ userId: TEACHER_USER_ID }, async (s) => {
        const made = await asDb(s, async () => {
          await actAs(s, MANAGER_ID);
          return (await s.rows<{ broadcast_id: string }>(`select * from public.start_bulk_sms($1)`, [template]))[0].broadcast_id;
        });
        await actAs(s, TEACHER_USER_ID);
        expect(code(await s.attempt(`select * from public.bulk_sms_bodies($1)`, [template]))).toBe(DENIED);
        expect(code(await s.attempt(`select * from public.start_bulk_sms($1)`, [template]))).toBe(DENIED);
        expect(code(await s.attempt(`select * from public.claim_bulk_sms($1)`, [made]))).toBe(DENIED);
        expect(code(await s.attempt(`select * from public.bulk_sms_history()`))).toBe(DENIED);
        expect(await s.rows(`select id from sms_broadcasts`)).toEqual([]);
      }, setup);
    });
  });
});
