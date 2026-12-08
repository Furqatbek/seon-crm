import { notFound } from "next/navigation";

import { StudentCardSection } from "@/components/students/student-card-section";
import { initLocale, type LocaleParams } from "@/i18n/params";

// Development only: the student card block of a student's page, as the owner sees it.
export default async function DevStudentCardPage({ params }: LocaleParams) {
  if (process.env.NODE_ENV !== "development") notFound();
  await initLocale(params);
  return (
    <div className="mx-auto max-w-[1200px] p-4 sm:p-8">
      <StudentCardSection studentId="11111111-2222-4333-8444-555555555555" canReissue />
    </div>
  );
}
