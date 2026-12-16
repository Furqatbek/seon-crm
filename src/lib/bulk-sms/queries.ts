import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { SmsText } from "./actions";

/** The saved bulk SMS texts, by name. Empty until the migration is applied. */
export async function getSmsTexts(): Promise<SmsText[]> {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.from("sms_templates").select("id, name, body_uz, body_ru, body_en").is("archived_at", null).order("name");
  if (error) {
    // The table is not there yet: a deploy is ahead of its migration.
    if (error.code === "42P01" || error.code === "PGRST205") return [];
    throw new Error(error.message);
  }
  return data;
}
