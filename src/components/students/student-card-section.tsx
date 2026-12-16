"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { reissueStudentBadge } from "@/lib/badges/actions";

/**
 * The student's printed card on their page: the PDF (front and back) to
 * download, and for the owner a new code when a card is lost.
 */
export function StudentCardSection({ studentId, canReissue }: { studentId: string; canReissue: boolean }) {
  const t = useTranslations("studentCard");
  const tCommon = useTranslations("common");
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();

  function reissue() {
    startTransition(async () => {
      const result = await reissueStudentBadge(studentId);
      setConfirm(false);
      if (result.ok) toast(t("reissued"));
      else toast.error(t(`errors.${result.error}`));
    });
  }

  return (
    <section className="flex flex-col items-start gap-4 rounded-card border border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6" data-slot="student-card">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-headline text-text">{t("title")}</h2>
        <p className="text-footnote text-text-secondary">{t("hint")}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button asChild variant="secondary">
          <a href={`/api/badges/students?student=${studentId}`} download>
            <Download aria-hidden />
            {t("download")}
          </a>
        </Button>
        {canReissue ? (
          <Button variant="destructive" onClick={() => setConfirm(true)}>
            {t("reissue")}
          </Button>
        ) : null}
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
