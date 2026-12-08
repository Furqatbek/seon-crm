import type { GroupTestRow, TestResultRow, TopicRow, WordRow } from "@/lib/tests/queries";

// Made-up topics, words, tests and results for the dev previews.

const TITLES: Record<string, string[]> = {
  "1A": ["Salomlashish va tanishuv", "Maktab va sinf", "Oila", "Kundalik hayot"],
  "1B": ["Xarid qilish", "Ovqat va restoran", "Vaqt va sana", "Ob-havo va fasllar"],
  "2A": ["Transport va yoʻl", "Sogʻliq", "Sayohat", "Kasblar"],
  "2B": ["Bayramlar", "Sevimli mashgʻulot", "Uy va turar joy", "Kelajak rejalari"],
};
const COUNTS = [
  [24, 32],
  [18, 27],
  [3, 12],
  [0, 4],
];

export const sampleTopics: TopicRow[] = Object.entries(TITLES).flatMap(([book, titles], bookIndex) =>
  titles.map((title, index) => ({
    id: `t-${book}-${index + 1}`,
    book,
    position: index + 1,
    title,
    questions: Math.max(0, COUNTS[index][0] - bookIndex * 3),
    words: Math.max(0, COUNTS[index][1] - bookIndex * 4),
  })),
);

export const sampleWords: WordRow[] = [
  ["학교", "maktab", "школа", "school"],
  ["선생님", "oʻqituvchi", "учитель", "teacher"],
  ["학생", "oʻquvchi", "ученик", "student"],
  ["교실", "sinf xonasi", "класс", "classroom"],
  ["책", "kitob", "книга", "book"],
  ["공책", "daftar", "тетрадь", null],
  ["연필", "qalam", null, null],
].map(([korean, uz, ru, en], index) => ({ id: `w-${index}`, korean: korean!, meaning_uz: uz!, meaning_ru: ru, meaning_en: en, is_active: index !== 6 }));

export const sampleTests: GroupTestRow[] = [
  { id: "x-1", kind: "vocabulary", mode: "live", book: "1A", topic: TITLES["1A"][1], questionCount: 10, minutes: 5, startsAt: "2026-12-08T09:30:00Z", dueAt: "2026-12-08T09:35:00Z", status: "open", students: 12, finished: 7, average: 7.4 },
  { id: "x-2", kind: "topic", mode: "homework", book: "1A", topic: TITLES["1A"][0], questionCount: 15, minutes: 10, startsAt: "2026-12-05T11:00:00Z", dueAt: "2026-12-07T15:00:00Z", status: "closed", students: 12, finished: 10, average: 11.2 },
  { id: "x-3", kind: "topic", mode: "live", book: "1A", topic: TITLES["1A"][0], questionCount: 10, minutes: 5, startsAt: "2026-12-01T09:30:00Z", dueAt: "2026-12-01T09:35:00Z", status: "closed", students: 11, finished: 11, average: 8.1 },
];

export const sampleResults: TestResultRow[] = [
  { studentId: "s-1", fullName: "Aziza Karimova", state: "finished", correct: 14, total: 15, coins: 14 },
  { studentId: "s-2", fullName: "Bekzod Rahimov", state: "finished", correct: 11, total: 15, coins: 11 },
  { studentId: "s-3", fullName: "Dilnoza Abdullayeva", state: "expired", correct: 6, total: 15, coins: 6 },
  { studentId: "s-4", fullName: "Jasur Toshev", state: "in_progress", correct: null, total: 15, coins: null },
  { studentId: "s-5", fullName: "Malika Yusupova", state: "not_started", correct: null, total: 15, coins: null },
];
