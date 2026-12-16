import { describe, expect, it } from "vitest";

import { defaultMinutes, readWordLines, topicCode, topicLabel } from "./tests";

// docs/STUDENT_APP_SPEC.md → "Rules → Topic tests".

describe("topics", () => {
  it("are written with the book", () => {
    expect(topicCode("1A", 3)).toBe("1A-3");
    expect(topicLabel("2B", "Sayohat")).toBe("2B · Sayohat");
  });
});

describe("a pasted word list", () => {
  it("reads tabs (from Excel), semicolons and dashes, with or without Russian and English", () => {
    expect(readWordLines("학교\tmaktab\tшкола\tschool\n\n집; uy ; дом\n물 - suv").words).toEqual([
      { korean: "학교", meaning_uz: "maktab", meaning_ru: "школа", meaning_en: "school" },
      { korean: "집", meaning_uz: "uy", meaning_ru: "дом", meaning_en: null },
      { korean: "물", meaning_uz: "suv", meaning_ru: null, meaning_en: null },
    ]);
  });

  it("says which lines it left out and why", () => {
    const { words, errors } = readWordLines(`학교; maktab\n사과\n학교; boshqa\n${"가".repeat(81)}; uzun`);
    expect(words).toHaveLength(1);
    expect(errors).toEqual([
      { line: 2, error: "tooFewParts" },
      { line: 3, error: "repeated" },
      { line: 4, error: "tooLong" },
    ]);
  });
});

describe("the default time of a test", () => {
  it("is 30 seconds a question, in whole minutes", () => {
    expect(defaultMinutes(10, 30)).toBe(5);
    expect(defaultMinutes(15, 30)).toBe(8);
    expect(defaultMinutes(5, 5)).toBe(1);
  });
});
