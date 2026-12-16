// Topic tests — docs/STUDENT_APP_SPEC.md → "Rules → Topic tests".
// What the CRM works out itself: how a topic is written, and reading a pasted
// word list. Tests, answers and coins are the database's.

export const TEST_KINDS = ["topic", "vocabulary"] as const;
export type TestKind = (typeof TEST_KINDS)[number];
export const TEST_MODES = ["live", "homework"] as const;
export type TestMode = (typeof TEST_MODES)[number];

/** A topic needs this many active questions (or words) before its test opens — public.test_min_material(). */
export const TEST_MIN_MATERIAL = 5;
export const TEST_QUESTIONS = { min: 5, max: 50 } as const;
export const TEST_MINUTES = { min: 1, max: 120 } as const;
/** Homework is due at least 10 minutes and at most 31 days from now. */
export const HOMEWORK_MAX_DAYS = 31;

export const KOREAN_MAX = 80;
export const MEANING_MAX = 120;
export const PASTE_MAX_WORDS = 300;

/** "1A-3": how a topic is written in an import file. */
export const topicCode = (book: string, position: number) => `${book}-${position}`;
/** "1A · Greetings": how a topic is shown. */
export const topicLabel = (book: string, title: string) => `${book} · ${title}`;

export type PastedWord = { korean: string; meaning_uz: string; meaning_ru: string | null; meaning_en: string | null };
export type PasteError = "tooFewParts" | "tooLong" | "repeated";

/**
 * A pasted word list: one word a line, the parts separated by a tab, a
 * semicolon or " - " — Korean, Uzbek, then Russian and English when there
 * are any. Pasting from Excel gives tabs. Blank lines are skipped.
 */
export function readWordLines(text: string): { words: PastedWord[]; errors: Array<{ line: number; error: PasteError }> } {
  const words: PastedWord[] = [];
  const errors: Array<{ line: number; error: PasteError }> = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === "") return;
    const separator = raw.includes("\t") ? "\t" : raw.includes(";") ? ";" : / [-–—] /;
    const parts = raw.split(separator).map((part) => part.replace(/\s+/g, " ").trim());
    const [korean, uz, ru, en] = parts;
    if (!korean || !uz) return void errors.push({ line: index + 1, error: "tooFewParts" });
    if (korean.length > KOREAN_MAX || [uz, ru, en].some((part) => (part ?? "").length > MEANING_MAX)) return void errors.push({ line: index + 1, error: "tooLong" });
    if (seen.has(korean.toLowerCase())) return void errors.push({ line: index + 1, error: "repeated" });
    seen.add(korean.toLowerCase());
    words.push({ korean, meaning_uz: uz, meaning_ru: ru || null, meaning_en: en || null });
  });
  return { words, errors };
}

/** Minutes a test takes by default: 30 seconds a question, rounded up. */
export const defaultMinutes = (questions: number, secondsPerQuestion: number) => Math.max(1, Math.ceil((questions * secondsPerQuestion) / 60));
