import { notFound } from "next/navigation";
import { Suspense } from "react";

import { GroupTests } from "@/components/tests/group-tests";
import { TopicsScreen } from "@/components/tests/topics-screen";
import { PageHeader } from "@/components/ui/page-header";
import { initLocale, type LocaleParams } from "@/i18n/params";

import { sampleResults, sampleTests, sampleTopics, sampleWords } from "./sample";

type Props = LocaleParams & { searchParams: Promise<{ view?: string; role?: string; topic?: string }> };

async function Preview({ searchParams }: Pick<Props, "searchParams">) {
  const { view, role, topic } = await searchParams;
  const opened = sampleTopics.find((candidate) => candidate.id === topic);
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 p-4 sm:p-8">
      {view === "group" ? (
        <>
          <PageHeader title="TOPIK I · A1" />
          <GroupTests groupId="00000000-0000-4000-8000-000000000001" tests={sampleTests} topics={sampleTopics} defaults={{ questions: 10, secondsPerQuestion: 30 }} tomorrow="2026-12-09" canStart sampleResults={sampleResults} />
        </>
      ) : (
        <>
          <PageHeader title="Topics" />
          <TopicsScreen topics={sampleTopics} role={role === "teacher" ? "teacher" : role === "manager" ? "manager" : "owner"} open={opened?.id ?? null} words={opened ? sampleWords : null} />
        </>
      )}
    </div>
  );
}

// Development only: topics with their word lists, and a group's tests, with
// made-up data and no database. ?view=group, ?role=teacher, ?topic=t-1A-2
export default async function DevTestsPage({ params, searchParams }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  await initLocale(params);
  return (
    <Suspense fallback={null}>
      <Preview searchParams={searchParams} />
    </Suspense>
  );
}
