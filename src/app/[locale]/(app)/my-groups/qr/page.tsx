import { Suspense } from "react";

import { MyQrScreen } from "@/components/teacher/my-qr-screen";
import { RecordSkeleton } from "@/components/ui/skeleton";
import { initLocale, type LocaleParams } from "@/i18n/params";
import { getTeacherUser } from "@/lib/auth";
import { getTeacherQrSecret } from "@/lib/teacher-checkin/actions";
import { getTeacherVisits } from "@/lib/teacher-checkin/queries";

// The signed-in teacher's code for the reception scanner, and their own visits.
async function MyQr() {
  const user = await getTeacherUser();
  if (!user) return null;
  const [secret, visits] = await Promise.all([getTeacherQrSecret(), getTeacherVisits(user.teacherId)]);
  return <MyQrScreen secret={secret} visits={visits} />;
}

export default async function MyQrPage({ params }: LocaleParams) {
  await initLocale(params);
  return (
    <Suspense fallback={<RecordSkeleton />}>
      <MyQr />
    </Suspense>
  );
}
