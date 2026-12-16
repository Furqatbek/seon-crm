import { z } from "zod";

import { LANDING_LANGUAGES } from "@/lib/domain/landing";

// The form of Settings → Website. Messages are keys under
// settings.website.errors in messages/*.json.

export const LANDING_MAX_ITEMS = 12;
export const LANDING_PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const LANDING_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const localized = (max: number) =>
  z.object({
    uz: z.string().trim().max(max, "tooLong"),
    ru: z.string().trim().max(max, "tooLong"),
    en: z.string().trim().max(max, "tooLong"),
    ko: z.string().trim().max(max, "tooLong"),
  });

type Texts = z.infer<ReturnType<typeof localized>>;
const written = (text: Texts) => LANDING_LANGUAGES.some((code) => text[code] !== "");

/** "@seon", "t.me/seon" and "https://t.me/seon" are all the username "seon". */
const handle = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(/^https?:\/\//i, "").replace(/^(www\.)?(t\.me|telegram\.me|instagram\.com)\//i, "").replace(/^@/, "").replace(/\/$/, ""))
    .refine((value) => value === "" || pattern.test(value), message);

const coordinate = (limit: number) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(",", "."))
    .refine((value) => value === "" || (/^-?\d{1,3}(\.\d{1,8})?$/.test(value) && Math.abs(Number(value)) <= limit), "coordinateInvalid");

export const landingSchema = z
  .object({
    published: z.boolean(),
    form_id: z.union([z.uuid(), z.literal("")]),
    texts: z.object({ hero_title: localized(120), hero_subtitle: localized(300), address: localized(200), hours: localized(120) }),
    courses: z
      .array(
        z.object({
          title: localized(80).refine(written, { message: "titleRequired", path: ["uz"] }),
          text: localized(400),
          // Whole soʻm a month; empty when the price is not shown.
          price: z.string().trim().regex(/^\d{0,10}$/, "priceInvalid"),
        }),
      )
      .max(LANDING_MAX_ITEMS, "tooMany"),
    teachers: z
      .array(
        z.object({
          name: z.string().trim().min(1, "nameRequired").max(80, "tooLong"),
          role: localized(120),
          photo_path: z.string().regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/, "photoInvalid").nullable(),
        }),
      )
      .max(LANDING_MAX_ITEMS, "tooMany"),
    results: z
      .array(
        z.object({
          name: z.string().trim().min(1, "nameRequired").max(80, "tooLong"),
          text: localized(400).refine(written, { message: "textRequired", path: ["uz"] }),
        }),
      )
      .max(LANDING_MAX_ITEMS, "tooMany"),
    phone: z.string().trim().refine((value) => value === "" || /^\+998\d{9}$/.test(value.replace(/[\s()-]/g, "")), "phoneInvalid"),
    telegram: handle(/^[A-Za-z0-9_]{4,32}$/, "telegramInvalid"),
    instagram: handle(/^[A-Za-z0-9._]{1,30}$/, "instagramInvalid"),
    latitude: coordinate(90),
    longitude: coordinate(180),
  })
  .superRefine((value, ctx) => {
    if ((value.latitude === "") !== (value.longitude === "")) {
      ctx.addIssue({ code: "custom", path: [value.latitude === "" ? "latitude" : "longitude"], message: "coordinatePair" });
    }
  });

export type LandingInput = z.input<typeof landingSchema>;
export type LandingValues = z.output<typeof landingSchema>;

export type LandingErrorKey =
  | "tooLong"
  | "tooMany"
  | "titleRequired"
  | "textRequired"
  | "nameRequired"
  | "priceInvalid"
  | "photoInvalid"
  | "phoneInvalid"
  | "telegramInvalid"
  | "instagramInvalid"
  | "coordinateInvalid"
  | "coordinatePair"
  | "notAllowed"
  | "generic";

export type LandingResult<T = undefined> = (T extends undefined ? { ok: true } : { ok: true; data: T }) | { ok: false; error: LandingErrorKey };

/** What is stored: empty answers as nulls, the price as a number of soʻm. */
export function landingRow(values: LandingValues) {
  return {
    published: values.published,
    form_id: values.form_id || null,
    texts: values.texts,
    courses: values.courses.map((course) => ({ title: course.title, text: course.text, price: course.price === "" ? null : Number(course.price) })),
    teachers: values.teachers,
    results: values.results,
    phone: values.phone === "" ? null : values.phone.replace(/[\s()-]/g, ""),
    telegram: values.telegram || null,
    instagram: values.instagram || null,
    latitude: values.latitude === "" ? null : Number(values.latitude),
    longitude: values.longitude === "" ? null : Number(values.longitude),
  };
}
