"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch, type FieldPath, type UseFormRegister } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LANDING_LANGUAGES, landingPhotoUrl, type LandingLanguage } from "@/lib/domain/landing";
import { saveLanding, uploadLandingPhoto } from "@/lib/landing/actions";
import type { LandingFormOption } from "@/lib/landing/queries";
import { LANDING_MAX_ITEMS, LANDING_PHOTO_TYPES, landingSchema, type LandingErrorKey, type LandingInput } from "@/lib/landing/schema";

import { Section } from "./parts";

const NO_FORM = "none";
const EMPTY = { uz: "", ru: "", en: "", ko: "" };

type Message = (key: string | undefined) => string | null;

/** One text in four languages: every language stays in the form, the chosen one is shown. */
function Localized({
  name,
  label,
  editing,
  register,
  error,
  rows,
}: {
  name: string;
  label: string;
  editing: LandingLanguage;
  register: UseFormRegister<LandingInput>;
  error: (code: LandingLanguage) => string | null;
  rows?: number;
}) {
  return (
    <>
      {LANDING_LANGUAGES.map((code) => {
        const id = `${name.replace(/\./g, "-")}-${code}`;
        const path = `${name}.${code}` as FieldPath<LandingInput>;
        const problem = error(code);
        return (
          <div key={code} hidden={code !== editing}>
            <Field label={label} htmlFor={id} error={problem}>
              {rows ? (
                <Textarea id={id} rows={rows} lang={code} aria-invalid={problem ? true : undefined} {...register(path)} />
              ) : (
                <Input id={id} lang={code} aria-invalid={problem ? true : undefined} {...register(path)} />
              )}
            </Field>
          </div>
        );
      })}
    </>
  );
}

/**
 * Owner only: the centre's website. What is written here is the page at the
 * website's address; nothing is public until Published is on.
 */
export function WebsiteTab({
  values,
  forms,
  language,
  address,
  formsReady,
  previewHref,
  supabaseUrl,
}: {
  values: LandingInput;
  forms: LandingFormOption[];
  language: LandingLanguage;
  /** "https://seontopik.uz", or null until LANDING_HOST is set. */
  address: string | null;
  /** Whether public forms have an address (FORMS_HOST and FORM_SIGNING_SECRET). */
  formsReady: boolean;
  previewHref: string;
  supabaseUrl: string;
}) {
  const t = useTranslations("settings.website");
  const tLanguage = useTranslations("language");
  const tCommon = useTranslations("common");
  const [editing, setEditing] = useState<LandingLanguage>(language);
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<LandingErrorKey | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LandingInput>({ resolver: zodResolver(landingSchema), defaultValues: values });
  const courses = useFieldArray({ control, name: "courses" });
  const teachers = useFieldArray({ control, name: "teachers" });
  const results = useFieldArray({ control, name: "results" });
  const message: Message = (key) => (key ? t(`errors.${key as LandingErrorKey}`) : null);

  const onSubmit = handleSubmit(
    (input) => {
      setFailure(null);
      startTransition(async () => {
        const result = await saveLanding(input);
        if (!result.ok) setFailure(result.error);
        else toast(t("saved"));
      });
    },
    () => setFailure("generic"),
  );

  const upload = (index: number, file: File | undefined) => {
    if (!file) return;
    setFailure(null);
    setUploading(index);
    startTransition(async () => {
      const form = new FormData();
      form.set("photo", file);
      const result = await uploadLandingPhoto(form);
      setUploading(null);
      if (!result.ok) setFailure(result.error);
      else setValue(`teachers.${index}.photo_path`, result.data.path, { shouldDirty: true });
    });
  };

  const photos = useWatch({ control, name: "teachers" });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Section
        title={t("page")}
        aside={
          <Button asChild variant="ghost">
            <a href={previewHref} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden className="size-4" />
              {t("preview")}
            </a>
          </Button>
        }
      >
        <p className="text-body text-text-secondary">{t("hint")}</p>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="website-published" className="text-body text-text">
            {t("published")}
          </label>
          <Controller
            control={control}
            name="published"
            render={({ field }) => <Switch id="website-published" checked={field.value} onCheckedChange={field.onChange} />}
          />
        </div>
        <p className="text-footnote break-words text-text-secondary">{address ? t("address", { address }) : t("noAddress")}</p>
      </Section>

      <Section title={t("form")}>
        <Field label={t("formLabel")} htmlFor="website-form">
          <Controller
            control={control}
            name="form_id"
            render={({ field }) => (
              <Select value={field.value || NO_FORM} onValueChange={(value) => field.onChange(value === NO_FORM ? "" : value)}>
                <SelectTrigger id="website-form">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_FORM}>{t("noForm")}</SelectItem>
                  {forms.map((form) => (
                    <SelectItem key={form.id} value={form.id}>
                      {form.live ? form.name : t("formNotLive", { name: form.name })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <p className="text-footnote text-text-secondary">{formsReady ? t("formHint") : t("formsNotReady")}</p>
      </Section>

      <div className="max-w-xl">
        <SegmentedControl
          aria-label={t("language")}
          value={editing}
          onValueChange={setEditing}
          options={LANDING_LANGUAGES.map((code) => ({ value: code, label: tLanguage(code) }))}
        />
      </div>

      <Section title={t("hero")}>
        <Localized
          name="texts.hero_title"
          label={t("heroTitle")}
          editing={editing}
          register={register}
          error={(code) => message(errors.texts?.hero_title?.[code]?.message)}
        />
        <Localized
          name="texts.hero_subtitle"
          label={t("heroSubtitle")}
          editing={editing}
          register={register}
          rows={3}
          error={(code) => message(errors.texts?.hero_subtitle?.[code]?.message)}
        />
      </Section>

      <Section
        title={t("courses")}
        aside={
          <Button
            variant="ghost"
            disabled={courses.fields.length >= LANDING_MAX_ITEMS}
            onClick={() => courses.append({ title: { ...EMPTY }, text: { ...EMPTY }, price: "" })}
          >
            <Plus aria-hidden className="size-4" />
            {t("add")}
          </Button>
        }
      >
        {courses.fields.length === 0 ? <p className="text-body text-text-secondary">{t("coursesEmpty")}</p> : null}
        {courses.fields.map((item, index) => (
          <div key={item.id} className="flex flex-col gap-3 rounded-control border border-border p-3" data-website-item="course">
            <Localized
              name={`courses.${index}.title`}
              label={t("courseTitle")}
              editing={editing}
              register={register}
              error={(code) => message(errors.courses?.[index]?.title?.[code]?.message)}
            />
            <Localized
              name={`courses.${index}.text`}
              label={t("courseText")}
              editing={editing}
              register={register}
              rows={3}
              error={(code) => message(errors.courses?.[index]?.text?.[code]?.message)}
            />
            <Field label={t("coursePrice")} htmlFor={`course-price-${index}`} error={message(errors.courses?.[index]?.price?.message)}>
              <Input id={`course-price-${index}`} inputMode="numeric" {...register(`courses.${index}.price`)} />
            </Field>
            <Button variant="destructive" className="self-start" onClick={() => courses.remove(index)}>
              <Trash2 aria-hidden className="size-4" />
              {t("remove")}
            </Button>
          </div>
        ))}
      </Section>

      <Section
        title={t("teachers")}
        aside={
          <Button
            variant="ghost"
            disabled={teachers.fields.length >= LANDING_MAX_ITEMS}
            onClick={() => teachers.append({ name: "", role: { ...EMPTY }, photo_path: null })}
          >
            <Plus aria-hidden className="size-4" />
            {t("add")}
          </Button>
        }
      >
        {teachers.fields.length === 0 ? <p className="text-body text-text-secondary">{t("teachersEmpty")}</p> : null}
        {teachers.fields.map((item, index) => {
          const photo = photos[index]?.photo_path ?? null;
          return (
            <div key={item.id} className="flex flex-col gap-3 rounded-control border border-border p-3" data-website-item="teacher">
              <Field label={t("personName")} htmlFor={`teacher-name-${index}`} error={message(errors.teachers?.[index]?.name?.message)}>
                <Input id={`teacher-name-${index}`} {...register(`teachers.${index}.name`)} />
              </Field>
              <Localized
                name={`teachers.${index}.role`}
                label={t("teacherRole")}
                editing={editing}
                register={register}
                error={(code) => message(errors.teachers?.[index]?.role?.[code]?.message)}
              />
              <Field label={t("photo")} htmlFor={`teacher-photo-${index}`}>
                <div className="flex items-center gap-3">
                  {photo ? (
                    // A public file in the centre's own bucket; the page shows it the same way.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={landingPhotoUrl(supabaseUrl, photo)} alt="" className="size-16 shrink-0 rounded-full object-cover" />
                  ) : null}
                  <Input
                    id={`teacher-photo-${index}`}
                    type="file"
                    accept={Object.keys(LANDING_PHOTO_TYPES).join(",")}
                    className="h-auto py-2"
                    disabled={uploading !== null}
                    onChange={(event) => upload(index, event.target.files?.[0])}
                  />
                </div>
                <p className="text-footnote text-text-secondary">{uploading === index ? t("uploading") : t("photoHint")}</p>
              </Field>
              <Button variant="destructive" className="self-start" onClick={() => teachers.remove(index)}>
                <Trash2 aria-hidden className="size-4" />
                {t("remove")}
              </Button>
            </div>
          );
        })}
      </Section>

      <Section
        title={t("results")}
        aside={
          <Button
            variant="ghost"
            disabled={results.fields.length >= LANDING_MAX_ITEMS}
            onClick={() => results.append({ name: "", text: { ...EMPTY } })}
          >
            <Plus aria-hidden className="size-4" />
            {t("add")}
          </Button>
        }
      >
        {results.fields.length === 0 ? <p className="text-body text-text-secondary">{t("resultsEmpty")}</p> : null}
        {results.fields.map((item, index) => (
          <div key={item.id} className="flex flex-col gap-3 rounded-control border border-border p-3" data-website-item="result">
            <Field label={t("personName")} htmlFor={`result-name-${index}`} error={message(errors.results?.[index]?.name?.message)}>
              <Input id={`result-name-${index}`} {...register(`results.${index}.name`)} />
            </Field>
            <Localized
              name={`results.${index}.text`}
              label={t("resultText")}
              editing={editing}
              register={register}
              rows={3}
              error={(code) => message(errors.results?.[index]?.text?.[code]?.message)}
            />
            <Button variant="destructive" className="self-start" onClick={() => results.remove(index)}>
              <Trash2 aria-hidden className="size-4" />
              {t("remove")}
            </Button>
          </div>
        ))}
      </Section>

      <Section title={t("contacts")}>
        <Field label={t("phone")} htmlFor="website-phone" error={message(errors.phone?.message)}>
          <Input id="website-phone" type="tel" placeholder="+998 90 123 45 67" {...register("phone")} />
        </Field>
        <Field label={t("telegram")} htmlFor="website-telegram" error={message(errors.telegram?.message)}>
          <Input id="website-telegram" placeholder="@seontopik" {...register("telegram")} />
        </Field>
        <Field label={t("instagram")} htmlFor="website-instagram" error={message(errors.instagram?.message)}>
          <Input id="website-instagram" placeholder="@seontopik" {...register("instagram")} />
        </Field>
        <Localized
          name="texts.address"
          label={t("addressText")}
          editing={editing}
          register={register}
          error={(code) => message(errors.texts?.address?.[code]?.message)}
        />
        <Localized
          name="texts.hours"
          label={t("hours")}
          editing={editing}
          register={register}
          error={(code) => message(errors.texts?.hours?.[code]?.message)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("latitude")} htmlFor="website-latitude" error={message(errors.latitude?.message)}>
            <Input id="website-latitude" inputMode="decimal" placeholder="41.311081" {...register("latitude")} />
          </Field>
          <Field label={t("longitude")} htmlFor="website-longitude" error={message(errors.longitude?.message)}>
            <Input id="website-longitude" inputMode="decimal" placeholder="69.240562" {...register("longitude")} />
          </Field>
        </div>
        <p className="text-footnote text-text-secondary">{t("mapHint")}</p>
      </Section>

      {failure ? (
        <p role="alert" className="text-footnote text-danger">
          {failure === "generic" && Object.keys(errors).length > 0 ? t("errors.check") : t(`errors.${failure}`)}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        {tCommon("save")}
      </Button>
    </form>
  );
}
