import { runAppNotifications, studentPush } from "@/lib/notify/app-notify";
import { studentAppTexts, botTexts, staffBotTexts } from "@/lib/notify/bot-texts";
import { runOfferNotifications } from "@/lib/notify/offer-notify";
import { runPointsMessages } from "@/lib/notify/points-messages";
import { runReceiptAlerts, runReceiptDecisions } from "@/lib/notify/receipt-notify";
import { runDeliveryChecks } from "@/lib/notify/delivery-check";
import { runReminders } from "@/lib/notify/reminders";
import { secretMatches } from "@/lib/notify/secret";
import { runStaffAlerts } from "@/lib/notify/staff-alerts";
import {
  appEventData,
  appNotifyStore,
  getProviders,
  getPushSender,
  messageLog,
  offerEventData,
  receiptAlertData,
  receiptDecisionData,
  pointsMessageData,
  reminderData,
  removeDeletedAvatars,
  staffAlertData,
} from "@/lib/notify/store";
import { createAdminClient } from "@/lib/supabase/admin";

// Sending a batch of messages can take a while.
export const maxDuration = 60;

/**
 * Supabase Cron calls this every 15 minutes with
 * `Authorization: Bearer <CRON_SECRET>`. It finds what is due (payment and
 * lesson reminders, the points messages, the student app's notifications,
 * then alerts to staff about leads in the shared inbox), fills the templates, sends and logs. Safe to call twice: every message has a dedupe key.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization");
  const presented = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!secretMatches(presented, process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return new Response("Not configured", { status: 503 });

  const now = new Date();
  const log = messageLog(admin, admin);
  // A student who has the app is told by push; everyone else on Telegram as before.
  const appDeps = { store: appNotifyStore(admin), push: getPushSender() };
  const events = appEventData(admin);
  const app = studentPush(appDeps, events.centreName);
  const summary = await runReminders(now, { data: reminderData(admin), log, providers: getProviders(), app });
  // The points messages for students and parents ride on the same run.
  const points = await runPointsMessages(now, { data: pointsMessageData(admin), log, providers: getProviders(), texts: botTexts, app });
  // "Your account is linked to the centre", for accounts linked since the last runs.
  const appNotifications = await runAppNotifications(now, { ...appDeps, data: events, texts: studentAppTexts });
  // The voucher that is about to expire, and tomorrow's or today's booked open lesson.
  const offers = await runOfferNotifications(now, { ...appDeps, data: offerEventData(admin), texts: studentAppTexts }).catch((error) => {
    console.error("offer notifications", error);
    return null;
  });
  // Leads waiting in the shared inbox: alerts that were held back at night, and the 30-minute reminder.
  const staff = await runStaffAlerts(now, {
    data: staffAlertData(admin),
    log,
    telegram: getProviders().telegram,
    texts: staffBotTexts,
    appUrl: process.env.APP_URL?.replace(/\/$/, "") ?? null,
  });
  // Receipts: staff are told of the ones still waiting (those sent at night, now), students of each decision.
  const receipts = await (async () => ({
    alerts: await runReceiptAlerts(now, { data: receiptAlertData(admin), log, telegram: getProviders().telegram, texts: staffBotTexts, appUrl: process.env.APP_URL?.replace(/\/$/, "") ?? null }),
    decisions: await runReceiptDecisions(now, { ...appDeps, data: receiptDecisionData(admin), texts: studentAppTexts }),
  }))().catch((error) => {
    console.error("receipt messages", error);
    return null;
  });
  // Profile photos of accounts deleted in the app since the last runs.
  const photosRemoved = await removeDeletedAvatars(admin).catch((error) => {
    console.error("deleted avatars", error);
    return 0;
  });
  // Whether the SMS sent lately arrived, for those the SMS service has not reported on.
  const sms = getProviders().sms;
  const delivery = await runDeliveryChecks(now, { admin, status: (id) => sms.status(id) }).catch((error) => {
    console.error("delivery checks", error);
    return null;
  });
  return Response.json({ ...summary, points, staff, app: appNotifications, offers, receipts, photosRemoved, delivery });
}
