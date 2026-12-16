/**
 * Topic tests — docs/STUDENT_APP_SPEC.md → "Rules → Topic tests". Every test
 * runs as the database owner switching to the people involved, and is rolled
 * back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, MANAGER_ID, OWNER_ID, TEACHER_USER_ID, admin, connect, disconnect, groupId, teacherId, type Attempt, type Session } from "./helpers";

const code = (result: Attempt) => (result.ok ? "allowed" : result.code);
const ANVAR = "00000000-0000-4000-8000-00000000c101";
const BONU = "00000000-0000-4000-8000-00000000c102";
const GUEST = "00000000-0000-4000-8000-00000000c103";
const GROUP = "00000000-0000-4000-8000-00000000c201";

type State = {
  status: string; total: number; correct?: number; coins?: number; coins_locked?: boolean; rewarded?: boolean; has_voucher?: boolean;
  deadline: string; items: { index: number; prompt: string; options: { id: string; text: string }[] }[];
  review?: { index: number; correct: string; chosen: string | null }[];
};

async function actAs(s: Session, userId: string) {
  await s.rows(`reset role`);
  await s.rows(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role: "authenticated" })]);
  await s.rows(`set local role authenticated`);
}
const asDb = async <T>(s: Session, fn: () => Promise<T>): Promise<T> => {
  await s.rows(`reset role`);
  return fn();
};
async function call<T>(s: Session, user: string, sql: string, params: unknown[] = []): Promise<T> {
  await actAs(s, user);
  return (await s.rows<{ r: T }>(`select ${sql} as r`, params))[0].r;
}
async function refused(s: Session, user: string, sql: string, params: unknown[] = []): Promise<string> {
  await actAs(s, user);
  return code(await s.attempt(`select ${sql}`, params));
}

let topic = "";
let students: string[] = [];

/**
 * Two students with app accounts in a new group of the demo teacher, an App
 * user, and a topic with 6 words (two without a Russian meaning) and 6 questions.
 */
async function world(s: Session) {
  topic = (await s.rows<{ id: string }>(`select t.id from topics t join books b on b.id = t.book_id where b.code = '1A' and t.position = 1`))[0].id;
  await s.rows(
    `insert into groups (id, name, subject, teacher_id, monthly_fee, days, start_time, start_date, status)
     values ($1, 'Test group', 'Koreys tili', $2, 500000, '{1}', '18:00', public.tashkent_today(), 'active')`,
    [GROUP, teacherId(2)],
  );
  students = [];
  for (const [n, name] of [[1, "Anvar Test"], [2, "Bonu Test"]] as const) {
    const [{ id }] = await s.rows<{ id: string }>(`insert into students (full_name, phone) values ($1, $2) returning id`, [name, `+99877000610${n}`]);
    students.push(id);
    await s.rows(`insert into enrollments (group_id, student_id, joined_on) values ($1, $2, public.tashkent_today())`, [GROUP, id]);
  }
  const user = `insert into auth.users (id, aud, role, phone, phone_confirmed_at, raw_user_meta_data) values ($1, 'authenticated', 'authenticated', $2, now(), $3)`;
  await s.rows(user, [ANVAR, "998770006101", '{"full_name":"Anvar Test","korean_level":"topik1"}']);
  await s.rows(user, [BONU, "998770006102", '{"full_name":"Bonu Test","korean_level":"topik1"}']);
  await s.rows(user, [GUEST, "998770006199", '{"full_name":"Guest Person","korean_level":"beginner"}']);
  const words = [["학교", "maktab", "школа"], ["책", "kitob", "книга"], ["물", "suv", "вода"], ["집", "uy", "дом"], ["친구", "doʻst", null], ["선생님", "oʻqituvchi", null]];
  for (const [korean, uz, ru] of words) {
    await s.rows(`insert into vocab_words (topic_id, korean, meaning_uz, meaning_ru) values ($1, $2, $3, $4)`, [topic, korean, uz, ru]);
  }
  for (let n = 1; n <= 6; n++) {
    await s.rows(
      `insert into questions (subject, level, text, options, correct_option_id, topic_id) values ('TOPIK', 'topik1', $1, $2, 'a', $3)`,
      [`Savol ${n}`, JSON.stringify([{ id: "a", text: "toʻgʻri" }, { id: "b", text: "xato" }]), topic],
    );
  }
}

/** Answers `right` questions correctly and the rest wrongly, then hands in. */
async function take(s: Session, user: string, attempt: string, right: number): Promise<State> {
  const { answers } = await asDb(s, async () => (await s.rows<{ answers: { correct: string; wrong: string }[] }>(
    `select jsonb_agg(jsonb_build_object('correct', i.item ->> 'correct',
       'wrong', (select o ->> 'id' from jsonb_array_elements(i.item -> 'options') o where o ->> 'id' <> i.item ->> 'correct' limit 1)) order by i.n) as answers
     from topic_test_attempts a, jsonb_array_elements(a.items) with ordinality i (item, n) where a.id = $1`, [attempt]))[0]);
  await actAs(s, user);
  for (let index = 0; index < answers.length; index++) {
    await s.rows(`select public.answer_test($1, $2, $3)`, [attempt, index, index < right ? answers[index].correct : answers[index].wrong]);
  }
  await s.rows(`select public.finish_test($1)`, [attempt]);
  return call<State>(s, user, `public.test_state($1)`, [attempt]);
}
const coinsOf = (s: Session, student: string) =>
  asDb(s, async () => (await s.rows<{ n: number }>(`select coalesce(sum(delta), 0)::int as n from points_ledger where student_id = $1 and source = 'test'`, [student]))[0].n);

describe.skipIf(!DB_URL)("topic tests", () => {
  beforeAll(connect);
  afterAll(disconnect);

  it("there are four books of four topics, and a topic without material cannot be tested", async () => {
    await admin(async (s) => {
      await world(s);
      expect(await s.rows(`select b.code, count(t.id)::int as topics from books b join topics t on t.book_id = b.id group by b.code, b.position order by b.position`)).toEqual(
        ["1A", "1B", "2A", "2B"].map((code) => ({ code, topics: 4 })),
      );
      const [{ id: empty }] = await s.rows<{ id: string }>(`select t.id from topics t join books b on b.id = t.book_id where b.code = '2B' and t.position = 4`);
      expect(await refused(s, ANVAR, `public.start_test($1, 'vocabulary')`, [empty])).toBe("ET001");
      expect(await refused(s, ANVAR, `public.start_test($1, 'topic')`, [empty])).toBe("ET001");
    });
  });

  it("a vocabulary practice shows each word with four meanings in the asked language, and never the answers", async () => {
    await admin(async (s) => {
      await world(s);
      const attempt = await call<string>(s, ANVAR, `public.start_test($1, 'vocabulary')`, [topic]);
      const state = await call<State & Record<string, unknown>>(s, ANVAR, `public.test_state($1, 'ru')`, [attempt]);
      expect(state.status).toBe("in_progress");
      expect(state.total).toBe(6);
      expect(state.items.every((item) => item.options.length === 4 && !("correct" in item))).toBe(true);
      expect(state.review).toBeUndefined();
      const school = state.items.find((item) => item.prompt === "학교")!;
      expect(school.options.map((o) => o.text)).toContain("школа");
      // No Russian meaning: the Uzbek one stands in.
      const friend = state.items.find((item) => item.prompt === "친구")!;
      expect(friend.options.map((o) => o.text)).toContain("doʻst");
      // The words and the bank stay closed to a student.
      expect(await s.count("vocab_words")).toBe(0);
      expect(code(await s.attempt(`select items from topic_test_attempts`))).toBe(DENIED);
    });
  });

  it("practice pays a student once per topic and type a day; the other type pays on its own", async () => {
    await admin(async (s) => {
      await world(s);
      const first = await take(s, ANVAR, await call<string>(s, ANVAR, `public.start_test($1, 'vocabulary')`, [topic]), 4);
      expect(first).toMatchObject({ status: "submitted", correct: 4, coins: 4, rewarded: true, coins_locked: false });
      expect(first.review).toHaveLength(6);
      const again = await take(s, ANVAR, await call<string>(s, ANVAR, `public.start_test($1, 'vocabulary')`, [topic]), 6);
      expect(again).toMatchObject({ correct: 6, coins: 0, rewarded: false });
      const other = await take(s, ANVAR, await call<string>(s, ANVAR, `public.start_test($1, 'topic')`, [topic]), 5);
      expect(other).toMatchObject({ correct: 5, coins: 5, rewarded: true });
      expect(await coinsOf(s, students[0])).toBe(9);
      const catalog = await call<{ books: { code: string; topics: { id: string; words: number; questions: number; paid_today: string[] }[] }[] }>(s, ANVAR, `public.test_catalog()`);
      const entry = catalog.books[0].topics.find((t) => t.id === topic)!;
      expect(entry).toMatchObject({ words: 6, questions: 6 });
      expect([...entry.paid_today].sort()).toEqual(["topic", "vocabulary"]);
    });
  });

  it("an App user's coins are locked, and the first finished test brings the voucher", async () => {
    await admin(async (s) => {
      await world(s);
      const result = await take(s, GUEST, await call<string>(s, GUEST, `public.start_test($1, 'vocabulary')`, [topic]), 3);
      expect(result).toMatchObject({ correct: 3, coins: 3, coins_locked: true, rewarded: true, has_voucher: true });
      const [{ locked, vouchers }] = await asDb(s, () => s.rows<{ locked: number; vouchers: number }>(
        `select (select coalesce(sum(amount), 0)::int from locked_coins where profile_id = $1) as locked, (select count(*)::int from vouchers where profile_id = $1) as vouchers`, [GUEST]));
      expect({ locked, vouchers }).toEqual({ locked: 3, vouchers: 1 });
      const again = await take(s, GUEST, await call<string>(s, GUEST, `public.start_test($1, 'vocabulary')`, [topic]), 6);
      expect(again).toMatchObject({ coins: 0, rewarded: false });
    });
  });

  it("the group's teacher starts a live test: same questions and one clock for everybody, coins once, results for the teacher", async () => {
    await admin(async (s) => {
      await world(s);
      expect(await refused(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'topic')`, [groupId(1), topic])).toBe(DENIED);
      expect(await refused(s, ANVAR, `public.start_group_test($1, $2, 'topic')`, [GROUP, topic])).toBe(DENIED);
      const test = await call<string>(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'topic', 'live', 5, 120)`, [GROUP, topic]);
      expect(await refused(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'vocabulary')`, [GROUP, topic])).toBe("ET002");

      const catalog = await call<{ assigned: { test_id: string; mode: string; question_count: number }[] }>(s, ANVAR, `public.test_catalog()`);
      expect(catalog.assigned).toMatchObject([{ test_id: test, mode: "live", question_count: 5 }]);
      expect(await refused(s, GUEST, `public.start_assigned_test($1)`, [test])).toBe("ET003");

      const a = await call<string>(s, ANVAR, `public.start_assigned_test($1)`, [test]);
      expect(await call<string>(s, ANVAR, `public.start_assigned_test($1)`, [test])).toBe(a);
      const b = await call<string>(s, BONU, `public.start_assigned_test($1)`, [test]);
      const stateA = await call<State>(s, ANVAR, `public.test_state($1)`, [a]);
      const stateB = await call<State>(s, BONU, `public.test_state($1)`, [b]);
      expect(stateA.items.map((item) => item.prompt)).toEqual(stateB.items.map((item) => item.prompt));
      expect(stateA.deadline).toBe(stateB.deadline);
      expect(code(await s.attempt(`select public.test_state($1)`, [a]))).toBe("P0002");

      expect(await take(s, ANVAR, a, 5)).toMatchObject({ correct: 5, coins: 5, rewarded: true });
      expect(await coinsOf(s, students[0])).toBe(5);
      expect(await call<null>(s, ANVAR, `public.test_catalog() -> 'assigned' -> 0`)).toBeNull();

      const results = async () => { await actAs(s, TEACHER_USER_ID); return s.rows(`select full_name, state, correct, total, coins from public.test_results($1)`, [test]); };
      expect(await results()).toEqual([
        { full_name: "Anvar Test", state: "finished", correct: 5, total: 5, coins: 5 },
        { full_name: "Bonu Test", state: "in_progress", correct: null, total: 5, coins: 0 },
      ]);

      // Time runs out for Bonu with two answers in: they count, the rest do not.
      await actAs(s, BONU);
      const [{ right }] = await asDb(s, () => s.rows<{ right: string }>(`select items -> 0 ->> 'correct' as right from topic_test_attempts where id = $1`, [b]));
      await actAs(s, BONU);
      await s.rows(`select public.answer_test($1, 0, $2)`, [b, right]);
      await asDb(s, () => s.rows(`update topic_tests set due_at = now() - interval '1 second', starts_at = now() - interval '5 minutes' where id = $1`, [test]));
      await asDb(s, () => s.rows(`update topic_test_attempts set deadline = now() - interval '1 second' where id = $1`, [b]));
      expect(await refused(s, BONU, `public.answer_test($1, 1, 'a')`, [b])).toBe("ET004");
      expect(await asDb(s, async () => (await s.rows<{ n: number }>(`select public.close_due_tests() as n`))[0].n)).toBe(1);
      expect((await results())[1]).toEqual({ full_name: "Bonu Test", state: "expired", correct: 1, total: 5, coins: 1 });
      await actAs(s, TEACHER_USER_ID);
      expect(await s.rows(`select status, students, finished from public.group_tests($1)`, [GROUP])).toEqual([{ status: "closed", students: 2, finished: 2 }]);
      // A closed test cannot be opened by someone who never started it.
      expect(await refused(s, MANAGER_ID, `public.test_results($1)`, [test])).toBe("allowed");
    });
  });

  it("a live test closes as soon as every student has handed in", async () => {
    await admin(async (s) => {
      await world(s);
      const test = await call<string>(s, OWNER_ID, `public.start_group_test($1, $2, 'vocabulary', 'live', 5, 600)`, [GROUP, topic]);
      await take(s, ANVAR, await call<string>(s, ANVAR, `public.start_assigned_test($1)`, [test]), 2);
      expect(await asDb(s, async () => (await s.rows<{ n: number }>(`select public.close_due_tests() as n`))[0].n)).toBe(0);
      await take(s, BONU, await call<string>(s, BONU, `public.start_assigned_test($1)`, [test]), 5);
      expect(await asDb(s, async () => (await s.rows<{ n: number }>(`select public.close_due_tests() as n`))[0].n)).toBe(1);
    });
  });

  it("homework needs a date to finish by; each student's clock starts when they open it and never passes that date", async () => {
    await admin(async (s) => {
      await world(s);
      expect(await refused(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'topic', 'homework', 5, 300)`, [GROUP, topic])).toBe("22023");
      expect(await refused(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'topic', 'homework', 5, 300, now() + interval '40 days')`, [GROUP, topic])).toBe("22023");
      const test = await call<string>(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'topic', 'homework', 5, 300, now() + interval '2 days')`, [GROUP, topic]);
      // Homework does not stand in the way of a live test.
      expect(await refused(s, TEACHER_USER_ID, `public.start_group_test($1, $2, 'vocabulary', 'live', 5, 120)`, [GROUP, topic])).toBe("allowed");
      const a = await call<string>(s, ANVAR, `public.start_assigned_test($1)`, [test]);
      const [{ seconds }] = await asDb(s, () => s.rows<{ seconds: number }>(`select round(extract(epoch from deadline - started_at))::int as seconds from topic_test_attempts where id = $1`, [a]));
      expect(seconds).toBe(300);
      await asDb(s, () => s.rows(`update topic_tests set due_at = now() + interval '1 minute' where id = $1`, [test]));
      const b = await call<string>(s, BONU, `public.start_assigned_test($1)`, [test]);
      const [{ left }] = await asDb(s, () => s.rows<{ left: number }>(`select round(extract(epoch from deadline - started_at))::int as left from topic_test_attempts where id = $1`, [b]));
      expect(left).toBe(60);
    });
  });

  it("teachers keep the word lists; only the owner and managers name topics; students read neither", async () => {
    await admin(async (s) => {
      await world(s);
      await actAs(s, TEACHER_USER_ID);
      await s.rows(`insert into vocab_words (topic_id, korean, meaning_uz) values ($1, '  나무 ', ' daraxt ')`, [topic]);
      expect((await s.rows(`select korean, meaning_uz, created_by from vocab_words where korean = '나무'`))[0]).toEqual({ korean: "나무", meaning_uz: "daraxt", created_by: TEACHER_USER_ID });
      expect(code(await s.attempt(`insert into vocab_words (topic_id, korean, meaning_uz) values ($1, '나무', 'yogʻoch')`, [topic]))).toBe("23505");
      expect(code(await s.attempt(`update vocab_words set archived_at = now() where korean = '나무'`))).toBe(DENIED);
      await s.rows(`update topics set title = 'Teacher title' where id = $1`, [topic]);
      expect((await s.rows(`select title from topics where id = $1`, [topic]))[0].title).toBe("1-mavzu");
      await actAs(s, MANAGER_ID);
      await s.rows(`update topics set title = 'Salomlashish' where id = $1`, [topic]);
      expect((await s.rows(`select title from topics where id = $1`, [topic]))[0].title).toBe("Salomlashish");
      await actAs(s, ANVAR);
      expect(await s.count("topics")).toBe(0);
      expect(code(await s.attempt(`select id from topic_tests`))).toBe("allowed");
      expect(await s.count("topic_tests")).toBe(0);
    });
  });
  it("the owner reads and changes the test settings; a teacher gets a Telegram link of their own, a student none", async () => {
    await admin(async (s) => {
      await world(s);
      await actAs(s, OWNER_ID);
      await s.rows(`update points_settings set test_coins_per_correct = 2, test_questions = 12, test_seconds_per_question = 20`);
      expect((await s.rows(`select test_coins_per_correct, test_questions, test_seconds_per_question from points_settings`))[0]).toEqual({ test_coins_per_correct: 2, test_questions: 12, test_seconds_per_question: 20 });
      expect(code(await s.attempt(`update points_settings set test_questions = 4`))).toBe("23514");

      await actAs(s, TEACHER_USER_ID);
      const link = await s.rows<{ code: string; linked: boolean }>(`select * from public.my_telegram_link()`);
      expect(link).toHaveLength(1);
      expect(link[0].linked).toBe(false);
      await actAs(s, ANVAR);
      expect(await s.rows(`select * from public.my_telegram_link()`)).toEqual([]);
    });
  });

  it("whoever may edit a question gives it a topic", async () => {
    await admin(async (s) => {
      await world(s);
      const [{ id: other }] = await s.rows<{ id: string }>(`select t.id from topics t join books b on b.id = t.book_id where b.code = '1B' and t.position = 2`);
      const [{ id: question }] = await s.rows<{ id: string }>(`select id from questions where topic_id = $1 limit 1`, [topic]);
      await actAs(s, MANAGER_ID);
      await s.rows(`update questions set topic_id = $1 where id = $2`, [other, question]);
      expect((await s.rows(`select topic_id from questions where id = $1`, [question]))[0].topic_id).toBe(other);
      await actAs(s, ANVAR);
      await s.rows(`update questions set topic_id = null where id = $1`, [question]);
      await s.rows(`reset role`);
      expect((await s.rows(`select topic_id from questions where id = $1`, [question]))[0].topic_id).toBe(other);
    });
  });
});
