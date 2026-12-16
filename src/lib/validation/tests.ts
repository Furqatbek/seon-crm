import { z } from "zod";

import { HOMEWORK_MAX_DAYS, KOREAN_MAX, MEANING_MAX, PASTE_MAX_WORDS, TEST_KINDS, TEST_MINUTES, TEST_MODES, TEST_QUESTIONS } from "@/lib/domain/tests";

// Topic tests in the CRM — docs/STUDENT_APP_SPEC.md → "CRM changes".

export type TestErrorKey =
  | "generic"
  | "notAllowed"
  | "notFound"
  | "titleRequired"
  | "tooLong"
  | "koreanRequired"
  | "meaningRequired"
  | "wordExists"
  | "nothingToAdd"
  | "tooManyWords"
  | "topicRequired"
  | "tooLittleMaterial"
  | "alreadyRunning"
  | "questionsInvalid"
  | "minutesInvalid"
  | "dueRequired"
  | "dueInvalid";

export type TestResult<T = undefined> = (T extends undefined ? { ok: true } : { ok: true; data: T }) | { ok: false; error: TestErrorKey };

export const topicSchema = z.object({ id: z.uuid(), title: z.string().trim().min(1, "titleRequired").max(80, "tooLong") });
export type TopicInput = z.input<typeof topicSchema>;

const meaning = z.string().trim().max(MEANING_MAX, "tooLong");

export const wordSchema = z.object({
  id: z.uuid().optional(),
  topic_id: z.uuid(),
  korean: z.string().trim().min(1, "koreanRequired").max(KOREAN_MAX, "tooLong"),
  meaning_uz: meaning.min(1, "meaningRequired"),
  meaning_ru: meaning,
  meaning_en: meaning,
});
export type WordInput = z.input<typeof wordSchema>;

export const pasteSchema = z.object({ topic_id: z.uuid(), text: z.string().max(PASTE_MAX_WORDS * 400, "tooManyWords") });

const whole = (range: { min: number; max: number }, message: TestErrorKey) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, message)
    .transform(Number)
    .refine((value) => value >= range.min && value <= range.max, message);

/** The teacher's Start test sheet. `due` is a local Tashkent date and time, for homework only. */
export const startTestSchema = z
  .object({
    group_id: z.uuid(),
    topic_id: z.uuid("topicRequired"),
    kind: z.enum(TEST_KINDS),
    mode: z.enum(TEST_MODES),
    questions: whole(TEST_QUESTIONS, "questionsInvalid"),
    minutes: whole(TEST_MINUTES, "minutesInvalid"),
    due: z.string().trim(),
  })
  .superRefine((value, ctx) => {
    if (value.mode !== "homework") return;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value.due)) return void ctx.addIssue({ code: "custom", path: ["due"], message: "dueRequired" });
    const due = new Date(`${value.due}:00+05:00`).getTime();
    if (Number.isNaN(due) || due < Date.now() + 10 * 60_000 || due > Date.now() + HOMEWORK_MAX_DAYS * 86_400_000) ctx.addIssue({ code: "custom", path: ["due"], message: "dueInvalid" });
  });
export type StartTestInput = z.input<typeof startTestSchema>;
export type StartTestValues = z.output<typeof startTestSchema>;
