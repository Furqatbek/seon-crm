"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { tashkentNow } from "@/lib/notify/reminders";
import { isQuiet } from "@/lib/notify/rules";
import { smsLength } from "@/lib/notify/sms-length";
import { getNotifySettings, getProviders } from "@/lib/notify/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { bulkSmsSchema, smsTextSchema, type BulkSmsErrorKey, type BulkSmsFailure } from "@/lib/validation/bulk-sms";

// Bulk SMS: one saved text to every active student or to chosen groups
// (supabase/migrations/20261217100000_bulk_sms.sql). The database decides who
// may send, who gets the text and what each SMS says; this file only asks,
// and hands each waiting SMS to the SMS service.

/** How many SMS one call sends: in one request when the service takes a batch, else a few at a time. */
const BATCH = 50;
const ONE_BY_ONE = 20;
const AT_ONCE = 5;

const CODES: Record<string, BulkSmsErrorKey> = { "42501": "notAllowed", EB001: "noTemplate", EB002: "nobody", EB003: "notFound" };
const failure = (error: { code?: string } | null): BulkSmsFailure => ({ ok: false, error: (error?.code && CODES[error.code]) || "generic" });
const invalid = (error: z.ZodError): BulkSmsFailure => ({ ok: false, error: (error.issues[0]?.message as BulkSmsErrorKey) ?? "generic" });

const smsConfigured = () => Boolean(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD);

async function staff() {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  return supabase && user ? { supabase, user } : null;
}

/** Nothing is sent in quiet hours, by a job or by a person. */
async function quiet(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>): Promise<BulkSmsFailure | null> {
  const settings = await getNotifySettings(supabase);
  return isQuiet(tashkentNow(new Date()).time, settings.quietFrom, settings.quietTo)
    ? { ok: false, error: "quietHours", quiet: { from: settings.quietFrom, to: settings.quietTo } }
    : null;
}

export type SmsText = { id: string; name: string; body_uz: string; body_ru: string | null; body_en: string | null };
export type BulkSmsSend = {
  id: string;
  created_at: string;
  template_name: string;
  /** null = every active student. */
  group_names: string[] | null;
  sender: string | null;
  recipients: number;
  /** Taken by the SMS service; `delivered` of them are known to have arrived. */
  sent: number;
  delivered: number;
  failed: number;
  waiting: number;
};
export type BulkSmsSetup = { texts: SmsText[]; sends: BulkSmsSend[]; smsConfigured: boolean };

/** What the Bulk SMS sheet opens with: the saved texts and the latest sends. */
export async function getBulkSmsSetup(): Promise<BulkSmsSetup | null> {
  const ctx = await staff();
  if (!ctx) return null;
  const [texts, sends] = await Promise.all([
    ctx.supabase.from("sms_templates").select("id, name, body_uz, body_ru, body_en").is("archived_at", null).order("name"),
    ctx.supabase.rpc("bulk_sms_history", { p_limit: 5 }),
  ]);
  if (texts.error || sends.error) return null;
  return { texts: texts.data, sends: sends.data, smsConfigured: smsConfigured() };
}

const groupsOf = (input: z.output<typeof bulkSmsSchema>) => (input.audience === "groups" ? input.group_ids : null);

export type BulkSmsPreview = {
  ok: true;
  recipients: number;
  /** How many SMS the whole send takes: a long or non-Latin text is more than one each. */
  sms: number;
  /** The first student's text, as an example of what goes out. */
  sample: string | null;
};

/** Before sending: how many students, and how many SMS it costs. */
export async function previewBulkSms(input: unknown): Promise<BulkSmsPreview | BulkSmsFailure> {
  const parsed = bulkSmsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase.rpc("bulk_sms_bodies", { p_template_id: parsed.data.template_id, p_group_ids: groupsOf(parsed.data) });
  if (error) return failure(error);
  return {
    ok: true,
    recipients: data.length,
    sms: data.reduce((sum, row) => sum + smsLength(row.body).parts, 0),
    sample: data[0]?.body ?? null,
  };
}

/** Starts a send: every SMS is written down as waiting. Sending is `continueBulkSms`, a few at a time. */
export async function startBulkSms(input: unknown): Promise<{ ok: true; broadcastId: string; recipients: number } | BulkSmsFailure> {
  const parsed = bulkSmsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  if (!smsConfigured()) return { ok: false, error: "smsNotConfigured" };
  const blocked = await quiet(ctx.supabase);
  if (blocked) return blocked;

  const { data, error } = await ctx.supabase.rpc("start_bulk_sms", { p_template_id: parsed.data.template_id, p_group_ids: groupsOf(parsed.data) });
  if (error || !data[0]) return failure(error);
  refresh();
  return { ok: true, broadcastId: data[0].broadcast_id, recipients: data[0].recipients };
}

/**
 * Sends the next waiting SMS of a send and says how many are left. The page
 * calls it until none are; a send that was interrupted is picked up the same
 * way later. Each SMS is taken by one caller only.
 */
export async function continueBulkSms(
  broadcastIdInput: unknown,
): Promise<{ ok: true; sent: number; failed: number; waiting: number } | BulkSmsFailure> {
  const broadcastId = z.uuid().safeParse(broadcastIdInput);
  if (!broadcastId.success) return { ok: false, error: "notFound" };
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "notConfigured" };
  if (!smsConfigured()) return { ok: false, error: "smsNotConfigured" };
  const blocked = await quiet(ctx.supabase);
  if (blocked) return blocked;

  const sms = getProviders().sms;
  // A batch is one request, but each SMS in it is only heard of again through
  // the service's delivery report: without an address for that, one by one.
  const batched = sms.callbackUrl !== null;
  const claimed = await ctx.supabase.rpc("claim_bulk_sms", { p_broadcast_id: broadcastId.data, p_limit: batched ? BATCH : ONE_BY_ONE });
  if (claimed.error) return failure(claimed.error);

  const totals = { sent: 0, failed: 0 };
  // The delivery status is written by the server's key, as for every message.
  const record = async (id: string, result: { ok: true; providerId: string | null } | { ok: false; error: string }) => {
    await admin
      .from("messages")
      .update(
        result.ok
          ? { status: "sent", error: null, sent_at: new Date().toISOString(), provider_id: result.providerId }
          : { status: "failed", error: result.error, sent_at: null },
      )
      .eq("id", id)
      .eq("status", "queued");
    totals[result.ok ? "sent" : "failed"] += 1;
  };

  if (batched && claimed.data.length > 1) {
    const result = await sms.sendBatch(claimed.data.map((row) => ({ recipient: row.recipient, body: row.body })));
    await Promise.all(
      claimed.data.map((row, index) =>
        record(
          row.id,
          !result.ok
            ? { ok: false, error: result.error }
            : result.accepted[index]
              ? { ok: true, providerId: `${result.id}/${index}` }
              : { ok: false, error: "Eskiz: not accepted" },
        ),
      ),
    );
  } else {
    const queue = [...claimed.data];
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const result = await sms.send(next.recipient, next.body);
        await record(next.id, result.ok ? { ok: true, providerId: result.id ?? null } : { ok: false, error: result.error });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  const left = await ctx.supabase.from("messages").select("id", { count: "exact", head: true }).eq("broadcast_id", broadcastId.data).eq("status", "queued");
  if (left.error) return failure(left.error);
  refresh();
  return { ok: true, ...totals, waiting: left.count ?? 0 };
}

// ── The saved texts: the owner's (Settings → Templates) ──

async function owner() {
  const ctx = await staff();
  return ctx?.user.role === "owner" ? ctx : null;
}

/** Saves a new text, or changes one. */
export async function saveSmsText(input: unknown): Promise<{ ok: true } | BulkSmsFailure> {
  const parsed = smsTextSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await owner();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { id, ...values } = parsed.data;
  if (id) {
    const { data, error } = await ctx.supabase.from("sms_templates").update(values).eq("id", id).is("archived_at", null).select("id");
    if (error) return failure(error);
    if (data.length === 0) return { ok: false, error: "notFound" };
  } else {
    const { error } = await ctx.supabase.from("sms_templates").insert(values);
    if (error) return failure(error);
  }
  refresh();
  return { ok: true };
}

/** Archives a text: it can no longer be sent; what was sent with it stays in the history. */
export async function archiveSmsText(idInput: unknown): Promise<{ ok: true } | BulkSmsFailure> {
  const id = z.uuid().safeParse(idInput);
  if (!id.success) return { ok: false, error: "notFound" };
  const ctx = await owner();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase.from("sms_templates").update({ archived_at: new Date().toISOString() }).eq("id", id.data).is("archived_at", null).select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "notFound" };
  refresh();
  return { ok: true };
}
