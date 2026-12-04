"use client";

import { CheckinScreen, type CheckinActions } from "@/components/checkin/checkin-screen";
import { BadgeSheet, TeacherBadge } from "@/components/teachers/teacher-badge";
import type { CheckinResult, CheckinVisit } from "@/lib/checkin/types";

const arrived: CheckinVisit = {
  ok: true,
  kind: "arrived",
  repeat: false,
  time: "14:52",
  student: { id: "s-1", name: "Aziza Karimova", photoUrl: null },
  lessons: [
    { group: "TOPIK II · Kechki", start_time: "15:00", end_time: "16:30", room: "3", exam: false },
    { group: "Matematika · Shanba", start_time: "17:00", end_time: "18:30", room: null, exam: true },
  ],
  debt: true,
  who: "student",
  lateMinutes: null,
};
const left: CheckinVisit = { ...arrived, kind: "left", time: "18:34", debt: false, lessons: [] };
const teacher: CheckinVisit = {
  ...arrived,
  who: "teacher",
  student: { id: "t-1", name: "Malika Tursunova", photoUrl: null },
  time: "15:12",
  debt: false,
  lateMinutes: 12,
  lessons: [{ group: "TOPIK II · Kechki", start_time: "15:00", end_time: "16:30", room: "3", exam: false }],
};

const STATES: Record<string, CheckinResult | null> = {
  idle: null,
  search: null,
  arrived,
  left,
  teacher,
  error: { ok: false, error: "expired" },
};

const actions: CheckinActions = {
  scan: async () => arrived,
  search: async () => [
    { id: "s-1", name: "Aziza Karimova", groups: "TOPIK II · Kechki, Matematika · Shanba" },
    { id: "s-2", name: "Azizbek Tursunov", groups: "TOPIK I · Ertalabki" },
    { id: "s-3", name: "Aziza Yoʻldosheva", groups: null },
  ],
  byHand: async () => left,
};

export function CheckinPreview({ state }: { state: string }) {
  // The badge on a teacher's page, and the page that prints it.
  if (state === "badge") {
    return (
      <div className="mx-auto flex max-w-[900px] flex-col gap-8 p-4 sm:p-8">
        <TeacherBadge teacherId="t-1" code="t2.11111111-2222-4333-8444-555555555555.0123456789abcdef0123456789abcdef" canReissue />
        <BadgeSheet teacherName="Malika Tursunova" centreName="Seon Topik" code="t2.11111111-2222-4333-8444-555555555555.0123456789abcdef0123456789abcdef" />
      </div>
    );
  }

  return (
    <CheckinScreen
      centreName="Seon Topik"
      actions={actions}
      exit={{ href: "#", kind: state === "left" ? "back" : "signOut" }}
      initial={STATES[state] ?? null}
      camera={false}
      // The card stays for the screenshot.
      cardMs={600_000}
    />
  );
}
