import { deliveryUpdate, eskizCallbackKey, readEskizReport } from "@/lib/notify/delivery";
import { secretMatches } from "@/lib/notify/secret";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Eskiz calls this when it knows what became of an SMS (the address goes
 * out with every send as callback_url). The key in the address is the proof
 * that the caller was given it. The report marks the message delivered, or
 * failed with Eskiz's word for why; anything else is acknowledged and ignored.
 */
export async function POST(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  if (!secretMatches(key, eskizCallbackKey(process.env.CRON_SECRET) ?? undefined)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return new Response("Not configured", { status: 503 });

  // The documentation says "POST data" without a format: JSON and form fields are both read.
  const raw = await request.text();
  let body: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
  } catch {
    body = Object.fromEntries(new URLSearchParams(raw));
  }
  const report = body ? readEskizReport(body) : null;
  const change = report ? deliveryUpdate(report, new Date()) : null;
  if (!report || !change) return Response.json({ ok: true });

  for (const providerId of report.providerIds) {
    // Only a message still "sent" and not yet reported on: a late or repeated report changes nothing.
    const { data, error } = await admin
      .from("messages")
      .update(change)
      .eq("provider_id", providerId)
      .eq("channel", "sms")
      .eq("status", "sent")
      .is("delivered_at", null)
      .select("id");
    if (error) return new Response("Failed", { status: 500 });
    if (data.length > 0) break;
  }
  return Response.json({ ok: true });
}
