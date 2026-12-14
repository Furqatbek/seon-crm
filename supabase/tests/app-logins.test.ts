/**
 * App logins from the centre — docs/STUDENT_APP_SPEC.md → "Rules → App logins
 * from the centre": the shared password, who can be given a login, and the
 * "set your own password first" flag. Every test is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, admin, as, connect, disconnect, studentId, type Session } from "./helpers";

const FREE = "+998770000011";
const digits = (phone: string) => phone.slice(1);

/** An account as the CRM makes it through Supabase Auth: phone confirmed, with a password. */
async function account(s: Session, phone: string, confirmed = true): Promise<string> {
  const rows = await s.rows<{ id: string }>(
    `insert into auth.users (id, aud, role, phone, phone_confirmed_at, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at)
     values (gen_random_uuid(), 'authenticated', 'authenticated', $1, case when $2 then now() end, 'hash-of-shared',
             '{"provider":"phone"}', '{"full_name":"Test Person"}', now())
     returning id`,
    [digits(phone), confirmed],
  );
  return rows[0].id;
}

type Candidate = { student_id: string; state: string; profile_id: string | null };
const candidates = (s: Session) => s.rows<Candidate>(`select student_id, state, profile_id from app_login_candidates()`);

describe.skipIf(!DB_URL)("App logins from the centre", () => {
  beforeAll(connect);
  afterAll(disconnect);

  it("lets the owner set the shared password, managers read it, and nobody else see it", async () => {
    await as("owner", async (s) => {
      expect((await s.attempt(`update app_login_settings set shared_password = 'seon-2026'`)).ok).toBe(true);
      expect((await s.attempt(`update app_login_settings set shared_password = 'short'`)).ok).toBe(false);
      expect((await s.rows(`select shared_password from app_login_settings`))[0]).toEqual({ shared_password: "seon-2026" });
    });
    const set = (s: Session) => s.rows(`update app_login_settings set shared_password = 'seon-2026'`);
    await as(
      "manager",
      async (s) => {
        expect(await s.rows(`select shared_password from app_login_settings`)).toEqual([{ shared_password: "seon-2026" }]);
        const changed = await s.attempt(`update app_login_settings set shared_password = 'other-2026' returning id`);
        expect(changed.ok && changed.rowCount).toBe(0);
        expect((await candidates(s)).length).toBeGreaterThan(0);
      },
      async (s) => void (await set(s)),
    );
    await as(
      "teacher",
      async (s) => {
        expect(await s.rows(`select shared_password from app_login_settings`)).toEqual([]);
        const refused = await s.attempt(`select * from app_login_candidates()`);
        expect(refused.ok ? "allowed" : refused.code).toBe(DENIED);
      },
      async (s) => void (await set(s)),
    );
    await as("anon", async (s) => {
      expect((await s.attempt(`select shared_password from app_login_settings`)).ok).toBe(false);
    });
  });

  it("says who can be given a login and why the others cannot", async () => {
    let fresh = "";
    let twinA = "";
    let unconfirmed = "";
    let pending = "";
    await as(
      "owner",
      async (s) => {
        const all = new Map((await candidates(s)).map((row) => [row.student_id, row]));
        expect(all.get(fresh)).toMatchObject({ state: "ready", profile_id: null });
        expect(all.get(twinA)).toMatchObject({ state: "shared_phone" });
        // A sign-up that never confirmed its SMS code is taken over.
        expect(all.get(pending)).toMatchObject({ state: "ready", profile_id: unconfirmed });
        // A student who already has a linked account is not listed.
        expect(all.has(studentId(1))).toBe(false);
      },
      async (s) => {
        const add = async (name: string, phone: string) =>
          (await s.rows<{ id: string }>(`insert into students (full_name, phone) values ($1, $2) returning id`, [name, phone]))[0].id;
        fresh = await add("Fresh Student", FREE);
        twinA = await add("Twin A", "+998770000012");
        await add("Twin B", "+998770000012");
        pending = await add("Pending Student", "+998770000013");
        unconfirmed = await account(s, "+998770000013", false);
        const seed = (await s.rows<{ phone: string }>(`select phone from students where id = $1`, [studentId(1)]))[0];
        await account(s, seed.phone);
      },
    );
  });

  it("links a login made for a student's phone and keeps the flag until the password changes", async () => {
    await admin(async (s) => {
      const student = (await s.rows<{ id: string }>(`insert into students (full_name, phone) values ('Fresh Student', $1) returning id`, [FREE]))[0].id;
      const id = await account(s, FREE);
      await s.rows(`update profiles set must_change_password = true where id = $1`, [id]);
      const flag = async () => (await s.rows<{ role: string; student_id: string; must_change_password: boolean }>(`select role, student_id, must_change_password from profiles where id = $1`, [id]))[0];
      expect(await flag()).toEqual({ role: "student", student_id: student, must_change_password: true });

      // Something else on the account changes: the flag stays.
      await s.rows(`update auth.users set last_sign_in_at = now() where id = $1`, [id]);
      expect((await flag()).must_change_password).toBe(true);
      // The person sets a password of their own.
      await s.rows(`update auth.users set encrypted_password = 'hash-of-own' where id = $1`, [id]);
      expect((await flag()).must_change_password).toBe(false);

      // Staff reset it: the shared password first, the flag after.
      await s.rows(`update auth.users set encrypted_password = 'hash-of-shared' where id = $1`, [id]);
      await s.rows(`update profiles set must_change_password = true where id = $1`, [id]);
      expect((await flag()).must_change_password).toBe(true);
    });
  });

  it("does not let a person clear the flag without changing the password", async () => {
    let id = "";
    await admin(async (s) => {
      await s.rows(`insert into students (full_name, phone) values ('Fresh Student', $1)`, [FREE]);
      id = await account(s, FREE);
      await s.rows(`update profiles set must_change_password = true where id = $1`, [id]);
      await s.rows(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id, role: "authenticated" })]);
      await s.rows(`set local role authenticated`);
      expect((await s.rows(`select must_change_password from profiles where id = $1`, [id]))[0]).toEqual({ must_change_password: true });
      const cleared = await s.attempt(`update profiles set must_change_password = false where id = $1`, [id]);
      expect(cleared.ok ? "allowed" : cleared.code).toBe(DENIED);
    });
  });
});
