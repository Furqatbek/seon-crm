import "server-only";

import type { TestKind, TestMode } from "@/lib/domain/tests";
import { createClient } from "@/lib/supabase/server";

// Topic tests in the CRM. Everything is read as the signed-in user: Row Level
// Security gives staff everything and a teacher their own groups' tests.

export type TopicRow = {
  id: string;
  book: string;
  position: number;
  title: string;
  /** Active questions and words: what a test can be built from. */
  questions: number;
  words: number;
};

export type WordRow = {
  id: string;
  korean: string;
  meaning_uz: string;
  meaning_ru: string | null;
  meaning_en: string | null;
  is_active: boolean;
};

export type GroupTestRow = {
  id: string;
  kind: TestKind;
  mode: TestMode;
  book: string;
  topic: string;
  questionCount: number;
  minutes: number;
  startsAt: string;
  dueAt: string;
  status: "open" | "closed";
  students: number;
  finished: number;
  average: number | null;
};

export type TestResultRow = {
  studentId: string;
  fullName: string;
  state: "finished" | "expired" | "in_progress" | "not_started";
  correct: number | null;
  total: number;
  coins: number | null;
};

async function db() {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

const missing = (error: { code?: string } | null) =>
  error?.code === "42P01" ||
  error?.code === "PGRST205" ||
  error?.code === "PGRST202" ||
  error?.code === "42703";

/** The books and their topics in course order, with how much material each has. */
export async function getTopics(): Promise<TopicRow[]> {
  const supabase = await db();
  const [books, topics, questions, words] = await Promise.all([
    supabase.from("books").select("id, code, position").eq("is_active", true),
    supabase
      .from("topics")
      .select("id, book_id, position, title")
      .eq("is_active", true),
    supabase
      .from("questions")
      .select("topic_id")
      .not("topic_id", "is", null)
      .eq("is_active", true)
      .is("archived_at", null)
      .limit(10000),
    supabase
      .from("vocab_words")
      .select("topic_id")
      .eq("is_active", true)
      .is("archived_at", null)
      .limit(10000),
  ]);
  // The migration is not applied yet: there are no topics to show.
  if (missing(books.error) || missing(topics.error)) return [];
  const error = books.error ?? topics.error ?? words.error;
  if (error) throw new Error(error.message);
  const count = (rows: Array<{ topic_id: string | null }> | null) => {
    const of = new Map<string, number>();
    for (const row of rows ?? [])
      if (row.topic_id) of.set(row.topic_id, (of.get(row.topic_id) ?? 0) + 1);
    return of;
  };
  const [questionsOf, wordsOf] = [count(questions.data), count(words.data)];
  const bookOf = new Map((books.data ?? []).map((book) => [book.id, book]));
  return (topics.data ?? [])
    .flatMap((topic) => {
      const book = bookOf.get(topic.book_id);
      return book
        ? [
            {
              id: topic.id,
              book: book.code,
              bookPosition: book.position,
              position: topic.position,
              title: topic.title,
              questions: questionsOf.get(topic.id) ?? 0,
              words: wordsOf.get(topic.id) ?? 0,
            },
          ]
        : [];
    })
    .sort((a, b) => a.bookPosition - b.bookPosition || a.position - b.position)
    .map(({ id, book, position, title, questions, words }) => ({ id, book, position, title, questions, words }));
}

/** A topic's word list, in the order it was written. */
export async function getWords(topicId: string): Promise<WordRow[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("vocab_words")
    .select("id, korean, meaning_uz, meaning_ru, meaning_en, is_active")
    .eq("topic_id", topicId)
    .is("archived_at", null)
    .order("created_at")
    .order("id")
    .limit(1000);
  if (error) throw new Error(error.message);
  return data;
}

/** A group's tests, newest first. Null when the caller may not see the group. */
export async function getGroupTests(
  groupId: string,
): Promise<GroupTestRow[] | null> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("group_tests", {
    p_group_id: groupId,
  });
  if (error) {
    if (missing(error)) return [];
    if (error.code === "42501") return null;
    throw new Error(error.message);
  }
  return data.map((row) => ({
    id: row.id,
    kind: row.kind,
    mode: row.mode,
    book: row.book,
    topic: row.topic,
    questionCount: row.question_count,
    minutes: Math.ceil(row.time_limit_sec / 60),
    startsAt: row.starts_at,
    dueAt: row.due_at,
    status: row.status,
    students: row.students,
    finished: row.finished,
    average: row.average_correct === null ? null : Number(row.average_correct),
  }));
}

/** One test, student by student. */
export async function getTestResults(
  testId: string,
): Promise<TestResultRow[] | null> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("test_results", {
    p_test_id: testId,
  });
  if (error) return null;
  return data.map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    state: row.state as TestResultRow["state"],
    correct: row.correct,
    total: row.total,
    coins: row.coins,
  }));
}
