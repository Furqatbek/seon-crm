import { handledInApp, type StudentPush } from "./app-notify";
import { deliver, skip, type MessageLog, type Outgoing } from "./deliver";
import {
  ABSENCE_GRACE_MINUTES,
  chooseChannel,
  dedupeKey,
  dueDate,
  isQuiet,
  lessonReminderDue,
  overdueNumber,
  parentRoute,
  paymentMessageDue,
  upcomingNoticeDay,
  type Reach,
  type SmsSwitches,
} from "./rules";
import { amountValue, dateValue, monthValue, parentValue, phoneValue, renderTemplate, type TemplateValues } from "./templates";
import type { Channel, Language, MessageType, Providers } from "./types";

export type NotifySettings = {
  centreName: string;
  billingDay: number;
  dueDay: number;
  remindersEnabled: boolean;
  lessonReminderHours: number;
  /** "HH:MM" */
  quietFrom: string;
  quietTo: string;
  /** Which messages to the parent go by SMS; the others go to the parent's Telegram chat. */
  sms: SmsSwitches;
  /** Whether a missed lesson, and the coming payment day, are told at all. */
  absenceAlerts: boolean;
  upcomingAlerts: boolean;
  /** How many days before the payment day the notice goes. */
  upcomingDays: number[];
  /** The number parents are asked to call, "+998XXXXXXXXX", or null. */
  centrePhone: string | null;
};

export type Template = { type: MessageType; channel: Channel; language: Language; body: string };

export type Recipient = Reach & { id: string; fullName: string; language: Language };

/** A student whose parent is written to: the parent's name and the student's groups go into the text. */
export type ParentRecipient = Recipient & { parentName: string | null; groupNames: string | null };

/** A student who owes money today. */
export type DebtCandidate = Recipient & {
  parentName?: string | null;
  groupNames?: string | null;
  /** Whole soʻm, above zero. */
  debt: number;
  /** Billing months ("YYYY-MM") the student has a monthly fee for. */
  chargedMonths: string[];
};

export type LessonCandidate = {
  lessonId: string;
  groupName: string;
  /** "YYYY-MM-DD" and "HH:MM", Tashkent time. */
  lessonDate: string;
  startTime: string;
  /** Students active in the group. */
  students: Recipient[];
};

/** What the reminders job reads. */
export interface ReminderData {
  settings(): Promise<NotifySettings>;
  templates(): Promise<Template[]>;
  /** Students with a balance below zero. */
  debtors(): Promise<DebtCandidate[]>;
  /** Lessons still scheduled on these days. */
  lessons(days: string[]): Promise<LessonCandidate[]>;
  /** Students marked absent, not excused, at a lesson of this day. */
  absences(day: string): Promise<AbsenceCandidate[]>;
  /** Active students who pay a monthly fee. */
  upcomingPayers(): Promise<ParentRecipient[]>;
}

export type AbsenceCandidate = ParentRecipient & {
  lessonId: string;
  groupName: string;
  /** When the absence was marked. */
  markedAt: Date;
};

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

/** The Tashkent day and wall-clock time of an instant. */
export function tashkentNow(now: Date): { day: string; time: string; month: string } {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS).toISOString();
  return { day: local.slice(0, 10), time: local.slice(11, 16), month: local.slice(0, 7) };
}

function shiftMonth(month: string, by: number): string {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

/** The text of a message: the template for its type, channel and language, filled in. */
export function compose(
  templates: readonly Template[],
  type: MessageType,
  channel: Channel,
  language: Language,
  values: TemplateValues,
): string | null {
  const template = templates.find(
    (candidate) => candidate.type === type && candidate.channel === channel && candidate.language === language,
  );
  return template ? renderTemplate(template.body, values) : null;
}

/** A payment message for a debtor, on the channel that reaches them. Null if nothing does. */
export function paymentMessage(
  templates: readonly Template[],
  settings: Pick<NotifySettings, "centreName" | "dueDay" | "sms" | "centrePhone">,
  type: "payment_due" | "payment_overdue",
  student: DebtCandidate,
  month: string,
  key: string,
): Outgoing | null {
  // By SMS to the parent's phone when that switch is on; otherwise to the parent's chat.
  const target = parentRoute(student, settings.sms[type === "payment_due" ? "paymentDue" : "paymentOverdue"]);
  if (!target) return null;
  // A chat is written to in its own language, an SMS in the student's.
  const language = target.language ?? student.language;
  const body = compose(templates, type, target.channel, language, {
    parent: parentValue(student.parentName, language),
    student: student.fullName,
    group: student.groupNames ?? "",
    month: monthValue(month, language),
    amount: amountValue(student.debt),
    due_date: dateValue(dueDate(month, settings.dueDay), language),
    centre: settings.centreName,
    phone: phoneValue(settings.centrePhone),
  });
  if (body === null) return null;
  return { studentId: student.id, type, channel: target.channel, recipient: target.recipient, body, dedupeKey: key };
}

/** A message to a student's parent that is not about a debt: a missed lesson, the coming payment day. */
function parentMessage(
  templates: readonly Template[],
  settings: Pick<NotifySettings, "centreName" | "centrePhone">,
  type: "absence" | "payment_upcoming",
  bySms: boolean,
  student: ParentRecipient,
  values: (language: Language) => TemplateValues,
  key: string,
): Outgoing | null {
  const target = parentRoute(student, bySms);
  if (!target) return null;
  const language = target.language ?? student.language;
  const body = compose(templates, type, target.channel, language, {
    parent: parentValue(student.parentName, language),
    student: student.fullName,
    centre: settings.centreName,
    phone: phoneValue(settings.centrePhone),
    ...values(language),
  });
  if (body === null) return null;
  return { studentId: student.id, type, channel: target.channel, recipient: target.recipient, body, dedupeKey: key };
}

export type ReminderSummary = {
  sent: number;
  failed: number;
  skipped: number;
  duplicate: number;
  /** Why nothing was done, when nothing was. */
  idle?: "reminders_off";
};

/**
 * One run of the reminders job (every 15 minutes):
 * - the notice some days before the payment day, at 10:00, to every paying
 *   student's parent;
 * - a lesson missed without an excuse, half an hour after it was marked;
 * - payment due at 10:00 on the billing day, when this month's fee exists and
 *   the balance is below zero;
 * - payment overdue at 10:00 the day after the due day, then +7 and +14;
 * - lesson reminders N hours before a scheduled lesson, Telegram only.
 * Nothing goes out in quiet hours: payment messages wait for them to end, a
 * lesson reminder is skipped. Every message has a dedupe key, so a run can be
 * repeated or overlap another without anything being sent twice.
 */
export async function runReminders(
  now: Date,
  deps: {
    data: ReminderData;
    log: MessageLog;
    providers: Providers;
    /** The student app: a student who has it gets the lesson reminder by push. */
    app?: StudentPush;
  },
): Promise<ReminderSummary> {
  const summary: ReminderSummary = { sent: 0, failed: 0, skipped: 0, duplicate: 0 };
  const settings = await deps.data.settings();
  const clock = tashkentNow(now);
  const quiet = { from: settings.quietFrom, to: settings.quietTo };
  const templates = await deps.data.templates();
  const count = (result: "sent" | "sent_by_sms" | "failed" | "duplicate" | "skipped") => {
    summary[result === "sent_by_sms" ? "sent" : result] += 1;
  };

  // ── A lesson missed without an excuse ──
  // On the lesson's own day only, once the mark has stood for half an hour.
  if (settings.absenceAlerts && !isQuiet(clock.time, quiet.from, quiet.to)) {
    for (const absence of await deps.data.absences(clock.day)) {
      if (now.getTime() - absence.markedAt.getTime() < ABSENCE_GRACE_MINUTES * 60_000) continue;
      const message = parentMessage(
        templates,
        settings,
        "absence",
        settings.sms.absence,
        absence,
        (language) => ({ group: absence.groupName, date: dateValue(clock.day, language) }),
        dedupeKey.absence(absence.lessonId, absence.id),
      );
      if (message) count(await deliver(deps.log, deps.providers, message, { now: () => now }));
    }
  }

  if (!settings.remindersEnabled) return { ...summary, idle: "reminders_off" };

  // ── The notice before the payment day ──
  if (settings.upcomingAlerts) {
    const billingDayOf = (month: string) => `${month}-${String(settings.billingDay).padStart(2, "0")}`;
    const notices = [clock.month, shiftMonth(clock.month, 1)].flatMap((month) =>
      [...new Set(settings.upcomingDays)]
        .filter((daysBefore) => paymentMessageDue(clock, upcomingNoticeDay(billingDayOf(month), daysBefore), quiet))
        .map((daysBefore) => ({ month, daysBefore })),
    );
    if (notices.length > 0) {
      for (const payer of await deps.data.upcomingPayers()) {
        for (const { month, daysBefore } of notices) {
          const message = parentMessage(
            templates,
            settings,
            "payment_upcoming",
            settings.sms.paymentUpcoming,
            payer,
            (language) => ({
              group: payer.groupNames ?? "",
              date: dateValue(billingDayOf(month), language),
              due_date: dateValue(dueDate(month, settings.dueDay), language),
            }),
            dedupeKey.paymentUpcoming(payer.id, month, daysBefore),
          );
          if (message) count(await deliver(deps.log, deps.providers, message, { now: () => now }));
        }
      }
    }
  }

  // ── Payment due and overdue ──
  const previous = shiftMonth(clock.month, -1);
  const dueToday = paymentMessageDue(clock, `${clock.month}-${String(settings.billingDay).padStart(2, "0")}`, quiet);
  // An overdue reminder belongs to this month's fee or, late in its cycle, last month's.
  const overdue = [clock.month, previous]
    .map((month) => ({ month, number: overdueNumber(clock.day, month, settings.dueDay) }))
    .filter((entry) => entry.number !== null && paymentMessageDue(clock, clock.day, quiet));

  if (dueToday || overdue.length > 0) {
    for (const student of await deps.data.debtors()) {
      if (student.debt <= 0) continue;
      const planned: Array<Outgoing | null> = [];
      if (dueToday && student.chargedMonths.includes(clock.month)) {
        planned.push(
          paymentMessage(templates, settings, "payment_due", student, clock.month, dedupeKey.paymentDue(student.id, clock.month)),
        );
      }
      for (const { month, number } of overdue) {
        if (!student.chargedMonths.includes(month)) continue;
        planned.push(
          paymentMessage(
            templates,
            settings,
            "payment_overdue",
            student,
            month,
            dedupeKey.paymentOverdue(student.id, month, number!),
          ),
        );
      }
      for (const message of planned) {
        if (message) count(await deliver(deps.log, deps.providers, message, { now: () => now }));
      }
    }
  }

  // ── Lesson reminders ──
  const horizon = tashkentNow(new Date(now.getTime() + settings.lessonReminderHours * 60 * 60 * 1000));
  const days = [...new Set([clock.day, horizon.day])];
  const lessonsQuiet = isQuiet(clock.time, quiet.from, quiet.to);
  for (const lesson of await deps.data.lessons(days)) {
    const startsAt = Date.parse(`${lesson.lessonDate}T${lesson.startTime}:00+05:00`);
    const minutesUntil = (startsAt - now.getTime()) / 60_000;
    if (!lessonReminderDue(minutesUntil, settings.lessonReminderHours)) continue;
    for (const student of lesson.students) {
      // By push when the student has the app; a reminder in quiet hours is not pushed either.
      if (deps.app && !lessonsQuiet) {
        const outcome = await deps.app(student.id, "lesson_reminder", dedupeKey.lesson(lesson.lessonId, student.id), (language) =>
          compose(templates, "lesson_reminder", "telegram", language, {
            student: student.fullName,
            group: lesson.groupName,
            time: lesson.startTime,
            centre: settings.centreName,
          }),
        );
        if (handledInApp(outcome)) {
          count(outcome === "pushed" ? "sent" : "duplicate");
          continue;
        }
      }
      const target = chooseChannel("lesson_reminder", student);
      if (!target) continue;
      const body = compose(templates, "lesson_reminder", target.channel, target.language ?? student.language, {
        student: student.fullName,
        group: lesson.groupName,
        time: lesson.startTime,
        centre: settings.centreName,
      });
      if (body === null) continue;
      const message: Outgoing = {
        studentId: student.id,
        type: "lesson_reminder",
        channel: target.channel,
        recipient: target.recipient,
        body,
        dedupeKey: dedupeKey.lesson(lesson.lessonId, student.id),
      };
      // A reminder that would land in quiet hours is written down and not sent.
      count(lessonsQuiet ? await skip(deps.log, message) : await deliver(deps.log, deps.providers, message, { now: () => now }));
    }
  }

  return summary;
}
