import { deliver, type Delivery, type MessageLog } from "./deliver.ts";
import { compose, tashkentNow, type Template } from "./reminders.ts";
import { parentRoute, type ChatLink } from "./rules.ts";
import { parentValue } from "./templates.ts";
import type { Language } from "./types.ts";
import type { Providers } from "./types.ts";

// The parent's message when reception scans a student in or out —
// docs/STUDENT_APP_SPEC.md → "Rules → QR check-in". Sent at once, in quiet
// hours too; the owner can switch it off. By SMS to the parent's phone when
// that switch is on; otherwise to the parent's Telegram chat.

export type Visit = {
  visitId: string;
  studentId: string;
  studentName: string;
  kind: "arrived" | "left";
  at: Date;
};

export interface VisitMessageDeps {
  /** Settings → Notifications → Arrival and leaving messages to parents. */
  enabled(): Promise<boolean>;
  centreName(): Promise<string>;
  /** Settings → Notifications → by SMS. */
  bySms(): Promise<boolean>;
  parentChat(studentId: string): Promise<ChatLink | null>;
  /** The parent's name and phone, the student's own phone and language. */
  student(studentId: string): Promise<{ parentName: string | null; parentPhone: string | null; phone: string | null; language: Language } | null>;
  templates(): Promise<readonly Template[]>;
  log: MessageLog;
  providers: Providers;
}

export type VisitMessageResult = Delivery | "off" | "no_chat" | "no_template";

/** One visit, one message: scanning the same visit again sends nothing more. */
export const visitDedupeKey = (visitId: string) => `visit:${visitId}`;

export async function sendVisitMessage(deps: VisitMessageDeps, visit: Visit): Promise<VisitMessageResult> {
  if (!(await deps.enabled())) return "off";
  const [chat, student, bySms] = await Promise.all([deps.parentChat(visit.studentId), deps.student(visit.studentId), deps.bySms()]);
  const target = parentRoute({ studentChat: null, parentChat: chat, parentPhone: student?.parentPhone ?? null, phone: student?.phone ?? null }, bySms);
  if (!target) return "no_chat";
  const type = visit.kind === "arrived" ? "visit_arrived" : "visit_left";
  const language = target.language ?? student?.language ?? "uz";
  const body = compose(await deps.templates(), type, target.channel, language, {
    parent: parentValue(student?.parentName, language),
    student: visit.studentName,
    time: tashkentNow(visit.at).time,
    centre: await deps.centreName(),
  });
  if (!body) return "no_template";
  return deliver(deps.log, deps.providers, {
    studentId: visit.studentId,
    type,
    channel: target.channel,
    recipient: target.recipient,
    body,
    dedupeKey: visitDedupeKey(visit.visitId),
  });
}
