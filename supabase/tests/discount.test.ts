/**
 * Changing an enrolment's discount — docs/SPEC.md → "Business rules →
 * Changing a discount". Same setup as permissions.test.ts; every test is
 * rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_URL, DENIED, as, connect, disconnect, teacherId, type Attempt, type Session } from "./helpers";

const code = (result: Attempt) => (result.ok ? "allowed" : result.code);
const STUDENT = "00000000-0000-4000-8000-00000000d101";
const GROUP = "00000000-0000-4000-8000-00000000d102";
const ENROLMENT = "00000000-0000-4000-8000-00000000d103";
const month = `date_trunc('month', public.tashkent_today())::date`;

type Fee = { amount: number; discount: number };

/** A student in a 600 000 soʻm group, with no charges yet. */
async function enrolment(s: Session, discount: [string, number] | null = null) {
  await s.rows(`insert into students (id, full_name, phone) values ($1, 'Discount Test', '+998900000777')`, [STUDENT]);
  await s.rows(
    `insert into groups (id, name, subject, teacher_id, monthly_fee, days, start_time, start_date, status)
     values ($1, 'Discount group', 'Koreys tili', $2, 600000, '{1}', '18:00', ${month}, 'active')`,
    [GROUP, teacherId(1)],
  );
  await s.rows(
    `insert into enrollments (id, group_id, student_id, joined_on, discount_kind, discount_value)
     values ($1, $2, $3, ${month}, $4, $5)`,
    [ENROLMENT, GROUP, STUDENT, discount?.[0] ?? null, discount?.[1] ?? null],
  );
}

/** A monthly fee `months` away from this month, written as the database owner. */
async function charge(
  s: Session,
  months: number,
  fee: { amount: number; discount?: number; prorated?: [number, number]; counted?: number; note?: string; archived?: boolean },
) {
  await s.rows(
    `insert into charges (student_id, enrollment_id, group_id, billing_month, type, base_amount, discount_amount,
       amount, is_prorated, lessons_counted, lessons_in_month, note, archived_at)
     values ($1, $2, $3, (${month} + make_interval(months => $4))::date, 'monthly_fee', 600000, $5, $6, $7, $8, $9, $10,
       case when $11 then now() end)`,
    [
      STUDENT, ENROLMENT, GROUP, months, fee.discount ?? 0, fee.amount, fee.prorated !== undefined,
      fee.prorated?.[0] ?? fee.counted ?? null, fee.prorated?.[1] ?? null, fee.note ?? null, fee.archived ?? false,
    ],
  );
}

const feeOf = async (s: Session, months = 0): Promise<Fee> =>
  (
    await s.rows<Fee>(
      `select amount::int as amount, discount_amount::int as discount from charges
       where enrollment_id = $1 and billing_month = (${month} + make_interval(months => $2))::date and archived_at is null`,
      [ENROLMENT, months],
    )
  )[0];

const set = async (s: Session, kind: string | null, value: number | null) =>
  (await s.rows<{ n: number }>(`select public.set_enrolment_discount($1, $2, $3) as n`, [ENROLMENT, kind, value]))[0].n;

describe.skipIf(!DB_URL)("changing a discount", () => {
  beforeAll(connect);
  afterAll(disconnect);

  it("a manager adds a discount and this month's full fee follows", async () => {
    await as(
      "manager",
      async (s) => {
        expect(await set(s, "percent", 15)).toBe(1);
        expect(await feeOf(s)).toEqual({ amount: 510000, discount: 90000 });
        const [row] = await s.rows(`select discount_kind, discount_value::int as value from enrollments where id = $1`, [ENROLMENT]);
        expect(row).toEqual({ discount_kind: "percent", value: 15 });
        const [{ balance }] = await s.rows<{ balance: number }>(`select balance::int as balance from student_balances where student_id = $1`, [STUDENT]);
        expect(balance).toBe(-510000);
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 600000 });
      },
    );
  });

  it("a prorated fee keeps its lessons: 7 of 12 after 120 000 off is 280 000", async () => {
    await as(
      "owner",
      async (s) => {
        await set(s, "amount", 120000);
        expect(await feeOf(s)).toEqual({ amount: 280000, discount: 120000 });
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 350000, prorated: [7, 12] });
      },
    );
  });

  it("changing and removing a discount recalculates again; saving the same changes nothing", async () => {
    await as(
      "owner",
      async (s) => {
        expect(await set(s, "percent", 10)).toBe(0);
        expect(await set(s, "percent", 50)).toBe(1);
        expect(await feeOf(s)).toEqual({ amount: 300000, discount: 300000 });
        expect(await set(s, null, null)).toBe(1);
        expect(await feeOf(s)).toEqual({ amount: 600000, discount: 0 });
        const [row] = await s.rows(`select discount_kind, discount_value from enrollments where id = $1`, [ENROLMENT]);
        expect(row).toEqual({ discount_kind: null, discount_value: null });
      },
      async (s) => {
        await enrolment(s, ["percent", 10]);
        await charge(s, 0, { amount: 540000, discount: 60000 });
      },
    );
  });

  it("earlier months and archived charges stay; later months follow", async () => {
    await as(
      "owner",
      async (s) => {
        expect(await set(s, "percent", 20)).toBe(2);
        expect(await feeOf(s, -1)).toEqual({ amount: 600000, discount: 0 });
        expect(await feeOf(s, 0)).toEqual({ amount: 480000, discount: 120000 });
        expect(await feeOf(s, 1)).toEqual({ amount: 480000, discount: 120000 });
        const archived = await s.rows(`select amount::int as amount from charges where enrollment_id = $1 and archived_at is not null`, [ENROLMENT]);
        expect(archived).toEqual([{ amount: 600000 }]);
      },
      async (s) => {
        await enrolment(s);
        await charge(s, -1, { amount: 600000 });
        await charge(s, 0, { amount: 600000, archived: true });
        await charge(s, 0, { amount: 600000 });
        await charge(s, 1, { amount: 600000 });
      },
    );
  });

  it("a custom amount typed at enrolment is listed and left alone", async () => {
    await as(
      "manager",
      async (s) => {
        const preview = await s.rows(
          `select old_amount::int as old, new_amount::int as new, by_hand from public.preview_enrolment_discount($1, 'percent', 50)`,
          [ENROLMENT],
        );
        expect(preview).toEqual([{ old: 200000, new: 200000, by_hand: true }]);
        expect(await set(s, "percent", 50)).toBe(0);
        expect(await feeOf(s)).toEqual({ amount: 200000, discount: 0 });
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 200000, note: "Kelishilgan narx" });
      },
    );
  });

  it("a voucher is taken off again after the new discount", async () => {
    await as(
      "owner",
      async (s) => {
        await set(s, "percent", 50);
        // 600 000 − 50% = 300 000, then the 20% voucher: 240 000.
        expect(await feeOf(s)).toEqual({ amount: 240000, discount: 300000 });
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 480000, note: "Voucher KOR-7F3K9" });
        await s.rows(
          `insert into vouchers (code, type, value, expires_at, status, redeemed_at, enrollment_id)
           values ('KOR-7F3K9', 'percent', 20, now() + interval '14 days', 'redeemed', now(), $1)`,
          [ENROLMENT],
        );
      },
    );
  });

  it("a month joined with no lessons left stays at nothing", async () => {
    await as(
      "owner",
      async (s) => {
        expect(await set(s, "percent", 10)).toBe(1);
        expect(await feeOf(s)).toEqual({ amount: 0, discount: 60000 });
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 0, counted: 0 });
      },
    );
  });

  it("only the owner and managers, only a valid discount, only an active enrolment", async () => {
    const ready = async (s: Session) => {
      await enrolment(s);
      await charge(s, 0, { amount: 600000 });
    };
    const call = `select public.set_enrolment_discount($1, $2, $3)`;
    await as("teacher", async (s) => {
      expect(code(await s.attempt(call, [ENROLMENT, "percent", 10]))).toBe(DENIED);
      expect(code(await s.attempt(`select * from public.preview_enrolment_discount($1, 'percent', 10)`, [ENROLMENT]))).toBe(DENIED);
    }, ready);
    await as("manager", async (s) => {
      expect(code(await s.attempt(call, [ENROLMENT, "percent", 101]))).toBe("22023");
    }, ready);
    await as("manager", async (s) => {
      expect(code(await s.attempt(call, [ENROLMENT, "amount", null]))).toBe("22023");
    }, ready);
    await as("manager", async (s) => {
      expect(code(await s.attempt(call, [ENROLMENT, "percent", 10]))).toBe("P0002");
    }, async (s) => {
      await ready(s);
      await s.rows(`update enrollments set status = 'left', left_on = public.tashkent_today() where id = $1`, [ENROLMENT]);
    });
  });

  it("nobody edits a charge directly, before or after a discount change", async () => {
    await as(
      "owner",
      async (s) => {
        const edit = `update charges set amount = 1 where enrollment_id = $1`;
        expect(code(await s.attempt(edit, [ENROLMENT]))).toBe(DENIED);
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 600000 });
      },
    );
    // Past the column rights too: the guard lets the amounts change only inside the function.
    await as(
      "owner",
      async (s) => {
        await set(s, "percent", 10);
        await s.rows(`reset role`);
        expect(code(await s.attempt(`update charges set amount = 1 where enrollment_id = $1`, [ENROLMENT]))).toBe("EA001");
      },
      async (s) => {
        await enrolment(s);
        await charge(s, 0, { amount: 600000 });
      },
    );
  });
});
