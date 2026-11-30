#!/usr/bin/env node
// Loads demo content for testing: 72 questions for the 1v1 game (TOPIK I and
// TOPIK II) and two short published mock exams with listening audio.
//
//   node scripts/demo-content.mjs
//
// It reads .env.local or .env:
//   SUPABASE_DB_URL             the database; without it the local stack of
//                               `npx supabase start` is used
//   NEXT_PUBLIC_SUPABASE_URL    } for the audio files, which go to Storage.
//   SUPABASE_SECRET_KEY         } Without them the exams stay drafts.
//
// Safe to run again: a question already there (same bank and text) and an
// exam already there are left as they are; missing audio is sent again.
// The content is in supabase/demo/content.mjs; the recordings are a
// synthesized voice, good enough to test with.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";
import pg from "pg";

import { exams, topik1Questions, topik2Questions } from "../supabase/demo/content.mjs";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const LOCAL_DB = "postgresql://postgres:postgres@localhost:54322/postgres";
const dbUrl = process.env.SUPABASE_DB_URL || LOCAL_DB;
const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const audioDir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "demo", "audio");

/** The choices with ids a–d; the right one (first in the content) moved to place `n`. */
function choices(options, n) {
  const place = n % options.length;
  const order = [...options.slice(1)];
  order.splice(place, 0, options[0]);
  return {
    options: JSON.stringify(order.map((text, index) => ({ id: "abcd"[index], text }))),
    correct: "abcd"[place],
  };
}

const db = new pg.Client({ connectionString: dbUrl });
await db.connect();
console.log(`Database: ${dbUrl === LOCAL_DB ? "the local stack" : new URL(dbUrl).host}`);

try {
  // ── Questions for the game ──
  let added = 0;
  for (const [level, list] of [
    ["topik1", topik1Questions],
    ["topik2", topik2Questions],
  ]) {
    for (const [index, [text, options]] of list.entries()) {
      const { options: json, correct } = choices(options, index);
      const result = await db.query(
        `insert into public.questions (subject, level, language, text, options, correct_option_id)
         select 'TOPIK', $1, 'ko', $2, $3::jsonb, $4
         where not exists (select 1 from public.questions q where q.subject = 'TOPIK' and q.level = $1 and q.text = $2)`,
        [level, text, json, correct],
      );
      added += result.rowCount;
    }
  }
  console.log(`Questions: ${added} added, ${topik1Questions.length + topik2Questions.length - added} were already there`);

  // ── Mock exams ──
  const storage = apiUrl && secretKey ? createClient(apiUrl, secretKey, { auth: { persistSession: false } }).storage.from("exam-media") : null;
  if (!storage) console.log("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY is not set: exams are saved as drafts, without audio");

  for (const exam of exams) {
    const existing = await db.query(`select status from public.exams where id = $1`, [exam.id]);
    if (existing.rowCount === 0) {
      await db.query("begin");
      try {
        await db.query(`insert into public.exams (id, title, level, audio_max_plays, level_thresholds) values ($1, $2, $3, 2, $4::jsonb)`, [
          exam.id,
          exam.title,
          exam.level,
          JSON.stringify(exam.thresholds),
        ]);
        const section = async (kind, position, seconds, count) =>
          (
            await db.query(
              `insert into public.exam_sections (exam_id, kind, position, time_limit_sec, question_count) values ($1, $2, $3, $4, $5) returning id`,
              [exam.id, kind, position, seconds, count],
            )
          ).rows[0].id;
        const listening = await section("listening", 1, exam.listeningSeconds, exam.listening.length);
        const reading = await section("reading", 2, exam.readingSeconds, exam.reading.length);
        const question = (sectionId, passageId, position, item) => {
          const { options, correct } = choices(item.options, position);
          return db.query(
            `insert into public.exam_questions (section_id, passage_id, position, prompt, options, correct_option_id) values ($1, $2, $3, $4, $5::jsonb, $6)`,
            [sectionId, passageId, position, item.prompt, options, correct],
          );
        };

        // Listening: each question has its own recording; the words stay as its transcript.
        for (const [index, item] of exam.listening.entries()) {
          const passage = await db.query(
            `insert into public.exam_passages (exam_id, section_id, kind, text, audio_path, position) values ($1, $2, 'audio', $3, $4, $5) returning id`,
            [exam.id, listening, item.script.join("\n"), `${exam.id}/${item.audio}`, index + 1],
          );
          await question(listening, passage.rows[0].id, index + 1, item);
        }
        // Reading: questions about the same text share its passage.
        const passageIds = new Map();
        for (const [index, item] of exam.reading.entries()) {
          let passageId = null;
          if (item.passage) {
            if (!passageIds.has(item.passage)) {
              const passage = await db.query(
                `insert into public.exam_passages (exam_id, section_id, kind, text, position) values ($1, $2, 'text', $3, $4) returning id`,
                [exam.id, reading, exam.passages[item.passage], passageIds.size + 1],
              );
              passageIds.set(item.passage, passage.rows[0].id);
            }
            passageId = passageIds.get(item.passage);
          }
          await question(reading, passageId, index + 1, item);
        }
        await db.query("commit");
      } catch (error) {
        await db.query("rollback");
        throw error;
      }
    }

    let published = existing.rows[0]?.status === "published";
    if (storage) {
      for (const item of exam.listening) {
        const { error } = await storage.upload(`${exam.id}/${item.audio}`, readFileSync(join(audioDir, item.audio)), {
          contentType: "audio/mpeg",
          upsert: true,
        });
        if (error) throw new Error(`Audio ${item.audio} was not saved: ${error.message}`);
      }
      if (!published) {
        await db.query(`update public.exams set status = 'published', published_at = now() where id = $1 and status = 'draft'`, [exam.id]);
        published = true;
      }
    }
    console.log(`Exam "${exam.title}": ${existing.rowCount === 0 ? "added" : "was already there"}, ${published ? "published" : "a draft (no audio yet)"}`);
  }
} finally {
  await db.end();
}
