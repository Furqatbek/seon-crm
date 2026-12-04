import { LogIn, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { StatusPill } from "@/components/ui/status-pill";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Locale } from "@/i18n/routing";
import { formatDateTime } from "@/lib/format";
import type { TeacherVisit } from "@/lib/teacher-checkin/queries";

/** When a teacher came to the centre and left it, as reception's scanner wrote it down. A record only. */
export function TeacherVisits({ visits }: { visits: TeacherVisit[] }) {
  const t = useTranslations("teacherVisits");
  const locale = useLocale() as Locale;

  if (visits.length === 0) {
    return <p className="rounded-card border border-border px-4 py-6 text-center text-body text-text-secondary">{t("empty")}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("date")}</TableHead>
          <TableHead>{t("kind")}</TableHead>
          <TableHead>{t("by")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {visits.map((visit) => (
          <TableRow key={visit.id} data-visit={visit.kind}>
            <TableCell className="whitespace-nowrap numeric">{formatDateTime(visit.at, locale)}</TableCell>
            <TableCell>
              <span className="flex flex-wrap items-center gap-2">
                <StatusPill tone={visit.kind === "arrived" ? "success" : "neutral"}>
                  {visit.kind === "arrived" ? <LogIn aria-hidden className="size-3.5" /> : <LogOut aria-hidden className="size-3.5" />}
                  {t(`kinds.${visit.kind}`)}
                </StatusPill>
                {visit.lateMinutes ? <StatusPill tone="warning">{t("late", { minutes: visit.lateMinutes })}</StatusPill> : null}
              </span>
            </TableCell>
            <TableCell>{visit.scannedBy ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
