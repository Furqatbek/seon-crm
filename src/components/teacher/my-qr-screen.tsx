"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { QrCode } from "@/components/students/qr-code";
import { PageHeader } from "@/components/ui/page-header";
import { secondsLeftInStep, teacherQrCode } from "@/lib/domain/teacher-qr";
import type { TeacherQrSecret } from "@/lib/teacher-checkin/actions";
import type { TeacherVisit } from "@/lib/teacher-checkin/queries";

import { TeacherVisits } from "./teacher-visits";

/**
 * The teacher's code for the reception scanner. It is made here, from the
 * teacher's secret, and changes every 30 seconds, so a photo of it is of no
 * use a minute later. Time is the server's: the device's own clock may be wrong.
 */
function LiveCode({ secret }: { secret: TeacherQrSecret }) {
  const t = useTranslations("myQr");
  const [shown, setShown] = useState<{ code: string; seconds: number } | null>(null);

  useEffect(() => {
    // How far this device's clock is from the server's.
    const offset = Date.parse(secret.serverNow) - Date.now();
    let current = true;
    const tick = async () => {
      const now = new Date(Date.now() + offset);
      const code = await teacherQrCode(secret.secret, secret.teacherId, now);
      if (current) setShown({ code, seconds: secondsLeftInStep(now) });
    };
    void tick();
    const timer = setInterval(() => void tick(), 1000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [secret]);

  return (
    <div className="flex flex-col items-center gap-3" data-slot="my-qr">
      {/* Black on white in both themes: a scanner reads nothing else as surely. */}
      <div className="rounded-card border border-border bg-qr-paper p-4 text-qr-ink">
        {shown ? <QrCode value={shown.code} label={t("codeLabel")} className="size-64 max-w-full" /> : <div className="size-64 max-w-full" />}
      </div>
      <p className="numeric text-footnote text-text-secondary" aria-live="off">
        {shown ? t("refreshIn", { seconds: shown.seconds }) : " "}
      </p>
    </div>
  );
}

/** My QR code: the code to show at reception, and the teacher's own arrivals and leavings. */
export function MyQrScreen({ secret, visits }: { secret: TeacherQrSecret | null; visits: TeacherVisit[] }) {
  const t = useTranslations("myQr");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="flex flex-col gap-8">
        {secret ? <LiveCode secret={secret} /> : <p className="rounded-card border border-border px-4 py-6 text-center text-body text-text-secondary">{t("unavailable")}</p>}
        <section className="flex flex-col gap-3">
          <h2 className="text-headline text-text">{t("visits")}</h2>
          <TeacherVisits visits={visits} />
        </section>
      </div>
    </>
  );
}
