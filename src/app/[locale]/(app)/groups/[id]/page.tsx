import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { GroupAttendanceTab } from "@/components/groups/group-attendance-tab";
import { GroupLessonsTab } from "@/components/groups/group-lessons-tab";
import { GroupScreen } from "@/components/groups/group-screen";
import { GroupStudentsTab } from "@/components/groups/group-students-tab";
import { BoardPeriodControl, Leaderboard } from "@/components/points/leaderboard";
import { GroupTrialsTab } from "@/components/groups/group-trials-tab";
import { GroupTests } from "@/components/tests/group-tests";
import { RecordSkeleton } from "@/components/ui/skeleton";
import { routing } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth";
import { getGroupCoins } from "@/lib/coins/queries";
import { attendanceLock, attendanceRate } from "@/lib/domain/attendance";
import { balanceState } from "@/lib/domain/ledger";
import { addDays, shiftMonth, tashkentDate } from "@/lib/domain/time";
import {
  getGroup,
  getGroupMonth,
  getGroupStudents,
  getGroupTrials,
  getLessonSheet,
  getOpenGroups,
  getRoomOptions,
  getTeacherOptions,
  type OpenGroup,
  type TeacherOption,
} from "@/lib/groups/queries";
import { getLeaderboard, getPointsSettings } from "@/lib/points/queries";
import { firstValues, type SearchParams } from "@/lib/search-params";
import { getCentreBilling } from "@/lib/students/queries";
import { getGroupTests, getTopics } from "@/lib/tests/queries";
import { groupSearchSchema } from "@/lib/validation/groups";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: SearchParams;
};

async function Students({
  group,
  openGroups,
  today,
}: {
  group: { id: string; name: string };
  openGroups: OpenGroup[];
  today: string;
}) {
  const [students, billing, coins] = await Promise.all([
    getGroupStudents(group.id),
    getCentreBilling(),
    getGroupCoins(group.id),
  ]);
  const coinsOf = new Map(coins.map((row) => [row.studentId, row]));
  return (
    <GroupStudentsTab
      group={group}
      openGroups={openGroups}
      today={today}
      rows={students.map(({ marks, ...row }) => ({
        ...row,
        rate: attendanceRate(marks),
        coins: coinsOf.get(row.student.id) ?? { earned: 0, balance: 0, rank: 0 },
        balanceState: balanceState(row.balance, {
          today,
          dueDay: billing.dueDay,
          oldestUnpaidMonth: row.oldestUnpaidMonth,
        }),
      }))}
    />
  );
}

async function Attendance({ groupId, month, currentMonth }: { groupId: string; month: string; currentMonth: string }) {
  const data = await getGroupMonth(groupId, month);
  const counted = data.lessons.filter((lesson) => lesson.status !== "cancelled");
  const rates = Object.fromEntries(
    data.students.map((student) => [
      student.id,
      attendanceRate(counted.flatMap((lesson) => data.marks[`${lesson.id}:${student.id}`] ?? [])),
    ]),
  );
  return (
    <GroupAttendanceTab
      month={month}
      currentMonth={currentMonth}
      maxMonth={shiftMonth(currentMonth, 1)}
      data={data}
      rates={rates}
    />
  );
}

async function Lessons({
  groupId,
  groupTeacherId,
  month,
  currentMonth,
  teachers,
}: {
  groupId: string;
  groupTeacherId: string;
  month: string;
  currentMonth: string;
  teachers: TeacherOption[];
}) {
  const { lessons } = await getGroupMonth(groupId, month);
  return (
    <GroupLessonsTab
      month={month}
      currentMonth={currentMonth}
      maxMonth={shiftMonth(currentMonth, 1)}
      lessons={lessons}
      teachers={teachers}
      groupTeacherId={groupTeacherId}
    />
  );
}

async function Trials({ groupId }: { groupId: string }) {
  return <GroupTrialsTab visitors={await getGroupTrials(groupId, new Date())} />;
}

/** The group's topic tests: start one, and see how each went. */
async function Tests({ groupId, open, today }: { groupId: string; open: boolean; today: string }) {
  const [tests, topics, settings] = await Promise.all([getGroupTests(groupId), getTopics(), getPointsSettings()]);
  return (
    <GroupTests
      groupId={groupId}
      tests={tests ?? []}
      topics={topics}
      defaults={{ questions: settings.test_questions, secondsPerQuestion: settings.test_seconds_per_question }}
      tomorrow={addDays(today, 1)}
      canStart={open}
    />
  );
}

async function Group({ params, searchParams }: Props) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (!z.uuid().safeParse(id).success) notFound();

  const user = await getCurrentUser();
  if (!user) return null;
  const search = groupSearchSchema.parse(firstValues(await searchParams));

  const [group, teachers, rooms, openGroups, lesson] = await Promise.all([
    getGroup(id),
    getTeacherOptions(),
    getRoomOptions(),
    getOpenGroups(),
    search.lesson ? getLessonSheet(search.lesson) : null,
  ]);
  if (!group) notFound();

  const today = tashkentDate(new Date());
  const currentMonth = today.slice(0, 7);
  // Lessons exist up to the end of next month.
  const month = search.month && search.month <= shiftMonth(currentMonth, 1) ? search.month : currentMonth;

  return (
    <GroupScreen
      group={group}
      role={user.role}
      tab={search.tab}
      today={today}
      teachers={teachers}
      rooms={rooms}
      openGroups={openGroups}
      // A lesson of another group does not open here.
      lesson={lesson?.group.id === group.id ? lesson : null}
      lessonLock={
        lesson
          ? attendanceLock({ lessonDate: lesson.lesson_date, status: lesson.status, today })
          : null
      }
    >
      {search.tab === "students" ? (
        <Students group={{ id: group.id, name: group.name }} openGroups={openGroups} today={today} />
      ) : null}
      {search.tab === "attendance" ? (
        <Attendance groupId={group.id} month={month} currentMonth={currentMonth} />
      ) : null}
      {search.tab === "lessons" ? (
        <Lessons
          groupId={group.id}
          groupTeacherId={group.teacher_id}
          month={month}
          currentMonth={currentMonth}
          teachers={teachers}
        />
      ) : null}
      {search.tab === "tests" ? <Tests groupId={group.id} open={group.status !== "finished"} today={today} /> : null}
      {search.tab === "leaderboard" ? (
        <Board groupId={group.id} period={search.period} month={month > currentMonth ? currentMonth : month} currentMonth={currentMonth} />
      ) : null}
      {search.tab === "trials" ? <Trials groupId={group.id} /> : null}
    </GroupScreen>
  );
}

async function Board({
  groupId,
  period,
  month,
  currentMonth,
}: {
  groupId: string;
  period: "month" | "all";
  month: string;
  currentMonth: string;
}) {
  const rows = await getLeaderboard({ groupId, period, month });
  return (
    <div className="flex flex-col gap-4">
      <BoardPeriodControl period={period} month={month} currentMonth={currentMonth} />
      <Leaderboard rows={rows ?? []} staff />
    </div>
  );
}

// The id is only known at request time, so the whole page streams in.
export default function GroupPage(props: Props) {
  return (
    <Suspense fallback={<RecordSkeleton />}>
      <Group {...props} />
    </Suspense>
  );
}
