#!/usr/bin/env node
// Loads the course content: a book's units as topics, each with its word
// list and its questions (for the topic test and the 1v1 game), and a mock
// exam for each review block of a book (listening, then reading).
//
//   node scripts/course-content.mjs
//
// It reads .env.local or .env:
//   SUPABASE_DB_URL             the database; without it the local stack of
//                               `npx supabase start` is used
//   NEXT_PUBLIC_SUPABASE_URL    } for the exams' pictures and recordings,
//   SUPABASE_SECRET_KEY         } which go to Storage. Without them no file
//                               is sent and no exam is published.
//
// Safe to run again: a topic is named as the book names it, a word or a
// question already there is brought up to date, and nothing is removed or
// archived. A question the owner archived stays archived.
//
// An exam waits until every one of its questions has its answer. Then it is
// saved as a draft, and brought up to date while it stays a draft. It is
// published once, when the recordings of all its listening questions are in
// supabase/content/exams/audio/ and have reached Storage; after that it is
// left as it is.
// The content is in supabase/content/.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

/**
 * How to reach the database. A password may hold characters an address
 * cannot (#, ?, /, [ and the like): psql takes such a string as it is, so
 * this does too, reading the password as everything up to the last @.
 */
export function connection(url) {
  try {
    return { config: { connectionString: url }, host: new URL(url).host };
  } catch {
    // Not an address as it stands: read below.
  }
  const parts = /^postgres(?:ql)?:\/\/([^:/@]+):(.*)@([^@/:?]+)(?::(\d+))?\/([^?]*)/.exec(url.trim());
  if (!parts) return { config: { connectionString: url }, host: null };
  const [, user, password, host, port, database] = parts;
  const plain = (value) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  return { config: { user: plain(user), password: plain(password), host, port: Number(port || 5432), database: plain(database) || "postgres" }, host };
}
const examDir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "content", "exams");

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

/** The exams of supabase/content/exams/, in the order of the books. */
export function readExams(dir = examDir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")));
}

/** An exam's questions that still have no answer. */
export function unanswered(exam) {
  return [...exam.listening, ...exam.reading].flatMap((passage) => passage.questions).filter((question) => !question.answer).length;
}

/** The files an exam needs in Storage: its pictures, and its recordings when `audio` says they are all there. */
export function examFiles(exam, audio) {
  const passages = [...exam.listening, ...exam.reading];
  const pictures = [
    ...passages.map((passage) => passage.image),
    ...passages.flatMap((passage) => passage.questions.flatMap((question) => question.options.map((option) => option.image))),
  ].filter(Boolean);
  return [...pictures.map((name) => ["media", name]), ...(audio ? exam.listening.map((passage) => ["audio", passage.audio]) : [])];
}

/** Whether the recording of every listening question of the exam is in `dir`/audio. */
export function hasAudio(exam, dir = examDir) {
  return exam.listening.every((passage) => existsSync(join(dir, "audio", passage.audio)));
}

function examOptions(exam, question) {
  return JSON.stringify(
    question.options.map((option, index) =>
      option.image ? { id: "abcd"[index], image_path: `${exam.id}/${option.image}` } : { id: "abcd"[index], text: option.text },
    ),
  );
}

/**
 * Saves one exam: "waiting" (answers missing), "added", "updated" (a draft
 * brought up to date) or "kept" (published or archived: left as it is).
 * With `audio` the listening passages point at their recordings.
 */
export async function loadExam(db, exam, { audio = false } = {}) {
  if (unanswered(exam) > 0) return "waiting";
  const found = await db.query(`select status, archived_at from public.exams where id = $1`, [exam.id]);
  if (found.rowCount > 0 && (found.rows[0].status !== "draft" || found.rows[0].archived_at)) return "kept";
  const fresh = found.rowCount === 0;
  if (fresh) {
    await db.query(`insert into public.exams (id, title, level, audio_max_plays) values ($1, $2, $3, 2)`, [exam.id, exam.title, exam.level]);
  }

  for (const [kind, position, seconds, passages] of [
    ["listening", 1, exam.listening_seconds, exam.listening],
    ["reading", 2, exam.reading_seconds, exam.reading],
  ]) {
    const count = passages.reduce((sum, passage) => sum + passage.questions.length, 0);
    const section = (
      await db.query(
        `insert into public.exam_sections (exam_id, kind, position, time_limit_sec, question_count) values ($1, $2, $3, $4, $5)
         on conflict (exam_id, kind) do update set question_count = excluded.question_count
         returning id`,
        [exam.id, kind, position, seconds, count],
      )
    ).rows[0].id;

    let place = 0;
    for (const [index, passage] of passages.entries()) {
      // What a recording says is kept as the passage's text: students see it only in the review.
      const values = [
        kind === "listening" ? "audio" : "text",
        (kind === "listening" ? passage.script : passage.text) ?? null,
        passage.image ? `${exam.id}/${passage.image}` : null,
        kind === "listening" && audio ? `${exam.id}/${passage.audio}` : null,
      ];
      const updated = await db.query(
        `update public.exam_passages set kind = $3, text = $4, image_path = $5, audio_path = coalesce($6, audio_path)
         where section_id = $1 and position = $2 returning id`,
        [section, index + 1, ...values],
      );
      const passageId =
        updated.rows[0]?.id ??
        (
          await db.query(
            `insert into public.exam_passages (exam_id, section_id, position, kind, text, image_path, audio_path)
             values ($1, $2, $3, $4, $5, $6, $7) returning id`,
            [exam.id, section, index + 1, ...values],
          )
        ).rows[0].id;

      for (const question of passage.questions) {
        place += 1;
        const row = [passageId, question.prompt, examOptions(exam, question), "abcd"[question.answer - 1]];
        const changed = await db.query(
          `update public.exam_questions set passage_id = $3, prompt = $4, options = $5::jsonb, correct_option_id = $6
           where section_id = $1 and position = $2`,
          [section, place, ...row],
        );
        if (changed.rowCount === 0) {
          await db.query(
            `insert into public.exam_questions (section_id, position, passage_id, prompt, options, correct_option_id)
             values ($1, $2, $3, $4, $5::jsonb, $6)`,
            [section, place, ...row],
          );
        }
      }
    }
  }
  return fresh ? "added" : "updated";
}

/** Sends the exam's files to the exam-media bucket, under the exam's own folder. */
async function sendFiles(apiUrl, secretKey, exam, files) {
  const types = { jpg: "image/jpeg", png: "image/png", mp3: "audio/mpeg", m4a: "audio/mp4" };
  for (const [folder, name] of files) {
    const response = await fetch(`${apiUrl}/storage/v1/object/exam-media/${exam.id}/${name}`, {
      method: "POST",
      headers: { apikey: secretKey, authorization: `Bearer ${secretKey}`, "content-type": types[name.split(".").pop()], "x-upsert": "true" },
      body: readFileSync(join(examDir, folder, name)),
    });
    if (!response.ok) throw new Error(`${name} was not saved: ${response.status} ${await response.text()}`);
  }
}

/**
 * Opens every file the exam's rows point at the way the app does: a signed
 * address, then the file itself. Returns how many recordings and pictures
 * opened; throws on the first that does not.
 */
async function openFiles(db, apiUrl, secretKey, exam) {
  const { rows } = await db.query(
    `select p.audio_path as path, 'audio' as kind from public.exam_passages p where p.exam_id = $1 and p.audio_path is not null
     union all
     select p.image_path, 'image' from public.exam_passages p where p.exam_id = $1 and p.image_path is not null
     union all
     select o ->> 'image_path', 'image' from public.exam_questions q join public.exam_sections s on s.id = q.section_id,
            jsonb_array_elements(q.options) o
     where s.exam_id = $1 and o ->> 'image_path' is not null`,
    [exam.id],
  );
  const opened = { audio: 0, image: 0 };
  const headers = { apikey: secretKey, authorization: `Bearer ${secretKey}`, "content-type": "application/json" };
  for (const { path, kind } of rows) {
    const signed = await fetch(`${apiUrl}/storage/v1/object/sign/exam-media/${path}`, { method: "POST", headers, body: JSON.stringify({ expiresIn: 60 }) });
    if (!signed.ok) throw new Error(`${path} cannot be opened: ${signed.status} ${await signed.text()}`);
    const file = await fetch(`${apiUrl}/storage/v1${(await signed.json()).signedURL}`);
    const type = file.headers.get("content-type") ?? "";
    const size = (await file.arrayBuffer()).byteLength;
    if (!file.ok || !type.startsWith(`${kind}/`) || size < 1000) throw new Error(`${path} cannot be opened: ${file.status}, ${type}, ${size} bytes`);
    opened[kind] += 1;
  }
  return opened;
}

// Run as a script, not when a test imports it.
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const target = connection(dbUrl);
  const db = new pg.Client(target.config);
  await db.connect();
  console.log(`Database: ${dbUrl === LOCAL_DB ? "the local stack" : (target.host ?? "set")}`);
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

    // ── Mock exams ──
    const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;
    const storage = Boolean(apiUrl && secretKey);
    if (!storage) console.log("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY is not set: no picture or recording is sent, and no exam is published");
    for (const exam of readExams()) {
      const missing = unanswered(exam);
      if (missing > 0) {
        console.log(`Exam "${exam.title}": waiting, ${missing} questions have no answer yet`);
        continue;
      }
      const audio = hasAudio(exam);
      await db.query("begin");
      let done;
      try {
        done = await loadExam(db, exam, { audio });
        await db.query("commit");
      } catch (error) {
        await db.query("rollback");
        throw error;
      }
      let state = done === "kept" ? "left as it is" : "a draft";
      if (done !== "kept" && storage) {
        await sendFiles(apiUrl, secretKey, exam, examFiles(exam, audio));
        if (audio) {
          await db.query(`update public.exams set status = 'published', published_at = now() where id = $1 and status = 'draft'`, [exam.id]);
          state = "published";
        } else {
          state = "a draft, waiting for its recordings";
        }
      }
      if (storage) {
        const opened = await openFiles(db, apiUrl, secretKey, exam);
        state += `; ${opened.audio} recordings and ${opened.image} pictures open`;
      }
      console.log(`Exam "${exam.title}": ${done}, ${state}`);
    }
  } finally {
    await db.end();
  }
}
