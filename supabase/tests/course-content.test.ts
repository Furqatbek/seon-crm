/**
 * The course content of supabase/content/ and its loader — docs/STUDENT_APP_SPEC.md
 * → "Rules → Topic tests". The first part reads the content only; the second
 * loads it into the database in a transaction that is rolled back.
 */
import { existsSync, readFileSync } from "node:fs";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { books, choices, connection, examFiles, hasAudio, loadBook, loadExam, readExams, unanswered } from "../../scripts/course-content.mjs";
import { DB_URL } from "./helpers";

type Topic = { position: number; title: string; words: string[][]; questions: [string, string[]][] };
type Book = { book: string; bank: { subject: string; level: string }; topics: Topic[] };
const all = books as Book[];
const topics = all.flatMap((book) => book.topics.map((topic) => ({ book: book.book, ...topic })));
type ExamQuestion = { number: number; prompt: string; options: { text?: string; image?: string }[]; answer: number | null };
type ExamPassage = { audio?: string; script?: string | null; text?: string | null; image?: string; questions: ExamQuestion[] };
type Exam = { id: string; book: string; review: number; title: string; level: string; listening: ExamPassage[]; reading: ExamPassage[] };
const exams = readExams() as Exam[];
const HANGUL = /[가-힣]/;
const CYRILLIC = /[Ѐ-ӿ]/;

describe("course content", () => {
  it.each([
    ["1A", 8],
    ["1B", 8],
    ["2A", 9],
    ["2B", 9],
  ])("has book %s with its %i units in order", (code, units) => {
    const book = all.find((b) => b.book === code)!;
    expect(book.topics.map((t) => t.position)).toEqual(Array.from({ length: units }, (_, i) => i + 1));
    expect(book.bank).toEqual({ subject: "TOPIK", level: "topik1" });
  });

  it.each(topics)("$book topic $position: words are complete and not repeated", (topic) => {
    expect(topic.title.length).toBeLessThanOrEqual(80);
    expect(topic.words.length).toBeGreaterThanOrEqual(10);
    const seen = new Set<string>();
    for (const word of topic.words) {
      expect(word, word[0]).toHaveLength(4);
      const [korean, uz, ru, en] = word;
      expect(korean, korean).toMatch(HANGUL);
      for (const text of word) expect(text.trim(), korean).toBe(text);
      for (const text of word) expect(text.length, korean).toBeGreaterThan(0);
      expect(uz, korean).not.toMatch(CYRILLIC);
      // ʻ (U+02BB) in oʻ and gʻ, ʼ (U+02BC) for the tutuq belgisi; never a typewriter or curly quote.
      expect(uz, korean).not.toMatch(/['`‘’]/);
      expect(en, korean).not.toMatch(CYRILLIC);
      expect(ru, korean).toMatch(CYRILLIC);
      const key = korean.toLowerCase();
      expect(seen.has(key), `${korean} twice`).toBe(false);
      seen.add(key);
    }
  });

  it.each(topics)("$book topic $position: questions have four different choices", (topic) => {
    expect(topic.questions.length).toBeGreaterThanOrEqual(10);
    const seen = new Set<string>();
    for (const [text, options] of topic.questions) {
      expect(text.length, text).toBeLessThanOrEqual(500);
      expect(text.trim(), text).toBe(text);
      expect(options, text).toHaveLength(4);
      expect(new Set(options.map((o) => o.trim())).size, text).toBe(4);
      for (const option of options) expect(option.length, text).toBeGreaterThan(0);
      expect(seen.has(text), `${text} twice`).toBe(false);
      seen.add(text);
    }
  });

  it("puts the right choice in a different place from question to question", () => {
    const made = [0, 1, 2, 3, 4].map((n) => choices(["right", "x", "y", "z"], n));
    expect(made.map((m) => m.correct)).toEqual(["a", "b", "c", "d", "a"]);
    for (const m of made) {
      const options = JSON.parse(m.options) as { id: string; text: string }[];
      expect(options.map((o) => o.id)).toEqual(["a", "b", "c", "d"]);
      expect(options.find((o) => o.id === m.correct)!.text).toBe("right");
    }
  });
});

describe.skipIf(!DB_URL)("course content in the database", () => {
  let db: pg.Client;
  beforeAll(async () => {
    db = new pg.Client({ connectionString: DB_URL });
    await db.connect();
  });
  afterAll(async () => {
    await db.end();
  });
  const one = async <T>(sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0] as T;

  it("clears what was there, loads the book, and changes nothing when run again", async () => {
    await db.query("begin");
    try {
      const book = all.find((b) => b.book === "1A")!;
      const topic1 = (await one<{ id: string }>(`select t.id from topics t join books b on b.id = t.book_id where b.code = '1A' and t.position = 1`)).id;
      await db.query(
        `insert into questions (subject, level, language, text, options, correct_option_id, difficulty, topic_id)
         values ('TOPIK', 'topik1', 'ko', 'An old question', '[{"id":"a","text":"1"},{"id":"b","text":"2"}]'::jsonb, 'a', 1, $1)`,
        [topic1],
      );
      await db.query(`insert into vocab_words (topic_id, korean, meaning_uz) values ($1, '옛날', 'qadim')`, [topic1]);

      await db.query(readFileSync("supabase/migrations/20261226100000_clear_generated_content.sql", "utf8"));
      expect((await one<{ n: number }>(`select count(*)::int n from questions where archived_at is null or is_active`)).n).toBe(0);
      expect((await one<{ n: number }>(`select count(*)::int n from vocab_words where archived_at is null`)).n).toBe(0);

      const first = await loadBook(db, book);
      const words = book.topics.reduce((sum, t) => sum + t.words.length, 0);
      const questions = book.topics.reduce((sum, t) => sum + t.questions.length, 0);
      expect(first).toEqual({ topics: 8, words, questions });

      const rows = (
        await db.query(
          `select t.position, t.title,
                  (select count(*)::int from vocab_words w where w.topic_id = t.id and w.archived_at is null) as words,
                  (select count(*)::int from questions q where q.topic_id = t.id and q.archived_at is null and q.is_active) as questions
           from topics t join books b on b.id = t.book_id where b.code = '1A' order by t.position`,
        )
      ).rows as { position: number; title: string; words: number; questions: number }[];
      expect(rows).toEqual(book.topics.map((t) => ({ position: t.position, title: t.title, words: t.words.length, questions: t.questions.length })));

      // Every question's right choice is one of its four, and the game's bank is the book's.
      const bad = await one<{ n: number }>(
        `select count(*)::int n from questions q where q.archived_at is null
           and (jsonb_array_length(q.options) <> 4 or not exists (select 1 from jsonb_array_elements(q.options) o where o->>'id' = q.correct_option_id))`,
      );
      expect(bad.n).toBe(0);
      expect((await one<{ n: number }>(`select count(*)::int n from questions where archived_at is null and subject = 'TOPIK' and level = 'topik1'`)).n).toBe(questions);

      // A second book adds its own topics, words and questions beside the first.
      const next = all.find((b) => b.book === "1B")!;
      const nextWords = next.topics.reduce((sum, t) => sum + t.words.length, 0);
      const nextQuestions = next.topics.reduce((sum, t) => sum + t.questions.length, 0);
      expect(await loadBook(db, next)).toEqual({ topics: 8, words: nextWords, questions: nextQuestions });
      expect(await loadBook(db, next)).toEqual({ topics: 8, words: 0, questions: 0 });
      await db.query(`update questions q set archived_at = now(), is_active = false from topics t join books b on b.id = t.book_id where q.topic_id = t.id and b.code = '1B'`);
      await db.query(`update vocab_words w set archived_at = now() from topics t join books b on b.id = t.book_id where w.topic_id = t.id and b.code = '1B'`);

      // The owner archives one; a second run leaves it archived and adds nothing.
      const gone = book.topics[0].questions[0][0];
      await db.query(`update questions set archived_at = now(), is_active = false where topic_id = $1 and text = $2`, [topic1, gone]);
      expect(await loadBook(db, book)).toEqual({ topics: 8, words: 0, questions: 0 });
      expect((await one<{ n: number }>(`select count(*)::int n from questions where archived_at is null`)).n).toBe(questions - 1);
      expect((await one<{ n: number }>(`select count(*)::int n from vocab_words where archived_at is null`)).n).toBe(words);
    } finally {
      await db.query("rollback");
    }
  });
});

describe("mock exams of the review blocks", () => {
  const count = (passages: ExamPassage[]) => passages.reduce((sum, passage) => sum + passage.questions.length, 0);

  it("has one exam for each review block of each book", () => {
    expect(exams.map((exam) => `${exam.book}-${exam.review}`)).toEqual([
      ...["1A-1", "1A-2", "1A-3", "1A-4"],
      ...["1B-5", "1B-6", "1B-7", "1B-8"],
      ...["2A-1", "2A-2", "2A-3"],
      ...["2B-4", "2B-5", "2B-6"],
    ]);
    expect(new Set(exams.map((exam) => exam.id)).size).toBe(exams.length);
    expect(new Set(exams.map((exam) => exam.title)).size).toBe(exams.length);
  });

  it.each(exams.map((exam) => [exam.title, exam] as const))("%s: questions fit the exam tables", (_title, exam) => {
    expect(exam.level).toBe("topik1");
    expect(exam.title.length).toBeLessThanOrEqual(120);
    expect(count(exam.listening)).toBe(15);
    expect(count(exam.reading)).toBeGreaterThanOrEqual(14);
    expect(new Set(exam.listening.map((passage) => passage.audio)).size).toBe(exam.listening.length);
    for (const passage of exam.reading) {
      expect(Boolean(passage.text?.trim()) || Boolean(passage.image)).toBe(true);
      expect((passage.text ?? "").length).toBeLessThanOrEqual(6000);
    }
    for (const question of [...exam.listening, ...exam.reading].flatMap((passage) => passage.questions)) {
      expect(question.prompt.trim()).not.toBe("");
      expect(question.prompt.length).toBeLessThanOrEqual(1000);
      expect(question.options).toHaveLength(4);
      for (const option of question.options) expect(Boolean(option.text?.trim()) || Boolean(option.image)).toBe(true);
      const texts = question.options.map((option) => option.text ?? option.image);
      expect(new Set(texts).size).toBe(4);
      if (question.answer !== null) expect([1, 2, 3, 4]).toContain(question.answer);
    }
    // Every reading question has its answer; the listening ones have all or none.
    expect(exam.reading.flatMap((passage) => passage.questions).every((question) => question.answer !== null)).toBe(true);
    expect([0, 15]).toContain(unanswered(exam));
    for (const [folder, name] of examFiles(exam, hasAudio(exam))) expect(existsSync(`supabase/content/exams/${folder}/${name}`)).toBe(true);
  });

  describe.skipIf(!DB_URL)("in the database", () => {
    let db: pg.Client;
    beforeAll(async () => {
      db = new pg.Client({ connectionString: DB_URL });
      await db.connect();
    });
    afterAll(async () => {
      await db.end();
    });
    const one = async <T>(sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows[0] as T;

    it("waits for answers, saves a draft, brings it up to date, and leaves a published exam alone", async () => {
      await db.query("begin");
      try {
        const waiting = exams.find((exam) => unanswered(exam) > 0);
        if (waiting) {
          expect(await loadExam(db, waiting)).toBe("waiting");
          expect((await one<{ n: number }>(`select count(*)::int n from exams where id = $1`, [waiting.id])).n).toBe(0);
        }

        const exam = exams.find((e) => unanswered(e) === 0)!;
        expect(await loadExam(db, exam)).toBe("added");
        const saved = async () =>
          one<{ status: string; listening: number; reading: number; passages: number; audio: number; bad: number }>(
            `select e.status,
                    (select count(*)::int from exam_questions q join exam_sections s on s.id = q.section_id where s.exam_id = e.id and s.kind = 'listening') as listening,
                    (select count(*)::int from exam_questions q join exam_sections s on s.id = q.section_id where s.exam_id = e.id and s.kind = 'reading') as reading,
                    (select count(*)::int from exam_passages p where p.exam_id = e.id) as passages,
                    (select count(*)::int from exam_passages p where p.exam_id = e.id and p.audio_path is not null) as audio,
                    (select count(*)::int from exam_questions q join exam_sections s on s.id = q.section_id
                      where s.exam_id = e.id and (q.passage_id is null or q.position > s.question_count)) as bad
             from exams e where e.id = $1`,
            [exam.id],
          );
        const draft = { status: "draft", listening: 15, reading: count(exam.reading), passages: exam.listening.length + exam.reading.length, audio: 0, bad: 0 };
        expect(await saved()).toEqual(draft);

        // The right choice of the first listening question is the book's.
        const first = await one<{ correct_option_id: string; prompt: string }>(
          `select q.correct_option_id, q.prompt from exam_questions q join exam_sections s on s.id = q.section_id
           where s.exam_id = $1 and s.kind = 'listening' and q.position = 1`,
          [exam.id],
        );
        expect(first).toEqual({ correct_option_id: "abcd"[exam.listening[0].questions[0].answer! - 1], prompt: exam.listening[0].questions[0].prompt });

        // A second run changes a draft back to the content and adds nothing.
        await db.query(
          `update exam_questions q set prompt = 'changed' from exam_sections s where s.id = q.section_id and s.exam_id = $1 and s.kind = 'listening' and q.position = 1`,
          [exam.id],
        );
        expect(await loadExam(db, exam)).toBe("updated");
        expect(await saved()).toEqual(draft);
        expect(
          (await one<{ prompt: string }>(
            `select q.prompt from exam_questions q join exam_sections s on s.id = q.section_id where s.exam_id = $1 and s.kind = 'listening' and q.position = 1`,
            [exam.id],
          )).prompt,
        ).toBe(first.prompt);

        // With its recordings every listening passage points at its file, in the exam's own folder.
        expect(await loadExam(db, exam, { audio: true })).toBe("updated");
        expect((await saved()).audio).toBe(exam.listening.length);
        expect(
          (await one<{ n: number }>(`select count(*)::int n from exam_passages where exam_id = $1 and audio_path is not null and audio_path not like $2`, [exam.id, `${exam.id}/%`])).n,
        ).toBe(0);
        // A later run without them keeps the files it has.
        expect(await loadExam(db, exam)).toBe("updated");
        expect((await saved()).audio).toBe(exam.listening.length);

        // Published: left as it is.
        await db.query(`update exams set status = 'published', published_at = now() where id = $1`, [exam.id]);
        expect(await loadExam(db, exam)).toBe("kept");
      } finally {
        await db.query("rollback");
      }
    });
  });
});

describe("the database address", () => {
  it("is used as it is when it is a proper address", () => {
    const url = "postgresql://postgres.abc:secret1@aws-0-x.pooler.supabase.com:5432/postgres";
    expect(connection(url)).toEqual({ config: { connectionString: url }, host: "aws-0-x.pooler.supabase.com:5432" });
  });

  it("is read by hand when the password holds what an address cannot", () => {
    expect(connection("postgresql://postgres.abc:a[b]#c@d/e?f@aws-0-x.pooler.supabase.com:5432/postgres")).toEqual({
      config: { user: "postgres.abc", password: "a[b]#c@d/e?f", host: "aws-0-x.pooler.supabase.com", port: 5432, database: "postgres" },
      host: "aws-0-x.pooler.supabase.com",
    });
  });
});
