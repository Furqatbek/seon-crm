import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { TopicsScreen } from "@/components/tests/topics-screen";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { initLocale, type LocaleParams } from "@/i18n/params";
import { getTeacherUser } from "@/lib/auth";
import { firstValues, type SearchParams } from "@/lib/search-params";
import { getTopics, getWords } from "@/lib/tests/queries";

// The course's books and topics for a teacher: what each topic has to build a
// test from, and the word lists, which teachers keep. Naming a topic is staff's.
async function Topics({ searchParams, title }: { searchParams: SearchParams; title: string }) {
  const user = await getTeacherUser();
  if (!user) return null;
  const open = firstValues(await searchParams).topic;
  const topics = await getTopics();
  const opened = topics.find((topic) => topic.id === open);
  return (
    <>
      <PageHeader title={title} />
      <TopicsScreen topics={topics} role="teacher" open={opened?.id ?? null} words={opened ? await getWords(opened.id) : null} />
    </>
  );
}

export default async function TeacherTopicsPage({ params, searchParams }: LocaleParams & { searchParams: SearchParams }) {
  const locale = await initLocale(params);
  const title = (await getTranslations({ locale, namespace: "nav" }))("topics");
  return (
    <Suspense fallback={<ListSkeleton title={title} />}>
      <Topics searchParams={searchParams} title={title} />
    </Suspense>
  );
}
