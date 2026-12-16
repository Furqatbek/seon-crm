import { z } from "zod";

import { botTexts, staffBotTexts, studentAppTexts } from "@/lib/notify/bot-texts";
import { secretMatches } from "@/lib/notify/secret";
import { appNotifyStore, getProviders, getPushSender, messageLog, testNotifyData } from "@/lib/notify/store";
import { pushTestAssigned, pushTestClosed, type TestNotifyDeps } from "@/lib/notify/test-notify";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The database calls this when a group test is given and when it is over,
 * with `Authorization: Bearer <CRON_SECRET>`. Given: the group's students get
 * a push that opens the test. Over: students and parents get the result,
 * the teacher, the owner and managers the summary. Safe to call twice.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization");
  const presented = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!secretMatches(presented, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });
  const body = z.object({ test_id: z.uuid(), event: z.enum(["assigned", "closed"]) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("Bad request", { status: 400 });
  const admin = createAdminClient();
  if (!admin) return new Response("Not configured", { status: 503 });

  const providers = getProviders();
  const deps: TestNotifyDeps = {
    ...testNotifyData(admin),
    store: appNotifyStore(admin),
    push: getPushSender(),
    texts: studentAppTexts,
    parentTexts: botTexts,
    staffTexts: staffBotTexts,
    log: messageLog(admin, admin),
    providers,
    telegram: providers.telegram,
    appUrl: process.env.APP_URL?.replace(/\/$/, "") ?? null,
  };
  const summary = body.data.event === "assigned" ? await pushTestAssigned(deps, body.data.test_id) : await pushTestClosed(deps, body.data.test_id);
  return Response.json(summary);
}
