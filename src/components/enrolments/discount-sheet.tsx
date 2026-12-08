"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyText } from "@/components/ui/money-text";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Locale } from "@/i18n/routing";
import { formatMonth } from "@/lib/format";
import { previewDiscount, setDiscount, type DiscountPreviewRow } from "@/lib/groups/actions";
import { discountSchema, type DiscountFormInput, type GroupErrorKey } from "@/lib/validation/groups";

export type DiscountTarget = {
  enrollmentId: string;
  student: { full_name: string };
  group: { name: string };
  discountKind: string | null;
  discountValue: number | null;
  /** Dev preview only: charges to show instead of asking the database. */
  sample?: DiscountPreviewRow[];
};

const PREVIEW_DELAY_MS = 250;

function DiscountForm({ target, onClose }: { target: DiscountTarget; onClose: () => void }) {
  const t = useTranslations("groups");
  const tCommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<GroupErrorKey | null>(null);
  const [rows, setRows] = useState<DiscountPreviewRow[] | null>(target.sample ?? null);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DiscountFormInput>({
    resolver: zodResolver(discountSchema),
    defaultValues: {
      enrollment_id: target.enrollmentId,
      discount_kind:
        target.discountKind === "percent" || target.discountKind === "amount" ? target.discountKind : "none",
      discount_value: target.discountValue ? String(target.discountValue) : "",
    },
  });
  const [kind, value] = useWatch({ control, name: ["discount_kind", "discount_value"] });
  const message = (key: string | undefined) => (key ? t(`errors.${key as GroupErrorKey}`) : null);

  // The new amounts come from the database, the same function saving uses.
  useEffect(() => {
    if (target.sample) return;
    let current = true;
    const timer = setTimeout(async () => {
      const next = await previewDiscount({
        enrollment_id: target.enrollmentId,
        discount_kind: kind,
        discount_value: value,
      });
      if (current) setRows(next);
    }, PREVIEW_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [target.enrollmentId, target.sample, kind, value]);

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await setDiscount(values);
      if (!result.ok) return setFormError(result.error);
      toast(t("discount.done"));
      onClose();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetBody>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("enrol.discount")} htmlFor="discount-kind">
            <Controller
              control={control}
              name="discount_kind"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="discount-kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("enrol.discountNone")}</SelectItem>
                    <SelectItem value="percent">{t("enrol.discountPercent")}</SelectItem>
                    <SelectItem value="amount">{t("enrol.discountAmount")}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          {kind === "none" ? null : (
            <Field
              label={t(kind === "percent" ? "enrol.discountPercentValue" : "enrol.discountAmountValue")}
              htmlFor="discount-value"
              error={message(errors.discount_value?.message)}
            >
              <Input
                id="discount-value"
                inputMode="numeric"
                autoComplete="off"
                className="numeric"
                aria-invalid={errors.discount_value ? true : undefined}
                {...register("discount_value")}
              />
            </Field>
          )}
        </div>

        <section className="flex flex-col gap-2 rounded-card border border-border p-3" data-discount-preview>
          <h3 className="text-footnote text-text-secondary">{t("discount.charges")}</h3>
          {rows === null ? (
            <p className="text-footnote text-text-secondary">{t("discount.enterValue")}</p>
          ) : rows.length === 0 ? (
            <p className="text-footnote text-text-secondary">{t("discount.noCharges")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <li key={row.chargeId} className="flex items-baseline justify-between gap-3 text-body">
                  <span className="min-w-0">
                    <span className="block truncate">{formatMonth(row.billingMonth, locale)}</span>
                    {row.byHand ? (
                      <span className="block text-footnote text-text-secondary">{t("discount.byHand")}</span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    {row.oldAmount !== row.newAmount ? (
                      <MoneyText amount={row.oldAmount} className="text-footnote text-text-secondary line-through" />
                    ) : null}
                    <MoneyText amount={row.newAmount} className="font-medium" />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-footnote text-text-secondary">{t("discount.hint")}</p>
        </section>

        {formError ? (
          <p role="alert" className="text-footnote text-danger">
            {t(`errors.${formError}`)}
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

/** Add, change or remove an enrolment's discount, with what it does to this month's charges. */
export function DiscountSheet({ target, onClose }: { target: DiscountTarget | null; onClose: () => void }) {
  const t = useTranslations("groups.discount");
  return (
    <Sheet open={target !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{target ? t("title", { student: target.student.full_name }) : ""}</SheetTitle>
          <SheetDescription>{target ? target.group.name : ""}</SheetDescription>
        </SheetHeader>
        {target ? <DiscountForm key={target.enrollmentId} target={target} onClose={onClose} /> : null}
      </SheetContent>
    </Sheet>
  );
}
