import "server-only";

import { LANDING_LANGUAGES, type Localized } from "@/lib/domain/landing";
import { createClient } from "@/lib/supabase/server";

import type { LandingInput } from "./schema";

const empty = () => ({ uz: "", ru: "", en: "", ko: "" });

function localized(value: unknown) {
  const stored = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = empty();
  for (const code of LANDING_LANGUAGES) if (typeof stored[code] === "string") text[code] = stored[code] as string;
  return text;
}

const list = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object") : [];
const string = (value: unknown) => (typeof value === "string" ? value : "");

/** Settings → Website: what the owner has written, as the form's values. Null for anyone else. */
export async function getLandingSettings(): Promise<LandingInput | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("landing_settings").select("*").maybeSingle();
  if (error || !data) return null;
  const texts = (data.texts && typeof data.texts === "object" ? data.texts : {}) as Record<string, unknown>;
  return {
    published: data.published,
    form_id: data.form_id ?? "",
    texts: {
      hero_title: localized(texts.hero_title),
      hero_subtitle: localized(texts.hero_subtitle),
      address: localized(texts.address),
      hours: localized(texts.hours),
    },
    courses: list(data.courses).map((course) => ({
      title: localized(course.title),
      text: localized(course.text),
      price: typeof course.price === "number" ? String(course.price) : "",
    })),
    teachers: list(data.teachers).map((teacher) => ({
      name: string(teacher.name),
      role: localized(teacher.role),
      photo_path: typeof teacher.photo_path === "string" ? teacher.photo_path : null,
    })),
    results: list(data.results).map((result) => ({ name: string(result.name), text: localized(result.text) })),
    phone: data.phone ?? "",
    telegram: data.telegram ?? "",
    instagram: data.instagram ?? "",
    latitude: data.latitude === null ? "" : String(data.latitude),
    longitude: data.longitude === null ? "" : String(data.longitude),
  };
}

export type LandingFormOption = { id: string; name: string; live: boolean };

/** The lead forms the page can show. Only a live one is shown to visitors. */
export async function getLandingForms(): Promise<LandingFormOption[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("lead_forms").select("id, name, status").is("archived_at", null).order("name");
  return (data ?? []).map((form) => ({ id: form.id, name: form.name, live: form.status === "live" }));
}

export type LandingPage = {
  published: boolean;
  centreName: string;
  formSlug: string | null;
  texts: { hero_title: Localized; hero_subtitle: Localized; address: Localized; hours: Localized };
  courses: { title: Localized; text: Localized; price: number | null }[];
  teachers: { name: string; role: Localized; photoPath: string | null }[];
  results: { name: string; text: Localized }[];
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  latitude: number | null;
  longitude: number | null;
};

/** The page as a visitor gets it: null until it is published (the owner sees it before). */
export async function getLandingPage(): Promise<LandingPage | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("landing_page");
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const page = data as Record<string, unknown>;
  const texts = (page.texts && typeof page.texts === "object" ? page.texts : {}) as Record<string, unknown>;
  const number = (value: unknown) => (typeof value === "number" ? value : null);
  const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);
  return {
    published: page.published === true,
    centreName: string(page.centre_name),
    formSlug: text(page.form_slug),
    texts: {
      hero_title: localized(texts.hero_title),
      hero_subtitle: localized(texts.hero_subtitle),
      address: localized(texts.address),
      hours: localized(texts.hours),
    },
    courses: list(page.courses).map((course) => ({ title: localized(course.title), text: localized(course.text), price: number(course.price) })),
    teachers: list(page.teachers).map((teacher) => ({ name: string(teacher.name), role: localized(teacher.role), photoPath: text(teacher.photo_path) })),
    results: list(page.results).map((result) => ({ name: string(result.name), text: localized(result.text) })),
    phone: text(page.phone),
    telegram: text(page.telegram),
    instagram: text(page.instagram),
    latitude: number(page.latitude),
    longitude: number(page.longitude),
  };
}
