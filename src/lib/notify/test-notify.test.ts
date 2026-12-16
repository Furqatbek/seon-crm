import { describe, expect, it } from "vitest";

import type { AppAccount, AppNotification, AppNotifyStore } from "./app-notify.ts";
import type { MessageLog, Outgoing } from "./deliver.ts";
import type { PushMessage, PushSender } from "./fcm.ts";
import { pushTestAssigned, pushTestClosed, type TestInfo, type TestNotifyDeps, type TestStaff, type TestStudent } from "./test-notify.ts";
import type { Providers } from "./types.ts";

// docs/STUDENT_APP_SPEC.md → "Rules → Topic tests": who is told when a group test is given and when it is over.

const now = new Date("2026-12-08T10:00:00Z");
const account = (profileId: string, language: AppAccount["language"] = "uz"): AppAccount => ({ profileId, language, messageLanguage: "uz", tokens: [`token-${profileId}`] });
const test = (changes: Partial<TestInfo> = {}): TestInfo => ({
  id: "test-1",
  groupId: "group-1",
  groupName: "TOPIK I A",
  book: "1A",
  topic: "Salomlashish",
  kind: "vocabulary",
  mode: "live",
  questionCount: 10,
  minutes: 5,
  dueAt: new Date(now.getTime() + 5 * 60_000),
  status: "open",
  ...changes,
});
const students: TestStudent[] = [
  { studentId: "s-1", fullName: "Aziza Karimova", account: account("p-1", "ko"), parentChat: { chatId: 501, language: "ru" }, result: { correct: 8, coins: 8 } },
  { studentId: "s-2", fullName: "Jasur Toshev", account: account("p-2"), parentChat: null, result: { correct: 5, coins: 5 } },
  { studentId: "s-3", fullName: "Malika Yusupova", account: null, parentChat: { chatId: 503, language: "uz" }, result: null },
];
const staff: TestStaff[] = [
  { id: "owner", chatId: 900, language: "en", ownGroup: false },
  { id: "teacher", chatId: 901, language: "uz", ownGroup: true },
];

function world(found: TestInfo | null) {
  const rows: Array<{ profileId: string } & AppNotification> = [];
  const pushed: Array<{ token: string } & PushMessage> = [];
  const logged: Outgoing[] = [];
  const telegram: Array<{ recipient: string; body: string; url?: string }> = [];
  const store: AppNotifyStore = {
    accountOfStudent: async () => null,
    insert: async (profileId, notification) =>
      rows.some((row) => row.profileId === profileId && row.dedupeKey === notification.dedupeKey) ? false : (rows.push({ profileId, ...notification }), true),
    dropToken: async () => {},
  };
  const push: PushSender = { send: async (token, message) => (pushed.push({ token, ...message }), { ok: true }) };
  const log: MessageLog = {
    begin: async (message) => (logged.some((row) => row.dedupeKey === message.dedupeKey) ? null : String(logged.push(message))),
    finish: async () => {},
  };
  const providers = {
    telegram: { channel: "telegram", send: async (recipient: string, body: string) => (telegram.push({ recipient, body }), { ok: true }) },
    sms: { channel: "sms", send: async () => ({ ok: false, error: "no sms" }) },
  } as Providers;
  const say = (scope: string) => (language: string) => (key: string, values?: Record<string, string | number>) =>
    `${scope}:${language}:${key}:${Object.values(values ?? {}).join(",")}`;
  const deps: TestNotifyDeps = {
    store,
    push,
    test: async () => found,
    students: async () => students,
    staff: async () => staff,
    centreName: async () => "Seon",
    texts: say("app"),
    parentTexts: say("bot"),
    staffTexts: say("staff"),
    log,
    providers,
    telegram: { sendWithButtons: async (recipient, body, buttons) => (telegram.push({ recipient, body, url: buttons?.[0]?.[0]?.url }), { ok: true }) },
    appUrl: "https://crm.example",
    now: () => now,
  };
  return { deps, rows, pushed, logged, telegram };
}

describe("a group test is given", () => {
  it("pushes every student who has the app, in the app's language, and the tap opens the test", async () => {
    const { deps, pushed, telegram } = world(test());
    expect(await pushTestAssigned(deps, "test-1")).toEqual({ students: 2, parents: 0, staff: 0, failed: 0 });
    expect(pushed).toEqual([
      { token: "token-p-1", title: "app:ko:test.assigned.vocabulary:", body: "app:ko:test.assigned.live:1A · Salomlashish,10,5,08.12 15:05", data: { type: "test_assigned", screen: "test", test_id: "test-1" } },
      { token: "token-p-2", title: "app:uz:test.assigned.vocabulary:", body: "app:uz:test.assigned.live:1A · Salomlashish,10,5,08.12 15:05", data: { type: "test_assigned", screen: "test", test_id: "test-1" } },
    ]);
    // Parents and staff hear only when it is over.
    expect(telegram).toEqual([]);
  });

  it("homework says so, and nobody is told twice", async () => {
    const { deps, pushed } = world(test({ mode: "homework" }));
    await pushTestAssigned(deps, "test-1");
    expect(pushed[0].body).toContain("test.assigned.homework");
    expect(await pushTestAssigned(deps, "test-1")).toEqual({ students: 0, parents: 0, staff: 0, failed: 0 });
    expect(pushed).toHaveLength(2);
  });

  it("says nothing about a test that is closed, past its time or unknown", async () => {
    for (const found of [test({ status: "closed" }), test({ dueAt: now }), null]) {
      const { deps, pushed } = world(found);
      await pushTestAssigned(deps, "test-1");
      expect(pushed).toEqual([]);
    }
  });
});

describe("a group test is over", () => {
  it("tells each student, each parent on Telegram, and the teacher, the owner and managers", async () => {
    const { deps, rows, telegram, logged } = world(test({ status: "closed" }));
    expect(await pushTestClosed(deps, "test-1")).toEqual({ students: 2, parents: 2, staff: 2, failed: 0 });

    expect(rows.map((row) => [row.profileId, row.type, row.body])).toEqual([
      ["p-1", "test_result", "app:ko:test.result.done:8,10,8"],
      ["p-2", "test_result", "app:uz:test.result.done:5,10,5"],
    ]);
    // Parents: in the language of their chat; a student who never opened it is reported as such.
    expect(telegram.slice(0, 2)).toEqual([
      { recipient: "501", body: "bot:ru:test.result.done:Seon,Aziza Karimova,1A · Salomlashish,8,10" },
      { recipient: "503", body: "bot:uz:test.result.missed:Seon,Malika Yusupova,1A · Salomlashish,0,10" },
    ]);
    // Staff: 2 of 3 took it, 6.5 on average; the teacher's button opens their own page.
    expect(telegram.slice(2)).toEqual([
      { recipient: "900", url: "https://crm.example/en/groups/group-1?tab=tests", body: ["staff:en:testFinished:", "TOPIK I A · 1A · Salomlashish", "staff:en:testTaken:2,3", "staff:en:testAverage:6.5,10"].join("\n") },
      { recipient: "901", url: "https://crm.example/uz/my-groups/group-1", body: expect.stringContaining("staff:uz:testTaken:2,3") },
    ]);
    expect(logged.map((row) => row.type)).toEqual(["test_result", "test_result", "staff_test_finished", "staff_test_finished"]);
    expect(logged.every((row) => row.channel === "telegram")).toBe(true);
  });

  it("is told once, however many times it is asked for", async () => {
    const { deps, telegram, pushed } = world(test({ status: "closed" }));
    await pushTestClosed(deps, "test-1");
    expect(await pushTestClosed(deps, "test-1")).toEqual({ students: 0, parents: 0, staff: 0, failed: 0 });
    expect(telegram).toHaveLength(4);
    expect(pushed).toHaveLength(2);
  });

  it("says nothing while the test is still open", async () => {
    const { deps, telegram, rows } = world(test());
    await pushTestClosed(deps, "test-1");
    expect([telegram, rows]).toEqual([[], []]);
  });
});
