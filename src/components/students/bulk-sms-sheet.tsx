"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Locale } from "@/i18n/routing";
import {
  continueBulkSms,
  getBulkSmsSetup,
  previewBulkSms,
  startBulkSms,
  type BulkSmsPreview,
  type BulkSmsSend,
  type BulkSmsSetup,
} from "@/lib/bulk-sms/actions";
import { formatDateTime } from "@/lib/format";
import { bulkSmsSchema, type BulkSmsErrorKey, type BulkSmsFailure, type BulkSmsInput } from "@/lib/validation/bulk-sms";

type GroupOption = { id: string; name: string };
/** A send under way: how far it got. */
type Progress = { total: number; sent: number; failed: number; waiting: number };

function Failure({ failure }: { failure: BulkSmsFailure | null }) {
  const t = useTranslations("bulkSms");
  if (!failure) return null;
  return (
    <p role="alert" className="text-footnote text-danger">
      {t(`errors.${failure.error}`, { from: failure.quiet?.from ?? "", to: failure.quiet?.to ?? "" })}
    </p>
  );
}

/** The latest sends: what, to whom, by whom, and how many arrived. */
function History({ sends, busy, onContinue }: { sends: BulkSmsSend[]; busy: boolean; onContinue: (send: BulkSmsSend) => void }) {
  const t = useTranslations("bulkSms");
  const locale = useLocale() as Locale;
  if (sends.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" data-slot="bulk-sms-history">
      <h3 className="text-headline text-text">{t("history")}</h3>
      <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
        {sends.map((send) => (
          <li key={send.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-body break-words text-text">{send.template_name}</span>
              <span className="text-footnote break-words text-text-secondary">
                {send.group_names ? send.group_names.join(", ") : t("everyone")}
                {" · "}
                {formatDateTime(send.created_at, locale)}
                {send.sender ? ` · ${send.sender}` : null}
              </span>
              <span className="numeric text-footnote text-text-secondary">
                {t("counts", { sent: send.sent, total: send.recipients })}
                {` · ${t("deliveredCount", { count: send.delivered })}`}
                {send.failed > 0 ? <span className="text-danger">{` · ${t("failedCount", { count: send.failed })}`}</span> : null}
                {send.waiting > 0 ? <span className="text-warning">{` · ${t("waitingCount", { count: send.waiting })}`}</span> : null}
              </span>
            </div>
            {send.waiting > 0 ? (
              <Button variant="secondary" disabled={busy} onClick={() => onContinue(send)}>
                {t("continue")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function BulkSmsForm({
  setup,
  groups,
  demo,
  onClose,
  reload,
}: {
  setup: BulkSmsSetup;
  groups: GroupOption[];
  demo?: BulkSmsPreview;
  onClose: () => void;
  reload: () => void;
}) {
  const t = useTranslations("bulkSms");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<BulkSmsFailure | null>(null);
  const [preview, setPreview] = useState<BulkSmsPreview | null>(demo ?? null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BulkSmsInput>({
    resolver: zodResolver(bulkSmsSchema),
    defaultValues: { template_id: setup.texts[0]?.id ?? "", audience: "all", group_ids: [] },
  });
  const [templateId, audience, groupIds] = useWatch({ control, name: ["template_id", "audience", "group_ids"] });
  const chosen = groupIds.join(",");
  const message = (key: string | undefined) => (key ? t(`errors.${key as BulkSmsErrorKey}`, { from: "", to: "" }) : null);

  // Who would get it and what it costs, whenever the choice changes.
  useEffect(() => {
    if (demo || !templateId || (audience === "groups" && chosen === "")) return;
    let current = true;
    void previewBulkSms({ template_id: templateId, audience, group_ids: chosen === "" ? [] : chosen.split(",") }).then((result) => {
      if (!current) return;
      if (result.ok) setPreview(result);
      else setFailure(result);
    });
    return () => {
      current = false;
      setPreview(null);
      setFailure(null);
    };
  }, [demo, templateId, audience, chosen]);

  /** Sends the waiting SMS of a send, a few at a time, until none are left. */
  async function run(broadcastId: string, total: number, already = 0) {
    let state: Progress = { total, sent: already, failed: 0, waiting: total - already };
    setProgress(state);
    while (state.waiting > 0) {
      const step = await continueBulkSms(broadcastId);
      if (!step.ok) {
        setFailure(step);
        break;
      }
      state = { total, sent: state.sent + step.sent, failed: state.failed + step.failed, waiting: step.waiting };
      setProgress(state);
      // Somebody else is sending the rest: nothing was left for this page to take.
      if (step.sent + step.failed === 0) break;
    }
    reload();
    if (state.waiting === 0) toast(t("done", { sent: state.sent, failed: state.failed }));
  }

  const onSubmit = handleSubmit((values) => {
    setFailure(null);
    startTransition(async () => {
      const started = await startBulkSms(values);
      if (!started.ok) return setFailure(started);
      await run(started.broadcastId, started.recipients);
    });
  });

  const ready = preview !== null && preview.recipients > 0 && setup.smsConfigured;

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetBody>
        {!setup.smsConfigured ? <p className="rounded-card bg-warning-tint p-3 text-footnote text-text">{t("errors.smsNotConfigured")}</p> : null}
        <Field label={t("text")} htmlFor="bulk-sms-text" error={message(errors.template_id?.message)}>
          <Controller
            control={control}
            name="template_id"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={pending}>
                <SelectTrigger id="bulk-sms-text">
                  <SelectValue>{setup.texts.find((text) => text.id === field.value)?.name ?? ""}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {setup.texts.map((text) => (
                    <SelectItem key={text.id} value={text.id}>
                      {text.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Controller
            control={control}
            name="audience"
            render={({ field }) => (
              <SegmentedControl
                aria-label={t("audience")}
                value={field.value}
                onValueChange={field.onChange}
                fullWidth
                options={[
                  { value: "all", label: t("everyone"), disabled: pending },
                  { value: "groups", label: t("groups"), disabled: pending || groups.length === 0 },
                ]}
              />
            )}
          />
          {audience === "groups" ? (
            <Controller
              control={control}
              name="group_ids"
              render={({ field }) => (
                <fieldset className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-card border border-border p-2" aria-label={t("groups")}>
                  {groups.map((group) => (
                    <label key={group.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-inner px-2 text-body text-text hover:bg-bg-subtle">
                      <Checkbox
                        checked={field.value.includes(group.id)}
                        disabled={pending}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true ? [...field.value, group.id] : field.value.filter((id) => id !== group.id))
                        }
                      />
                      <span className="break-words">{group.name}</span>
                    </label>
                  ))}
                </fieldset>
              )}
            />
          ) : null}
          {errors.group_ids ? <p className="text-footnote text-danger">{message(errors.group_ids.message)}</p> : null}
          <p className="text-footnote text-text-secondary">{t("whoHint")}</p>
        </div>

        {preview ? (
          <div className="flex flex-col gap-2" data-slot="bulk-sms-preview">
            <p className="numeric text-body text-text">{t("summary", { students: preview.recipients, sms: preview.sms })}</p>
            {preview.sample ? (
              <p className="rounded-card border border-border bg-bg-subtle p-3 text-body break-words whitespace-pre-wrap text-text">{preview.sample}</p>
            ) : null}
          </div>
        ) : null}

        {progress ? (
          <p role="status" className="numeric text-body text-text" data-slot="bulk-sms-progress">
            {t("progress", { done: progress.sent + progress.failed, total: progress.total })}
            {progress.failed > 0 ? <span className="text-danger">{` · ${t("failedCount", { count: progress.failed })}`}</span> : null}
          </p>
        ) : null}
        <Failure failure={failure} />

        <History
          sends={setup.sends}
          busy={pending}
          onContinue={(send) => {
            setFailure(null);
            startTransition(() => run(send.id, send.recipients, send.recipients - send.waiting));
          }}
        />
      </SheetBody>
      <SheetFooter>
        <Button variant="secondary" onClick={onClose}>
          {tCommon(progress ? "close" : "cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={pending || !ready}>
          {preview && preview.recipients > 0 ? t("send", { count: preview.recipients }) : t("sendPlain")}
        </Button>
      </SheetFooter>
    </form>
  );
}

/**
 * Bulk SMS: one saved text to every active student, or to the students of
 * chosen groups. Only saved texts can be sent; the owner keeps them in
 * Settings → Templates. Every SMS is logged on its student's Messages tab.
 */
export function BulkSmsSheet({
  open,
  groups,
  demo,
  onClose,
}: {
  open: boolean;
  groups: GroupOption[];
  /** The preview page only: made-up data in place of the database. */
  demo?: { setup: BulkSmsSetup; preview: BulkSmsPreview };
  onClose: () => void;
}) {
  const t = useTranslations("bulkSms");
  const [setup, setSetup] = useState<BulkSmsSetup | null>(demo?.setup ?? null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!open || demo) return;
    let current = true;
    void getBulkSmsSetup().then((result) => {
      if (current) setSetup(result);
    });
    return () => {
      current = false;
    };
  }, [open, demo, version]);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        if (!demo) setSetup(null);
        onClose();
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>
        {!open || !setup ? (
          <SheetBody />
        ) : setup.texts.length === 0 ? (
          <SheetBody>
            <p className="text-body text-text-secondary">{t("noTexts")}</p>
          </SheetBody>
        ) : (
          <BulkSmsForm setup={setup} groups={groups} demo={demo?.preview} onClose={onClose} reload={() => setVersion((value) => value + 1)} />
        )}
      </SheetContent>
    </Sheet>
  );
}
