import { createHmac } from "node:crypto";

import { eskizDeliveryState } from "./eskiz.ts";
import type { DeliveryState } from "./types.ts";

// Whether an SMS arrived. The SMS service takes a message ("sent") and tells
// later what became of it: it calls the CRM back at /api/eskiz/callback, and
// the reminders job asks about the ones nobody reported on.

/** The key in the callback address: only the SMS service, which was given the address, knows it. */
export function eskizCallbackKey(secret: string | undefined): string | null {
  return secret ? createHmac("sha256", secret).update("eskiz-callback").digest("hex").slice(0, 40) : null;
}

/** Where the SMS service reports deliveries, or null: it needs a public https address and the cron secret. */
export function eskizCallbackUrl(appUrl: string | undefined, secret: string | undefined): string | null {
  const key = eskizCallbackKey(secret);
  const base = appUrl?.trim().replace(/\/$/, "");
  return key && base?.startsWith("https://") ? `${base}/api/eskiz/callback?key=${key}` : null;
}

export type DeliveryReport = {
  /** `messages.provider_id` values the report may belong to, the most exact first. */
  providerIds: string[];
  state: DeliveryState;
  /** The service's own word for it: DELIVRD, UNDELIV, … */
  name: string;
  /** When it happened, or null. */
  at: string | null;
};

/**
 * Reads a delivery report as Eskiz posts it:
 * {"request_id": "UUID", "message_id": "4385062", "user_sms_id": "…", "country": "UZ",
 *  "phone_number": "998991234567", "sms_count": "1", "status": "DELIVRD", "status_date": "2021-04-02 00:39:36"}
 * request_id is the id `send` and `send-batch` returned; in a batch user_sms_id is
 * the message's number in it. Null when the report names no message.
 */
export function readEskizReport(body: Record<string, unknown>): DeliveryReport | null {
  const requestId = typeof body.request_id === "string" ? body.request_id.trim() : "";
  if (requestId === "" || typeof body.status !== "string") return null;
  const own = typeof body.user_sms_id === "string" || typeof body.user_sms_id === "number" ? String(body.user_sms_id).trim() : "";
  // "2021-04-02 00:39:36" is Tashkent time.
  const date = typeof body.status_date === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(body.status_date) ? `${body.status_date.replace(" ", "T")}+05:00` : null;
  return {
    providerIds: own === "" ? [requestId] : [`${requestId}/${own}`, requestId],
    state: eskizDeliveryState(body.status),
    name: body.status,
    at: date,
  };
}

/** What a report changes on a message that was "sent": nothing while it is still on its way. */
export function deliveryUpdate(report: Pick<DeliveryReport, "state" | "name" | "at">, now: Date) {
  if (report.state === "delivered") return { delivered_at: report.at ?? now.toISOString() };
  if (report.state === "failed") return { status: "failed" as const, error: `Eskiz: ${report.name}` };
  return null;
}
