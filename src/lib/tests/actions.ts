"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getSignedInUser } from "@/lib/auth";
import {
  PASTE_MAX_WORDS,
  readWordLines,
  type PasteError,
} from "@/lib/domain/tests";
import { createClient } from "@/lib/supabase/server";
import {
  pasteSchema,
  startTestSchema,
  topicSchema,
  wordSchema,
  type TestErrorKey,
  type TestResult,
} from "@/lib/validation/tests";

import { getTestResults, type TestResultRow } from "./queries";

// Topics, word lists and group tests. Everything is written as the signed-in
// user: Row Level Security and the database functions decide who may.

type Role = "owner" | "manager" | "teacher";

async function session(...roles: Role[]) {
  const [user, supabase] = await Promise.all([
    getSignedInUser(),
    createClient(),
  ]);
  return user && supabase && (roles as string[]).includes(user.role)
    ? { user, supabase }
    : null;
}

const ERRORS: Record<string, TestErrorKey> = {
  "42501": "notAllowed",
  "23505": "wordExists",
  P0002: "notFound",
  ET001: "tooLittleMaterial",
  ET002: "alreadyRunning",
};
const failure = (error: {
  code?: string;
}): { ok: false; error: TestErrorKey } => ({
  ok: false,
  error: ERRORS[error.code ?? ""] ?? "generic",
});
const invalid = (error: z.ZodError): { ok: false; error: TestErrorKey } => ({
  ok: false,
  error: (error.issues[0]?.message as TestErrorKey) ?? "generic",
});

/** The owner and managers name a topic. */
export async function renameTopic(input: unknown): Promise<TestResult> {
  const parsed = topicSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await session("owner", "manager");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase
    .from("topics")
    .update({ title: parsed.data.title })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "notFound" };
  refresh();
  return { ok: true };
}

/** Add or change one word of a topic's list. */
export async function saveWord(input: unknown): Promise<TestResult> {
  const parsed = wordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { id, meaning_ru, meaning_en, ...rest } = parsed.data;
  const values = {
    ...rest,
    meaning_ru: meaning_ru || null,
    meaning_en: meaning_en || null,
  };
  if (id) {
    const { data, error } = await ctx.supabase
      .from("vocab_words")
      .update(values)
      .eq("id", id)
      .is("archived_at", null)
      .select("id");
    if (error) return failure(error);
    if (data.length === 0) return { ok: false, error: "notFound" };
  } else {
    const { error } = await ctx.supabase.from("vocab_words").insert(values);
    if (error) return failure(error);
  }
  refresh();
  return { ok: true };
}

export type PasteReport = {
  added: number;
  skipped: number;
  errors: Array<{ line: number; error: PasteError }>;
};

/** Many words at once, one a line. Words the topic already has are skipped. */
export async function pasteWords(
  input: unknown,
): Promise<TestResult<PasteReport>> {
  const parsed = pasteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { words, errors } = readWordLines(parsed.data.text);
  if (words.length > PASTE_MAX_WORDS)
    return { ok: false, error: "tooManyWords" };
  if (words.length === 0 && errors.length === 0)
    return { ok: false, error: "nothingToAdd" };

  const existing = await ctx.supabase
    .from("vocab_words")
    .select("korean")
    .eq("topic_id", parsed.data.topic_id)
    .is("archived_at", null)
    .limit(2000);
  if (existing.error) return failure(existing.error);
  const have = new Set(
    existing.data.map((row) => row.korean.trim().toLowerCase()),
  );
  const fresh = words.filter((word) => !have.has(word.korean.toLowerCase()));
  if (fresh.length > 0) {
    const { error } = await ctx.supabase
      .from("vocab_words")
      .insert(
        fresh.map((word) => ({ ...word, topic_id: parsed.data.topic_id })),
      );
    if (error) return failure(error);
  }
  refresh();
  return {
    ok: true,
    data: { added: fresh.length, skipped: words.length - fresh.length, errors },
  };
}

/** On or off: an off word is not drawn into tests. */
export async function setWordActive(input: unknown): Promise<TestResult> {
  const parsed = z
    .object({ id: z.uuid(), active: z.boolean() })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "notFound" };
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase
    .from("vocab_words")
    .update({ is_active: parsed.data.active })
    .eq("id", parsed.data.id)
    .is("archived_at", null)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "notFound" };
  refresh();
  return { ok: true };
}

/** Out of the list for good; tests already taken keep it. Owner only. */
export async function archiveWord(input: unknown): Promise<TestResult> {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { ok: false, error: "notFound" };
  const ctx = await session("owner");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase
    .from("vocab_words")
    .update({ archived_at: new Date().toISOString(), is_active: false })
    .eq("id", id.data)
    .is("archived_at", null)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "notFound" };
  refresh();
  return { ok: true };
}

/** The topic a question belongs to, or none. Whoever may edit the question. */
export async function setQuestionTopic(input: unknown): Promise<TestResult> {
  const parsed = z
    .object({ id: z.uuid(), topic_id: z.uuid().nullable() })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "notFound" };
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase
    .from("questions")
    .update({ topic_id: parsed.data.topic_id })
    .eq("id", parsed.data.id)
    .is("archived_at", null)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "notFound" };
  refresh();
  return { ok: true };
}

/** A test for a group: live from this moment, or homework with a date to finish by. */
export async function startGroupTest(input: unknown): Promise<TestResult> {
  const parsed = startTestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { group_id, topic_id, kind, mode, questions, minutes, due } =
    parsed.data;
  const { error } = await ctx.supabase.rpc("start_group_test", {
    p_group_id: group_id,
    p_topic_id: topic_id,
    p_kind: kind,
    p_mode: mode,
    p_question_count: questions,
    p_time_limit_sec: minutes * 60,
    // Typed as Tashkent time.
    ...(mode === "homework"
      ? { p_due_at: new Date(`${due}:00+05:00`).toISOString() }
      : {}),
  });
  if (error) return failure(error);
  refresh();
  return { ok: true };
}

/** One test's results, for the sheet that opens from the list. */
export async function loadTestResults(
  input: unknown,
): Promise<TestResult<TestResultRow[]>> {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { ok: false, error: "notFound" };
  const ctx = await session("owner", "manager", "teacher");
  if (!ctx) return { ok: false, error: "notAllowed" };
  const rows = await getTestResults(id.data);
  return rows ? { ok: true, data: rows } : { ok: false, error: "notFound" };
}
