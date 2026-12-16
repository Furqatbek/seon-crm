import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { BadgeSheet } from "@/components/teachers/teacher-badge";
import { routing } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth";
import { getCentreName } from "@/lib/centre";
import { createClient } from "@/lib/supabase/server";
import { getTeacherBadgeCode } from "@/lib/teacher-checkin/queries";

type Props = { params: Promise<{ locale: string; id: string }> };

// A teacher's badge on a page of its own, to print: for the owner and
// managers. The database gives the code to nobody else.
async function Badge({ params }: Props) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}`);

  const supabase = await createClient();
  const [teacher, code, name] = await Promise.all([
    supabase?.from("teachers").select("full_name").eq("id", id).is("archived_at", null).maybeSingle(),
    getTeacherBadgeCode(id),
    getCentreName(),
  ]);
  if (!teacher?.data || !code) notFound();
  const centreName = name ?? (await getTranslations({ locale, namespace: "app" }))("name");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg p-6 print:block print:min-h-0 print:p-0">
      <BadgeSheet teacherName={teacher.data.full_name} centreName={centreName} code={code} />
    </main>
  );
}

export default function TeacherBadgePage(props: Props) {
  return (
    <Suspense fallback={<div className="h-dvh bg-bg" />}>
      <Badge {...props} />
    </Suspense>
  );
}
