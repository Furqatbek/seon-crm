/**
 * The course content of supabase/content/ and its loader — docs/STUDENT_APP_SPEC.md
 * → "Rules → Topic tests". The first part reads the content only; the second
 * loads it into the database in a transaction that is rolled back.
 */
import { readFileSync } from "node:fs";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { books, choices, loadBook } from "../../scripts/course-content.mjs";
import { DB_URL } from "./helpers";

type Topic = { position: number; title: string; words: string[][]; questions: [string, string[]][] };
type Book = { book: string; bank: { subject: string; level: string }; topics: Topic[] };
const all = books as Book[];
const topics = all.flatMap((book) => book.topics.map((topic) => ({ book: book.book, ...topic })));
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
