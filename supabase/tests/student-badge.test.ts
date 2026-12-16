/**
 * Printed student cards — docs/SPEC.md → "Student cards". Same setup as
 * permissions.test.ts; every test is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, as, connect, disconnect, groupId, studentId, type Attempt, type Session } from "./helpers";

const code = (result: Attempt) => (result.ok ? "allowed" : result.code);
const STUDENT = studentId(1);
const cardOf = async (s: Session, student = STUDENT) =>
  (await s.rows<{ code: string }>(`select public.student_badge_code($1) as code`, [student]))[0].code;
const scan = async (s: Session, text: string) =>
  (await s.rows<{ r: { result: string; student?: { id: string } } }>(`select public.verify_checkin($1) as r`, [text]))[0].r;

describe.skipIf(!DB_URL)("student cards", () => {
  beforeAll(connect);
  afterAll(disconnect);

  it("a manager reads the card's code; it is fixed, and shaped s2.<student>.<32 hex>", async () => {
    await as("manager", async (s) => {
      const first = await cardOf(s);
      expect(first).toMatch(new RegExp(`^s2\\.${STUDENT}\\.[0-9a-f]{32}$`));
      expect(await cardOf(s)).toBe(first);
    });
  });

  it("reception scans the card, in capitals too: arrived, then nothing new within two minutes", async () => {
    await as("manager", async (s) => {
      const card = await cardOf(s);
      const visit = await scan(s, card.toUpperCase() + "\n");
      expect(visit.result).toBe("arrived");
      expect(visit.student?.id).toBe(STUDENT);
      expect((await scan(s, card)).result).toBe("arrived");
    });
  });

  it("a wrong token is invalid; a student without a card is unknown", async () => {
    await as("manager", async (s) => {
      const card = await cardOf(s);
      expect((await scan(s, card.slice(0, -1) + (card.endsWith("0") ? "1" : "0"))).result).toBe("invalid");
      expect((await scan(s, `s2.${studentId(2)}.${"0".repeat(32)}`)).result).toMatch(/unknown|invalid/);
    });
  });

  it("only the owner replaces a card, and the old one stops working", async () => {
    await as("manager", async (s) => {
      expect(code(await s.attempt(`select public.reissue_student_badge($1)`, [STUDENT]))).toBe(DENIED);
    });
    await as("owner", async (s) => {
      const old = await cardOf(s);
      const [{ next }] = await s.rows<{ next: string }>(`select public.reissue_student_badge($1) as next`, [STUDENT]);
      expect(next).not.toBe(old);
      expect(await cardOf(s)).toBe(next);
      expect((await scan(s, old)).result).toBe("invalid");
      expect((await scan(s, next)).result).toBe("arrived");
    });
  });

  it("a group's cards are its active students, by name", async () => {
    await as("manager", async (s) => {
      const rows = await s.rows<{ student_id: string; full_name: string; code: string }>(`select * from public.group_badge_codes($1)`, [groupId(1)]);
      const expected = await s.rows<{ id: string }>(
        `select s.id from students s join enrollments e on e.student_id = s.id where e.group_id = $1 and e.status = 'active' and s.archived_at is null`,
        [groupId(1)],
      );
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.map((row) => row.student_id).sort()).toEqual(expected.map((row) => row.id).sort());
      expect(rows.every((row) => row.code.startsWith(`s2.${row.student_id}.`))).toBe(true);
      expect(rows.map((row) => row.full_name)).toEqual([...rows.map((row) => row.full_name)].sort((a, b) => a.localeCompare(b, "en")));
    });
  });

  it("a teacher gets no codes, and nobody reads the token from the table", async () => {
    await as("teacher", async (s) => {
      expect(code(await s.attempt(`select public.student_badge_code($1)`, [STUDENT]))).toBe(DENIED);
      expect(code(await s.attempt(`select * from public.group_badge_codes($1)`, [groupId(1)]))).toBe(DENIED);
    });
    await as("owner", async (s) => {
      await cardOf(s);
      expect(code(await s.attempt(`select decrypted_secret from vault.decrypted_secrets`))).toBe(DENIED);
    });
  });

  it("the owner saves the address and the social line; a manager cannot", async () => {
    await as("owner", async (s) => {
      await s.rows(`update centre_settings set centre_address = 'Toshkent, Chilonzor 9', centre_social = '@seontopik'`);
      expect(code(await s.attempt(`update centre_settings set centre_address = $1`, ["x".repeat(121)]))).toBe("23514");
    });
    await as("manager", async (s) => {
      await s.rows(`update centre_settings set centre_address = 'Elsewhere'`);
      expect((await s.rows(`select centre_address from centre_settings`))[0].centre_address).not.toBe("Elsewhere");
    });
  });
});
