import { writeFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { renderStudentCards } from "./render";
import { nameLines, nameSize, qrPath } from "./student-card";

const CODE = "s2.11111111-2222-4333-8444-555555555555.0123456789abcdef0123456789abcdef";
const centre = { name: "Seon TOPIK", phone: "+998 71 123 45 67", address: "Toshkent, Chilonzor 9-mavze, 12-uy", social: "@seontopik" };

describe("student card", () => {
  it("puts the first word on one line and the rest on the next", () => {
    expect(nameLines("Dilnoza Karimova")).toEqual(["Dilnoza", "Karimova"]);
    expect(nameLines("  Abdulloh   Rustam oʻgʻli Tursunov ")).toEqual(["Abdulloh", "Rustam oʻgʻli Tursunov"]);
    expect(nameLines("Madina")).toEqual(["Madina"]);
  });

  it("keeps the design's 46 px for a short name and shrinks a long one, never below 22", () => {
    expect(nameSize(["Dilnoza", "Karimova"])).toBe(46);
    expect(nameSize(["Abdulloh", "Rustam oʻgʻli Tursunov"])).toBe(26);
    expect(nameSize(["A".repeat(60)])).toBe(22);
  });

  it("draws the code in capitals as a 33-square QR code", () => {
    const squares = qrPath(CODE, 33).match(/M/g)?.length ?? 0;
    expect(squares).toBeGreaterThan(300);
    // One square per unit: the last column a square can start in is 32.
    expect(qrPath(CODE, 33)).toMatch(/M32 /);
    expect(qrPath(CODE, 33)).not.toMatch(/M33 /);
  });

  it("makes a PDF with two pages per student", async () => {
    const pdf = await renderStudentCards(
      [
        { fullName: "Dilnoza Karimova", code: CODE },
        { fullName: "Абдуллоҳ Турсунов", code: CODE.replace("1111", "2222") },
      ],
      centre,
      "Cards",
    );
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(4);
    if (process.env.BADGE_PDF_OUT) await writeFile(process.env.BADGE_PDF_OUT, pdf);
  });
});
