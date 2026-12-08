import {
  notifyAccount,
  type AppAccount,
  type AppNotifyDeps,
  type AppTexts,
} from "./app-notify.ts";
import { deliver, type MessageLog } from "./deliver.ts";
import type { ChatLink } from "./rules.ts";
import type {
  AlertButton,
  AlertSender,
  StaffLanguage,
  StaffTexts,
} from "./staff-alerts.ts";
import type { Language, Providers } from "./types.ts";

// Messages about group tests — docs/STUDENT_APP_SPEC.md → "Rules → Topic tests".
//   - A test is given: every student of the group with the app gets a push
//     that opens the test.
//   - A test is over: each student gets their result in the app, the parent
//     gets it in their Telegram chat, and the group's teacher, the owner and
//     managers get a summary on Telegram. No SMS.
// Sent at once, in quiet hours too: the teacher chose the time. Every message
// has a dedupe key, so asking twice tells nobody twice.

export type TestKind = "topic" | "vocabulary";

export type TestInfo = {
  id: string;
  groupId: string;
  groupName: string;
  /** "1A" */
  book: string;
  topic: string;
  kind: TestKind;
  mode: "live" | "homework";
  questionCount: number;
  minutes: number;
  dueAt: Date;
  status: "open" | "closed";
};

export type TestStudent = {
  studentId: string;
  fullName: string;
  account: AppAccount | null;
  parentChat: ChatLink | null;
  /** Null when the student never opened the test. */
  result: { correct: number; coins: number } | null;
};

/** Staff who hear how a test went. `ownGroup` is the group's teacher: their button opens /my-groups. */
export type TestStaff = {
  id: string;
  chatId: number | string;
  language: StaffLanguage;
  ownGroup: boolean;
};

export interface TestNotifyDeps extends AppNotifyDeps {
  test(id: string): Promise<TestInfo | null>;
  /** The group's active students, and anyone else who took the test. */
  students(test: TestInfo): Promise<TestStudent[]>;
  staff(test: TestInfo): Promise<TestStaff[]>;
  centreName(): Promise<string>;
  /** The app's texts ("studentApp"), the bot's ("bot") for parents, and staff's ("staffBot"). */
  texts: AppTexts;
  parentTexts: (
    language: Language,
  ) => (key: string, values?: Record<string, string | number>) => string;
  staffTexts: StaffTexts;
  log: MessageLog;
  providers: Providers;
  telegram: AlertSender;
  appUrl: string | null;
  now?: () => Date;
}

export type TestPushSummary = {
  students: number;
  parents: number;
  staff: number;
  failed: number;
};

/** "1A · Topic name" */
const topicLabel = (test: TestInfo) => `${test.book} · ${test.topic}`;

const tashkent = (instant: Date) => {
  const local = new Date(instant.getTime() + 5 * 60 * 60 * 1000).toISOString();
  return `${local.slice(8, 10)}.${local.slice(5, 7)} ${local.slice(11, 16)}`;
};

/** A new test: one push per student with the app, opening the test. */
export async function pushTestAssigned(
  deps: TestNotifyDeps,
  testId: string,
): Promise<TestPushSummary> {
  const summary: TestPushSummary = {
    students: 0,
    parents: 0,
    staff: 0,
    failed: 0,
  };
  const test = await deps.test(testId);
  const now = (deps.now ?? (() => new Date()))();
  if (!test || test.status !== "open" || test.dueAt <= now) return summary;
  for (const student of await deps.students(test)) {
    if (!student.account) continue;
    const t = deps.texts(student.account.language);
    const values = {
      topic: topicLabel(test),
      count: test.questionCount,
      minutes: test.minutes,
      until: tashkent(test.dueAt),
    };
    const outcome = await notifyAccount(deps, student.account, {
      type: "test_assigned",
      title: t(`test.assigned.${test.kind}`),
      body: t(`test.assigned.${test.mode}`, values),
      // A tap opens the test itself.
      data: { screen: "test", test_id: test.id },
      dedupeKey: `test_assigned:${test.id}`,
    });
    if (outcome !== "duplicate") summary.students += 1;
  }
  return summary;
}

/** A test is over: results to students and parents, the summary to staff. */
export async function pushTestClosed(
  deps: TestNotifyDeps,
  testId: string,
): Promise<TestPushSummary> {
  const summary: TestPushSummary = {
    students: 0,
    parents: 0,
    staff: 0,
    failed: 0,
  };
  const test = await deps.test(testId);
  if (!test || test.status !== "closed") return summary;
  const students = await deps.students(test);
  const centre = await deps.centreName();
  const total = test.questionCount;

  for (const student of students) {
    if (student.account) {
      const t = deps.texts(student.account.language);
      const outcome = await notifyAccount(deps, student.account, {
        type: "test_result",
        title: t("test.result.title", { topic: topicLabel(test) }),
        body: student.result
          ? t("test.result.done", {
              correct: student.result.correct,
              total,
              coins: student.result.coins,
            })
          : t("test.result.missed"),
        data: { screen: "game" },
        dedupeKey: `test_result:${test.id}`,
      });
      if (outcome !== "duplicate") summary.students += 1;
    }
    if (student.parentChat) {
      const t = deps.parentTexts(student.parentChat.language);
      const values = {
        centre,
        student: student.fullName,
        topic: topicLabel(test),
        correct: student.result?.correct ?? 0,
        total,
      };
      const sent = await deliver(deps.log, deps.providers, {
        studentId: student.studentId,
        type: "test_result",
        channel: "telegram",
        recipient: String(student.parentChat.chatId),
        body: t(
          student.result ? "test.result.done" : "test.result.missed",
          values,
        ),
        dedupeKey: `test_result:${test.id}:${student.studentId}`,
      });
      if (sent === "sent") summary.parents += 1;
      else if (sent === "failed") summary.failed += 1;
    }
  }

  const taken = students.filter((student) => student.result);
  const average =
    taken.length === 0
      ? 0
      : Math.round(
          (taken.reduce((sum, student) => sum + student.result!.correct, 0) /
            taken.length) *
            10,
        ) / 10;
  const now = (deps.now ?? (() => new Date()))();
  for (const person of await deps.staff(test)) {
    const t = deps.staffTexts(person.language);
    const body = [
      t("testFinished"),
      `${test.groupName} · ${topicLabel(test)}`,
      t("testTaken", { finished: taken.length, students: students.length }),
      t("testAverage", { average, total }),
    ].join("\n");
    const recipient = String(person.chatId);
    const id = await deps.log.begin(
      {
        studentId: null,
        staffId: person.id,
        type: "staff_test_finished",
        channel: "telegram",
        recipient,
        body,
        dedupeKey: `staff_test_finished:${test.id}:${person.id}`,
      },
      "queued",
    );
    if (id === null) continue;
    const path = person.ownGroup
      ? `my-groups/${test.groupId}`
      : `groups/${test.groupId}?tab=tests`;
    // Telegram accepts only public https links on a button.
    const buttons: AlertButton[][] = deps.appUrl?.startsWith("https://")
      ? [
          [
            {
              text: t("open"),
              url: `${deps.appUrl}/${person.language}/${path}`,
            },
          ],
        ]
      : [];
    const result = await deps.telegram.sendWithButtons(
      recipient,
      body,
      buttons,
    );
    await deps.log.finish(id, {
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : result.error,
      sentAt: result.ok ? now.toISOString() : null,
    });
    summary[result.ok ? "staff" : "failed"] += 1;
  }
  return summary;
}
