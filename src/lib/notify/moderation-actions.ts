"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";

import { moderationByText, moderationText, type ModerationStatus } from "./moderation";
import { getProviders } from "./store";

export type SmsModeration = Record<string, Exclude<ModerationStatus, "none">>;

/**
 * Where every SMS text stands at Eskiz, by its wording. Null when the list
 * cannot be had: SMS is not set up, or the service does not answer.
 */
export async function getSmsModeration(): Promise<SmsModeration | null> {
  const user = await getCurrentUser();
  if (user?.role !== "owner") return null;
  const templates = await getProviders().sms.templates();
  return templates ? moderationByText(templates) : null;
}

/** Sends one SMS text to Eskiz for approval. Owner only. */
export async function submitSmsForApproval(bodyInput: unknown): Promise<{ ok: true } | { ok: false; error: "notAllowed" | "textRequired" | "generic"; detail?: string }> {
  const body = z.string().trim().min(1).max(1000).safeParse(bodyInput);
  if (!body.success) return { ok: false, error: "textRequired" };
  const user = await getCurrentUser();
  if (user?.role !== "owner") return { ok: false, error: "notAllowed" };
  const result = await getProviders().sms.submitTemplate(moderationText(body.data));
  if (!result.ok) return { ok: false, error: "generic", detail: result.error };
  refresh();
  return { ok: true };
}
