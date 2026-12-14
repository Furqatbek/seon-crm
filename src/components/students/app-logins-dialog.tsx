"use client";

import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { UserRole } from "@/lib/auth";
import { getAppLogins, issueAppLogins, setSharedPassword, type AppLoginSummary } from "@/lib/app-logins/actions";

/**
 * Students → App logins — docs/STUDENT_APP_SPEC.md → "Rules → App logins from
 * the centre": the shared password (the owner sets it) and one button that
 * makes a login for every student who has none.
 */
export function AppLoginsDialog({ open, onClose, role }: { open: boolean; onClose: () => void; role: UserRole }) {
  const t = useTranslations("students.appLogins");
  const tCommon = useTranslations("common");
  const [summary, setSummary] = useState<AppLoginSummary | null>(null);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, startTransition] = useTransition();
  const owner = role === "owner";

  useEffect(() => {
    if (!open) return;
    let current = true;
    void getAppLogins().then((result) => {
      if (!current) return;
      if (!result.ok) return setProblem(t(`errors.${result.error}`));
      setSummary(result.summary);
      setPassword(result.summary.sharedPassword ?? "");
    });
    return () => {
      current = false;
    };
  }, [open, t]);

  function close() {
    if (busy) return;
    setProblem(null);
    setProgress(null);
    onClose();
  }

  function save() {
    setProblem(null);
    startTransition(async () => {
      const result = await setSharedPassword(password);
      if (!result.ok) return setProblem(t(`errors.${result.error}`));
      setSummary((now) => (now ? { ...now, sharedPassword: password } : now));
      toast(t("saved"));
    });
  }

  function create() {
    setProblem(null);
    startTransition(async () => {
      let made = 0;
      let failed = 0;
      setProgress(0);
      // A batch at a time, until none is left or a batch makes nothing.
      for (;;) {
        const result = await issueAppLogins();
        if (!result.ok) {
          setProblem(t(`errors.${result.error}`));
          break;
        }
        made += result.made;
        failed += result.failed;
        setProgress(made);
        if (result.left === 0 || result.made === 0) break;
      }
      setProgress(null);
      const fresh = await getAppLogins();
      if (fresh.ok) setSummary(fresh.summary);
      if (made > 0) toast(t("made", { count: made }));
      if (failed > 0) setProblem(t("failed", { count: failed }));
    });
  }

  const saved = summary?.sharedPassword ?? null;
  const skipped = summary ? summary.noPhone + summary.sharedPhone + summary.phoneTaken : 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent data-app-logins>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field label={t("password")} htmlFor="app-shared-password">
            <div className="flex gap-2">
              <Input
                id="app-shared-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                readOnly={!owner}
                autoComplete="off"
                minLength={8}
                maxLength={72}
                className="numeric"
              />
              {owner ? (
                <Button variant="secondary" onClick={save} disabled={busy || password.length < 8 || password === saved}>
                  {tCommon("save")}
                </Button>
              ) : null}
            </div>
            <p className="text-footnote text-text-secondary">{owner ? t("passwordHint") : t("passwordOwnerOnly")}</p>
          </Field>
          {summary ? (
            <div className="flex flex-col gap-1 rounded-card border border-border p-4 text-body text-text" data-app-logins-ready={summary.ready}>
              <p>{t("ready", { count: summary.ready })}</p>
              {skipped > 0 ? (
                <p className="text-footnote text-text-secondary">
                  {t("skipped", { noPhone: summary.noPhone, sharedPhone: summary.sharedPhone, phoneTaken: summary.phoneTaken })}
                </p>
              ) : null}
              {progress !== null ? (
                <p role="status" className="text-footnote text-text-secondary">
                  {t("progress", { count: progress })}
                </p>
              ) : null}
            </div>
          ) : null}
          {problem ? (
            <p role="alert" className="text-footnote text-danger">
              {problem}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={close} disabled={busy}>
            {tCommon("close")}
          </Button>
          <Button variant="primary" onClick={create} disabled={busy || !saved || !summary || summary.ready === 0}>
            <KeyRound aria-hidden />
            {t("create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
