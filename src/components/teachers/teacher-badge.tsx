"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { QrCode } from "@/components/students/qr-code";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import { reissueTeacherBadge } from "@/lib/teacher-checkin/actions";

/**
 * The teacher's badge on their page: the fixed QR code reception scans when
 * the teacher arrives and leaves, a link to the page that prints it, and for
 * the owner a new code when a badge is lost.
 */
export function TeacherBadge({ teacherId, code, canReissue }: { teacherId: string; code: string; canReissue: boolean }) {
  const t = useTranslations("teacherBadge");
  const tCommon = useTranslations("common");
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();

  function reissue() {
    startTransition(async () => {
      const result = await reissueTeacherBadge(teacherId);
      setConfirm(false);
      if (result.ok) toast(t("reissued"));
      else toast.error(t(`errors.${result.error}`));
    });
  }

  return (
    <section className="flex flex-col items-start gap-4 rounded-card border border-border p-4 sm:flex-row sm:items-center sm:gap-6" data-slot="teacher-badge">
      {/* Black on white in both themes: a scanner reads nothing else as surely. */}
      <div className="rounded-control bg-qr-paper p-2 text-qr-ink">
        <QrCode value={code} label={t("codeLabel")} className="size-32" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-headline text-text">{t("title")}</h2>
          <p className="text-footnote text-text-secondary">{t("hint")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link href={`/teacher-badge/${teacherId}`} target="_blank">
              <Printer aria-hidden />
              {t("print")}
            </Link>
          </Button>
          {canReissue ? (
            <Button variant="destructive" onClick={() => setConfirm(true)}>
              {t("reissue")}
            </Button>
          ) : null}
        </div>
      </div>

      <Dialog open={confirm} onOpenChange={(next) => !next && setConfirm(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("reissueTitle")}</DialogTitle>
            <DialogDescription>{t("reissueBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              {tCommon("cancel")}
            </Button>
            <Button variant="destructive-fill" disabled={pending} onClick={reissue}>
              {t("reissue")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/**
 * The badge as it is printed: the centre, the teacher's name and the code,
 * the size of a bank card (85.6 × 54 mm). The Print button and the hint stay
 * on the screen and off the paper.
 */
export function BadgeSheet({ teacherName, centreName, code }: { teacherName: string; centreName: string; code: string }) {
  const t = useTranslations("teacherBadge");
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-2 print:hidden">
        <Button variant="primary" onClick={() => window.print()}>
          <Printer aria-hidden />
          {t("print")}
        </Button>
        <p className="max-w-md text-center text-footnote text-text-secondary">{t("printHint")}</p>
      </div>
      <div
        data-slot="badge-sheet"
        className="flex h-[54mm] w-[85.6mm] items-center gap-[4mm] rounded-card border border-border bg-qr-paper p-[4mm] text-qr-ink print:rounded-none"
      >
        <QrCode value={code} label={t("codeLabel")} className="size-[44mm] shrink-0" />
        <div className="flex min-w-0 flex-col gap-[1.5mm]">
          <span className="text-caption break-words">{centreName}</span>
          <span className="text-headline break-words">{teacherName}</span>
          <span className="text-caption">{t("role")}</span>
        </div>
      </div>
    </div>
  );
}
