import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

import { deliveryUpdate } from "./delivery";
import type { DeliveryState } from "./types";

/** How many SMS one run asks about, how long after sending the first question waits, and when asking stops. */
const LIMIT = 40;
const WAIT_MINUTES = 5;
const GIVE_UP_HOURS = 48;

export type DeliveryCheckSummary = { asked: number; delivered: number; failed: number };

/**
 * Asks the SMS service about SMS that were sent and never reported on: the
 * ones sent one by one, whose id the service can be asked about. (One of a
 * batch is only known from the service's own report.) Runs with the
 * reminders job; after two days an SMS is left as "sent".
 */
export async function runDeliveryChecks(
  now: Date,
  deps: {
    admin: SupabaseClient<Database>;
    status: (id: string) => Promise<{ state: DeliveryState; name: string; at: string | null } | null>;
  },
): Promise<DeliveryCheckSummary> {
  const summary: DeliveryCheckSummary = { asked: 0, delivered: 0, failed: 0 };
  const { data, error } = await deps.admin
    .from("messages")
    .select("id, provider_id")
    .eq("channel", "sms")
    .eq("status", "sent")
    .is("delivered_at", null)
    .not("provider_id", "is", null)
    .not("provider_id", "like", "%/%")
    .lt("sent_at", new Date(now.getTime() - WAIT_MINUTES * 60_000).toISOString())
    .gt("sent_at", new Date(now.getTime() - GIVE_UP_HOURS * 3_600_000).toISOString())
    // The ones asked about longest ago first, so every SMS gets its turn.
    .order("claimed_at", { ascending: true, nullsFirst: true })
    .limit(LIMIT);
  if (error) throw new Error(error.message);

  for (const message of data) {
    summary.asked += 1;
    const answer = await deps.status(message.provider_id!);
    const change = answer ? deliveryUpdate(answer, now) : null;
    // claimed_at remembers when this SMS was last asked about.
    const { error: failed } = await deps.admin
      .from("messages")
      .update({ ...(change ?? {}), claimed_at: now.toISOString() })
      .eq("id", message.id)
      .eq("status", "sent");
    if (failed) throw new Error(failed.message);
    if (answer?.state === "delivered") summary.delivered += 1;
    if (answer?.state === "failed") summary.failed += 1;
  }
  return summary;
}
