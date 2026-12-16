"use server";

import { refresh } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { LANDING_PHOTO_MAX_BYTES, LANDING_PHOTO_TYPES, landingRow, landingSchema, type LandingErrorKey, type LandingResult } from "./schema";

// Written as the signed-in user: Row Level Security lets only the owner through.

async function ownerSession() {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  return supabase && user && user.role === "owner" ? { supabase, user } : null;
}

/** Settings → Website → Save. */
export async function saveLanding(input: unknown): Promise<LandingResult> {
  const parsed = landingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: (parsed.error.issues[0]?.message as LandingErrorKey) ?? "generic" };
  const ctx = await ownerSession();
  if (!ctx) return { ok: false, error: "notAllowed" };

  const { data, error } = await ctx.supabase
    .from("landing_settings")
    .update({ ...landingRow(parsed.data), updated_by: ctx.user.id })
    .eq("singleton", true)
    .select("singleton");
  if (error) return { ok: false, error: error.code === "42501" ? "notAllowed" : "generic" };
  if (data.length === 0) return { ok: false, error: "notAllowed" };
  refresh();
  return { ok: true };
}

/** Stores a teacher's photo and returns its name in the bucket. The bucket refuses anyone but the owner. */
export async function uploadLandingPhoto(form: FormData): Promise<LandingResult<{ path: string }>> {
  const file = form.get("photo");
  if (!(file instanceof File) || !(file.type in LANDING_PHOTO_TYPES) || file.size === 0 || file.size > LANDING_PHOTO_MAX_BYTES) {
    return { ok: false, error: "photoInvalid" };
  }
  const ctx = await ownerSession();
  if (!ctx) return { ok: false, error: "notAllowed" };

  const path = `${crypto.randomUUID()}.${LANDING_PHOTO_TYPES[file.type as keyof typeof LANDING_PHOTO_TYPES]}`;
  const { error } = await ctx.supabase.storage.from("landing-photos").upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: "photoInvalid" };
  return { ok: true, data: { path } };
}
