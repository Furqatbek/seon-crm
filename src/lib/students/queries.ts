import "server-only";

import { sanitizeSearch } from "@/lib/domain/leads";
import { tashkentMonth } from "@/lib/domain/time";
import { PAGE_SIZE } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";
import type { StudentsSearch } from "@/lib/validation/students";

async function db() {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

export type GroupOption = { id: string; name: string };

export type StudentRow = {
  id: string;
  full_name: string;
  phone: string;
  status: Tables<"students">["status"];
  telegramLinked: boolean;
  balance: number;
  oldestUnpaidMonth: string | null;
  groups: GroupOption[];
};

export type CentreBilling = { dueDay: number; botUsername: string | null };

export async function getCentreBilling(): Promise<CentreBilling> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("centre_settings")
    .select("due_day, telegram_bot_username")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { dueDay: data?.due_day ?? 5, botUsername: data?.telegram_bot_username ?? null };
}

/** Groups a student can be filtered by. */
export async function getGroupOptions(): Promise<GroupOption[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("groups")
    .select("id, name")
    .is("archived_at", null)
    .order("name");
  if (error) throw new Error(error.message);
  return data;
}

export type StudentCounts = { studying: number; left: number; graduated: number };

/** How many students are studying now, have left and have graduated. */
export async function getStudentCounts(): Promise<StudentCounts> {
  const supabase = await db();
  const count = async (status: Tables<"students">["status"]) => {
    const { count, error } = await supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .eq("status", status);
    // 22P02: the database does not know the status yet (a deploy ahead of its migration).
    if (error && error.code !== "22P02") throw new Error(error.message);
    return count ?? 0;
  };
  const [studying, left, graduated] = await Promise.all([count("active"), count("left"), count("graduated")]);
  return { studying, left, graduated };
}

export async function getStudents(
  search: StudentsSearch,
): Promise<{ rows: StudentRow[]; total: number }> {
  const supabase = await db();
  const from = (search.page - 1) * PAGE_SIZE;

  let query = supabase
    .from("student_overview")
    .select("id, full_name, phone, status, balance, oldest_unpaid_month", {
      count: "exact",
    })
    .is("archived_at", null)
    .order("full_name")
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  const text = sanitizeSearch(search.q);
  if (text) {
    const digits = text.replace(/\D/g, "");
    const parts = [`full_name.ilike.%${text}%`, `parent_name.ilike.%${text}%`];
    if (digits.length >= 3) {
      parts.push(`phone.ilike.%${digits}%`, `parent_phone.ilike.%${digits}%`);
    }
    query = query.or(parts.join(","));
  }
  if (search.status) query = query.eq("status", search.status);
  if (search.debt) query = query.lt("balance", 0);
  if (search.group) {
    // A group has at most a few dozen students, so their ids fit in the filter.
    const members = await supabase
      .from("enrollments")
      .select("student_id")
      .eq("group_id", search.group)
      .eq("status", "active");
    if (members.error) throw new Error(members.error.message);
    const ids = members.data.map((row) => row.student_id);
    if (ids.length === 0) return { rows: [], total: 0 };
    query = query.in("id", ids);
  }

  const students = await query;
  if (students.error && students.error.code !== "PGRST103") {
    throw new Error(students.error.message);
  }
  const rows = students.data ?? [];
  const ids = rows.flatMap((row) => (row.id ? [row.id] : []));
  if (ids.length === 0) return { rows: [], total: students.count ?? 0 };

  const [enrolments, links] = await Promise.all([
    supabase.from("enrollments").select("student_id, group:groups(id, name)").in("student_id", ids).eq("status", "active"),
    // Read apart from the view, so the list still loads while a deploy is ahead of its migration.
    supabase.from("telegram_links").select("student_id").in("student_id", ids),
  ]);
  if (enrolments.error) throw new Error(enrolments.error.message);
  const linked = new Set((links.data ?? []).map((row) => row.student_id));

  return {
    total: students.count ?? rows.length,
    rows: rows.map((row) => ({
      // A view's columns are typed nullable; these come from students and are not.
      id: row.id!,
      full_name: row.full_name!,
      phone: row.phone!,
      status: row.status!,
      telegramLinked: linked.has(row.id!),
      balance: row.balance ?? 0,
      oldestUnpaidMonth: row.oldest_unpaid_month,
      groups: enrolments.data
        .filter((enrolment) => enrolment.student_id === row.id && enrolment.group)
        .map((enrolment) => enrolment.group!)
        .sort((a, b) => a.name.localeCompare(b.name)),
    })),
  };
}

export type StudentEnrolment = Pick<
  Tables<"enrollments">,
  "id" | "joined_on" | "left_on" | "status" | "discount_kind" | "discount_value" | "note"
> & {
  group: Pick<Tables<"groups">, "id" | "name" | "subject" | "monthly_fee" | "days" | "start_time"> | null;
};

export type StudentCharge = Pick<
  Tables<"charges">,
  | "id"
  | "created_at"
  | "billing_month"
  | "type"
  | "amount"
  | "is_prorated"
  | "lessons_counted"
  | "lessons_in_month"
  | "note"
> & { group: { name: string } | null };

export type StudentPayment = Pick<
  Tables<"payments">,
  "id" | "paid_at" | "amount" | "method" | "receipt_no" | "note" | "voided_at" | "void_reason"
> & { group: { name: string } | null };

export type StudentLesson = {
  id: string;
  group_id: string;
  lesson_date: string;
  status: Tables<"lessons">["status"];
  /** This student's mark, if the lesson was marked. */
  mark: Tables<"attendance">["status"] | null;
};

export type StudentMessage = Pick<
  Tables<"messages">,
  "id" | "created_at" | "sent_at" | "channel" | "type" | "status" | "body" | "error" | "delivered_at"
>;

/** One of a student's two Telegram links: the code in its link, and whether a chat is linked. */
export type TelegramLink = { code: string; linked: boolean };

export type StudentDetail = Tables<"students"> & {
  /** The student's own link and the parent's. */
  telegram: { student: TelegramLink; parent: TelegramLink };
  balance: number;
  oldestUnpaidMonth: string | null;
  enrolments: StudentEnrolment[];
  app: StudentApp;
};

/** The student's account in the mobile app. */
export type StudentApp = {
  /** When the account was linked to this student; null when they have not signed up. */
  linkedAt: string | null;
  /** Someone signed up with this student's phone or the parent's and is not linked yet. */
  waiting: boolean;
};

export async function getStudent(id: string): Promise<StudentDetail | null> {
  const supabase = await db();
  const [student, links, balance, enrolments, account] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).is("archived_at", null).maybeSingle(),
    supabase.from("telegram_links").select("role").eq("student_id", id),
    supabase
      .from("student_balances")
      .select("balance, oldest_unpaid_month")
      .eq("student_id", id)
      .maybeSingle(),
    supabase
      .from("enrollments")
      .select(
        "id, joined_on, left_on, status, discount_kind, discount_value, note, group:groups(id, name, subject, monthly_fee, days, start_time)",
      )
      .eq("student_id", id)
      .order("status")
      .order("joined_on", { ascending: false }),
    supabase.from("profiles").select("linked_at").eq("student_id", id).maybeSingle(),
  ]);
  if (student.error) throw new Error(student.error.message);
  if (balance.error) throw new Error(balance.error.message);
  if (enrolments.error) throw new Error(enrolments.error.message);
  if (!student.data) return null;

  // Before the two-link migration a student had one code and one chat: the parent's.
  const legacy = student.data as { telegram_link_code?: string; telegram_chat_id?: number | null };
  const roles = new Set((links.data ?? []).map((row) => row.role));
  return {
    ...student.data,
    telegram: {
      student: { code: student.data.student_link_code ?? "", linked: roles.has("student") },
      parent: {
        code: student.data.parent_link_code ?? legacy.telegram_link_code ?? "",
        linked: roles.has("parent") || Boolean(legacy.telegram_chat_id),
      },
    },
    balance: balance.data?.balance ?? 0,
    oldestUnpaidMonth: balance.data?.oldest_unpaid_month ?? null,
    enrolments: enrolments.data,
    app: {
      linkedAt: account.data ? (account.data.linked_at ?? student.data.created_at) : null,
      waiting: account.data ? false : await appAccountWaiting(supabase, [student.data.phone, student.data.parent_phone]),
    },
  };
}

/** Whether an app user signed up with one of these phones and is not linked to a student. */
async function appAccountWaiting(supabase: Awaited<ReturnType<typeof db>>, phones: Array<string | null>): Promise<boolean> {
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "app_user")
    .eq("is_active", true)
    .in("phone", phones.filter((phone): phone is string => Boolean(phone)))
    .limit(1);
  return (data?.length ?? 0) > 0;
}

/** Every charge and payment of the student, for the ledger. */
export async function getStudentLedger(
  id: string,
): Promise<{ charges: StudentCharge[]; payments: StudentPayment[] }> {
  const supabase = await db();
  const [charges, payments] = await Promise.all([
    supabase
      .from("charges")
      .select(
        "id, created_at, billing_month, type, amount, is_prorated, lessons_counted, lessons_in_month, note, group:groups(name)",
      )
      .eq("student_id", id)
      .is("archived_at", null),
    supabase
      .from("payments")
      .select("id, paid_at, amount, method, receipt_no, note, voided_at, void_reason, group:groups(name)")
      .eq("student_id", id)
      .is("archived_at", null),
  ]);
  if (charges.error) throw new Error(charges.error.message);
  if (payments.error) throw new Error(payments.error.message);
  return { charges: charges.data, payments: payments.data };
}

/**
 * One month of lessons in the student's groups, with the student's marks.
 * Only lessons while the student was enrolled are included.
 */
export async function getStudentAttendance(
  student: Pick<StudentDetail, "id" | "enrolments">,
  month: string,
): Promise<StudentLesson[]> {
  const supabase = await db();
  const { start, end } = tashkentMonth(new Date(`${month}-15T12:00:00+05:00`));
  const groupIds = [...new Set(student.enrolments.flatMap((e) => (e.group ? [e.group.id] : [])))];
  if (groupIds.length === 0) return [];

  const [lessons, marks] = await Promise.all([
    supabase
      .from("lessons")
      .select("id, group_id, lesson_date, status")
      .in("group_id", groupIds)
      .gte("lesson_date", start)
      .lt("lesson_date", end)
      .order("lesson_date")
      .order("start_time"),
    supabase
      .from("attendance")
      .select("lesson_id, status, lesson:lessons!inner(lesson_date)")
      .eq("student_id", student.id)
      .gte("lesson.lesson_date", start)
      .lt("lesson.lesson_date", end),
  ]);
  if (lessons.error) throw new Error(lessons.error.message);
  if (marks.error) throw new Error(marks.error.message);

  const markOf = new Map(marks.data.map((row) => [row.lesson_id, row.status]));
  return lessons.data
    .filter((lesson) =>
      student.enrolments.some(
        (enrolment) =>
          enrolment.group?.id === lesson.group_id &&
          enrolment.joined_on <= lesson.lesson_date &&
          (enrolment.left_on === null || enrolment.left_on >= lesson.lesson_date),
      ),
    )
    .map((lesson) => ({ ...lesson, mark: markOf.get(lesson.id) ?? null }));
}

export async function getStudentMessages(id: string): Promise<StudentMessage[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("messages")
    .select("id, created_at, sent_at, channel, type, status, body, error, delivered_at")
    .eq("student_id", id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data;
}

export type StudentVisit = {
  id: string;
  kind: "arrived" | "left";
  at: string;
  method: "qr" | "manual";
  /** Who scanned or marked it: a kiosk's name or a member of staff. */
  scannedBy: string | null;
};

/** Arrivals and leavings at reception, the newest first. */
export async function getStudentVisits(id: string): Promise<StudentVisit[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("visits")
    .select("id, kind, at, method, scanned_by")
    .eq("student_id", id)
    .order("at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const scanners = [...new Set(data.flatMap((visit) => (visit.scanned_by ? [visit.scanned_by] : [])))];
  const names = new Map<string, string>();
  if (scanners.length > 0) {
    const people = await supabase.from("profiles").select("id, full_name").in("id", scanners);
    for (const person of people.data ?? []) names.set(person.id, person.full_name);
  }
  return data.map((visit) => ({
    id: visit.id,
    kind: visit.kind,
    at: visit.at,
    method: visit.method,
    scannedBy: visit.scanned_by ? (names.get(visit.scanned_by) ?? null) : null,
  }));
}
