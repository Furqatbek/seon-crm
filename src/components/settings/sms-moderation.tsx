"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { statusOf, type ModerationStatus } from "@/lib/notify/moderation";
import { submitSmsForApproval, type SmsModeration } from "@/lib/notify/moderation-actions";

const TONE: Record<ModerationStatus, "neutral" | "warning" | "success" | "danger"> = {
  none: "neutral",
  inReview: "warning",
  approved: "success",
  advertising: "warning",
  rejected: "danger",
};

/**
 * Where an SMS text stands at Eskiz, and the button that sends it in. The
 * service delivers only texts it has approved. `moderation` is null when the
 * list could not be had; `disabled` while the text has changes not yet saved.
 */
export function SmsModerationStatus({
  body,
  moderation,
  disabled = false,
  label,
}: {
  body: string;
  moderation: SmsModeration | null;
  disabled?: boolean;
  /** What the text is, for a row that shows several: "Русский". */
  label?: string;
}) {
  const t = useTranslations("settings.moderation");
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (body.trim() === "") return null;
  if (!moderation) return <p className="text-footnote text-text-secondary">{t("unavailable")}</p>;

  const status: ModerationStatus = sent ? "inReview" : statusOf(moderation, body);
  function submit() {
    setProblem(null);
    startTransition(async () => {
      const result = await submitSmsForApproval(body);
      if (!result.ok) return setProblem(result.detail ?? t("failed"));
      setSent(true);
      toast(t("submitted"));
    });
  }

  return (
    <div className="flex flex-col gap-1" data-slot="sms-moderation" data-status={status}>
      <div className="flex flex-wrap items-center gap-2">
        {label ? <span className="text-footnote text-text-secondary">{label}</span> : null}
        <StatusPill tone={TONE[status]}>{t(`status.${status}`)}</StatusPill>
        {status === "none" || status === "rejected" ? (
          <Button variant="secondary" onClick={submit} disabled={pending || disabled}>
            {t("submit")}
          </Button>
        ) : null}
      </div>
      {status === "advertising" ? <p className="text-footnote text-text-secondary">{t("advertisingHint")}</p> : null}
      {disabled && (status === "none" || status === "rejected") ? <p className="text-footnote text-text-secondary">{t("saveFirst")}</p> : null}
      {problem ? (
        <p role="alert" className="text-footnote break-words text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
