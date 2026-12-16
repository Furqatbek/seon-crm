"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { archiveSmsText, saveSmsText, type SmsText } from "@/lib/bulk-sms/actions";
import type { SmsModeration } from "@/lib/notify/moderation-actions";
import { smsLength } from "@/lib/notify/sms-length";
import { renderTemplate, toSmsText } from "@/lib/notify/templates";
import { BULK_SMS_PLACEHOLDERS, smsTextSchema, type BulkSmsErrorKey, type BulkSmsFailure, type SmsTextInput, type SmsTextValues } from "@/lib/validation/bulk-sms";

import { SmsModerationStatus } from "./sms-moderation";

const LANGUAGES = ["uz", "ru", "en"] as const;

/** How long the text is as an SMS, with an example name in it. */
function Count({ body, centreName }: { body: string; centreName: string }) {
  const t = useTranslations("settings.templates");
  if (body.trim() === "") return null;
  const sms = smsLength(toSmsText(renderTemplate(body, { student: "Aziza Karimova", centre: centreName })));
  return (
    <p className={`numeric text-footnote ${sms.encoding === "unicode" ? "text-warning" : "text-text-secondary"}`}>
      {t("characters", { count: sms.characters })} · {t("smsParts", { count: sms.parts })}
      {sms.encoding === "unicode" ? ` · ${t("smsUnicode", { characters: sms.unicodeCharacters.slice(0, 6).join(" ") })}` : null}
    </p>
  );
}

function TextForm({ text, centreName, onClose }: { text: SmsText | null; centreName: string; onClose: () => void }) {
  const t = useTranslations("bulkSms");
  const tLanguage = useTranslations("language");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<BulkSmsFailure | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SmsTextInput, unknown, SmsTextValues>({
    resolver: zodResolver(smsTextSchema),
    defaultValues: { id: text?.id, name: text?.name ?? "", body_uz: text?.body_uz ?? "", body_ru: text?.body_ru ?? "", body_en: text?.body_en ?? "" },
  });
  const bodies = useWatch({ control, name: ["body_uz", "body_ru", "body_en"] });
  const message = (key: string | undefined) => (key ? t(`errors.${key as BulkSmsErrorKey}`, { from: "", to: "" }) : null);

  const onSubmit = handleSubmit((values) => {
    setFailure(null);
    startTransition(async () => {
      const result = await saveSmsText(values);
      if (!result.ok) return setFailure(result);
      toast(t("texts.saved"));
      onClose();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetBody>
        <Field label={t("texts.name")} htmlFor="sms-text-name" error={message(errors.name?.message)}>
          <Input id="sms-text-name" autoComplete="off" autoFocus maxLength={80} aria-invalid={errors.name ? true : undefined} {...register("name")} />
        </Field>
        {LANGUAGES.map((language, index) => {
          const name = `body_${language}` as const;
          return (
            <Field
              key={language}
              label={language === "uz" ? tLanguage(language) : t("texts.optional", { language: tLanguage(language) })}
              htmlFor={`sms-text-${language}`}
              error={message(errors[name]?.message)}
            >
              <Textarea id={`sms-text-${language}`} rows={4} maxLength={1000} lang={language} aria-invalid={errors[name] ? true : undefined} {...register(name)} />
              <Count body={bodies[index] ?? ""} centreName={centreName} />
            </Field>
          );
        })}
        <p className="text-footnote text-text-secondary">
          {t("texts.placeholders", { names: BULK_SMS_PLACEHOLDERS.map((placeholder) => `{${placeholder}}`).join(", ") })}
        </p>
        <p className="text-footnote text-text-secondary">{t("texts.fallback")}</p>
        {failure ? (
          <p role="alert" className="text-footnote text-danger">
            {t(`errors.${failure.error}`, { from: "", to: "" })}
          </p>
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button variant="secondary" onClick={onClose}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          {tCommon("save")}
        </Button>
      </SheetFooter>
    </form>
  );
}

/**
 * The texts that can be sent as bulk SMS, on Settings → Templates. Owner
 * only: add, change, archive. The SMS service delivers approved texts only,
 * so each one is sent for approval there before it is used.
 */
export function SmsTexts({ texts, moderation, centreName }: { texts: SmsText[]; moderation: SmsModeration | null; centreName: string }) {
  const tLanguage = useTranslations("language");
  const t = useTranslations("bulkSms");
  const tCommon = useTranslations("common");
  const [form, setForm] = useState<{ text: SmsText | null } | null>(null);
  const [archiving, setArchiving] = useState<SmsText | null>(null);
  const [pending, startTransition] = useTransition();

  function archive(text: SmsText) {
    startTransition(async () => {
      const result = await archiveSmsText(text.id);
      if (!result.ok) toast.error(t(`errors.${result.error}`, { from: "", to: "" }));
      else toast(t("texts.archived", { name: text.name }));
      setArchiving(null);
    });
  }

  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6" data-slot="sms-texts">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-headline text-text">{t("texts.title")}</h2>
          <p className="max-w-2xl text-footnote text-text-secondary">{t("texts.hint")}</p>
        </div>
        <Button variant="secondary" onClick={() => setForm({ text: null })}>
          <Plus aria-hidden />
          {t("texts.add")}
        </Button>
      </div>
      {texts.length === 0 ? (
        <p className="text-body text-text-secondary">{t("texts.empty")}</p>
      ) : (
        <ul className="flex max-w-3xl flex-col divide-y divide-border rounded-card border border-border">
          {texts.map((text) => (
            <li key={text.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-body font-medium break-words text-text">{text.name}</span>
                <span className="text-footnote break-words whitespace-pre-wrap text-text-secondary" lang="uz">
                  {text.body_uz}
                </span>
                {/* Each language's text is approved by Eskiz on its own. */}
                {LANGUAGES.map((language) => {
                  const body = text[`body_${language}`];
                  return body ? <SmsModerationStatus key={language} body={body} moderation={moderation} label={tLanguage(language)} /> : null;
                })}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setForm({ text })}>
                  {t("texts.edit")}
                </Button>
                <Button variant="destructive" onClick={() => setArchiving(text)}>
                  {t("texts.archive")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={form !== null} onOpenChange={(next) => !next && setForm(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{form?.text ? t("texts.editTitle") : t("texts.addTitle")}</SheetTitle>
            <SheetDescription>{t("texts.hint")}</SheetDescription>
          </SheetHeader>
          {form ? <TextForm key={form.text?.id ?? "new"} text={form.text} centreName={centreName} onClose={() => setForm(null)} /> : <SheetBody />}
        </SheetContent>
      </Sheet>

      <Dialog open={archiving !== null} onOpenChange={(next) => !next && setArchiving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("texts.archiveTitle", { name: archiving?.name ?? "" })}</DialogTitle>
            <DialogDescription>{t("texts.archiveBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setArchiving(null)}>
              {tCommon("cancel")}
            </Button>
            <Button variant="destructive-fill" disabled={pending} onClick={() => archiving && archive(archiving)}>
              {t("texts.archive")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
