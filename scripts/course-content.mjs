#!/usr/bin/env node
// Loads the course content: a book's units as topics, each with its word
// list and its questions (for the topic test and the 1v1 game).
//
//   node scripts/course-content.mjs
//
// It reads .env.local or .env:
//   SUPABASE_DB_URL   the database; without it the local stack of
//                     `npx supabase start` is used
//
// Safe to run again: a topic is named as the book names it, a word or a
// question already there is brought up to date, and nothing is removed or
// archived. A question the owner archived stays archived.
// The content is in supabase/content/.

import { existsSync } from "node:fs";

import pg from "pg";

import * as book1a from "../supabase/content/book-1a.mjs";
import * as book1b from "../supabase/content/book-1b.mjs";
import * as book2a from "../supabase/content/book-2a.mjs";
import * as book2b from "../supabase/content/book-2b.mjs";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const LOCAL_DB = "postgresql://postgres:postgres@localhost:54322/postgres";
const dbUrl = process.env.SUPABASE_DB_URL || LOCAL_DB;

/** The choices with ids a–d; the right one (first in the content) moved to place `n`. */
export function choices(options, n) {
  const place = n % options.length;
  const order = [...options.slice(1)];
  order.splice(place, 0, options[0]);
  return {
    options: JSON.stringify(order.map((text, index) => ({ id: "abcd"[index], text }))),
    correct: "abcd"[place],
  };
}

/** Loads one book. Returns what it did. */
export async function loadBook(db, content) {
  const done = { topics: 0, words: 0, questions: 0 };
  const found = await db.query(`select id from public.books where code = $1`, [content.book]);
  if (found.rowCount === 0) throw new Error(`There is no book ${content.book}`);
  const bookId = found.rows[0].id;

  for (const topic of content.topics) {
    const { rows } = await db.query(
      `insert into public.topics (book_id, position, title) values ($1, $2, $3)
       on conflict (book_id, position) do update set title = excluded.title, is_active = true
       returning id`,
      [bookId, topic.position, topic.title],
    );
    const topicId = rows[0].id;
    done.topics += 1;

    for (const [korean, uz, ru, en] of topic.words) {
      const updated = await db.query(
        `update public.vocab_words set meaning_uz = $3, meaning_ru = $4, meaning_en = $5
         where topic_id = $1 and lower(btrim(korean)) = lower(btrim($2)) and archived_at is null`,
        [topicId, korean, uz, ru, en],
      );
      if (updated.rowCount === 0) {
        await db.query(`insert into public.vocab_words (topic_id, korean, meaning_uz, meaning_ru, meaning_en) values ($1, $2, $3, $4, $5)`, [
          topicId,
          korean,
          uz,
          ru,
          en,
        ]);
        done.words += 1;
      }
    }

    for (const [index, [text, options]] of topic.questions.entries()) {
      const { options: json, correct } = choices(options, index);
      // Its own earlier copy, archived or not: one the owner archived is not brought back.
      const updated = await db.query(
        `update public.questions set options = $3::jsonb, correct_option_id = $4, subject = $5, level = $6
         where topic_id = $1 and text = $2`,
        [topicId, text, json, correct, content.bank.subject, content.bank.level],
      );
      if (updated.rowCount === 0) {
        await db.query(
          `insert into public.questions (subject, level, language, text, options, correct_option_id, difficulty, topic_id)
           values ($1, $2, 'ko', $3, $4::jsonb, $5, 1, $6)`,
          [content.bank.subject, content.bank.level, text, json, correct, topicId],
        );
        done.questions += 1;
      }
    }
  }
  return done;
}

export const books = [book1a, book1b, book2a, book2b];

// Run as a script, not when a test imports it.
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const db = new pg.Client({ connectionString: dbUrl });
  await db.connect();
  console.log(`Database: ${dbUrl === LOCAL_DB ? "the local stack" : new URL(dbUrl).host}`);
  try {
    for (const content of books) {
      await db.query("begin");
      try {
        const done = await loadBook(db, content);
        await db.query("commit");
        const words = content.topics.reduce((sum, topic) => sum + topic.words.length, 0);
        const questions = content.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
        console.log(
          `Book ${content.book}: ${done.topics} topics; words: ${done.words} added, ${words - done.words} were already there; ` +
            `questions: ${done.questions} added, ${questions - done.questions} were already there`,
        );
      } catch (error) {
        await db.query("rollback");
        throw error;
      }
    }
  } finally {
    await db.end();
  }
}
