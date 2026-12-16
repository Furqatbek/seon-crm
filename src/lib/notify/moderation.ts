import { toSmsText } from "./templates.ts";

// Approval of SMS texts at Eskiz: every text has to pass its moderation
// before the service delivers it. A text is known there by its exact wording.

/** How a text stands at the SMS service. */
export type ModerationStatus = "none" | "inReview" | "approved" | "advertising" | "rejected";

/** The wording as it is sent in and sent out: plain Latin, trimmed. */
export function moderationText(body: string): string {
  return toSmsText(body).trim();
}

/** moderation and inproccess are both "being looked at"; service is approved; reklama is approved as advertising. */
export function moderationStatus(status: string): Exclude<ModerationStatus, "none"> {
  if (status === "service") return "approved";
  if (status === "reklama") return "advertising";
  if (status === "rejected") return "rejected";
  return "inReview";
}

/**
 * The status of each text by its wording. The same wording sent in twice
 * keeps the answer of the later one.
 */
export function moderationByText(templates: ReadonlyArray<{ id: number; text: string; status: string }>): Record<string, Exclude<ModerationStatus, "none">> {
  const result: Record<string, Exclude<ModerationStatus, "none">> = {};
  for (const template of [...templates].sort((a, b) => a.id - b.id)) {
    result[template.text.trim()] = moderationStatus(template.status);
  }
  return result;
}

/** Where a text stands; "none" when it was never sent in. */
export function statusOf(moderation: Record<string, Exclude<ModerationStatus, "none">>, body: string): ModerationStatus {
  return moderation[moderationText(body)] ?? "none";
}
