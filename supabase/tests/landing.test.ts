/**
 * The website — docs/SPEC.md → "Landing page": only the owner reads and edits
 * its settings, and the public sees the page only once it is published.
 * Every test is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, as, connect, disconnect, type Session } from "./helpers";

type Page = { published: boolean; centre_name: string; form_slug: string | null; phone: string | null; courses: unknown[] } | null;
const page = async (s: Session) => (await s.rows<{ page: Page }>(`select landing_page() as page`))[0].page;

const fill = (s: Session, published: boolean) =>
  s.rows(
    `update landing_settings
        set published = $1, phone = '+998901234567', telegram = 'seon_topik',
            form_id = (select id from lead_forms where slug = 'course-signup'),
            courses = '[{"title":{"uz":"TOPIK I"},"text":{},"price":500000}]'::jsonb
      returning singleton`,
    [published],
  );

describe.skipIf(!DB_URL)("Landing page", () => {
  beforeAll(connect);
  afterAll(disconnect);

  it("keeps the settings to the owner", async () => {
    await as("owner", async (s) => {
      expect(await s.rows(`select published from landing_settings`)).toEqual([{ published: false }]);
      expect((await fill(s, false)).length).toBe(1);
      expect((await s.attempt(`update landing_settings set phone = '12345'`)).ok).toBe(false);
      expect((await s.attempt(`update landing_settings set telegram = 'a b'`)).ok).toBe(false);
      expect((await s.attempt(`update landing_settings set latitude = 41.3, longitude = null`)).ok).toBe(false);
      expect((await s.attempt(`update landing_settings set latitude = 41.311081, longitude = 69.240562`)).ok).toBe(true);
      expect((await s.attempt(`update landing_settings set courses = '{}'::jsonb`)).ok).toBe(false);
      expect((await s.attempt(`insert into landing_settings (singleton) values (true)`)).ok).toBe(false);
      expect((await s.attempt(`delete from landing_settings`)).ok).toBe(false);
    });
    for (const role of ["manager", "teacher"] as const) {
      await as(role, async (s) => {
        expect(await s.rows(`select published from landing_settings`)).toEqual([]);
        const changed = await s.attempt(`update landing_settings set published = true returning singleton`);
        expect(changed.ok && changed.rowCount).toBe(0);
      });
    }
    await as("anon", async (s) => {
      const refused = await s.attempt(`select published from landing_settings`);
      expect(refused.ok ? "allowed" : refused.code).toBe(DENIED);
    });
  });

  it("shows the page to the public only when it is published", async () => {
    await as(
      "anon",
      async (s) => expect(await page(s)).toBeNull(),
      async (s) => void (await fill(s, false)),
    );
    await as(
      "manager",
      async (s) => expect(await page(s)).toBeNull(),
      async (s) => void (await fill(s, false)),
    );
    await as("owner", async (s) => {
      await fill(s, false);
      const preview = await page(s);
      expect(preview?.published).toBe(false);
      expect(preview?.phone).toBe("+998901234567");
    });
    await as(
      "anon",
      async (s) => {
        const live = await page(s);
        expect(live?.published).toBe(true);
        expect(live?.form_slug).toBe("course-signup");
        expect(live?.courses).toHaveLength(1);
        expect(live?.centre_name).toBeTruthy();
      },
      async (s) => void (await fill(s, true)),
    );
  });

  it("offers the form only while it is live", async () => {
    for (const change of [`status = 'closed'`, `status = 'draft'`, `archived_at = now()`]) {
      await as(
        "anon",
        async (s) => {
          const live = await page(s);
          expect(live?.published).toBe(true);
          expect(live?.form_slug).toBeNull();
        },
        async (s) => {
          await fill(s, true);
          await s.rows(`update lead_forms set ${change} where slug = 'course-signup' returning id`);
        },
      );
    }
  });
});
