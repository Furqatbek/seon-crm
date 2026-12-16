import { z } from "zod";

// Messages are keys under bulkSms.errors in messages/*.json.

/** What a saved text may carry: the student's name and the centre's. */
export const BULK_SMS_PLACEHOLDERS = ["student", "centre"] as const;

const body = z.string().trim().max(1000, "tooLong");
const optionalBody = body.transform((text) => (text === "" ? null : text));

/** A saved text: a name, the Uzbek text, and Russian and English when there are any. */
export const smsTextSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "nameRequired").max(80, "tooLong"),
  body_uz: body.min(1, "textRequired"),
  body_ru: optionalBody,
  body_en: optionalBody,
});
export type SmsTextInput = z.input<typeof smsTextSchema>;
export type SmsTextValues = z.output<typeof smsTextSchema>;

/** A send: one saved text, to every active student or to the students of chosen groups. */
export const bulkSmsSchema = z
  .object({
    template_id: z.uuid("templateRequired"),
    audience: z.enum(["all", "groups"]),
    group_ids: z.array(z.uuid()).max(200),
  })
  .superRefine((value, ctx) => {
    if (value.audience === "groups" && value.group_ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["group_ids"], message: "groupsRequired" });
    }
  });
export type BulkSmsInput = z.input<typeof bulkSmsSchema>;

export type BulkSmsErrorKey =
  | "notAllowed"
  | "notConfigured"
  | "smsNotConfigured"
  | "quietHours"
  | "templateRequired"
  | "groupsRequired"
  | "noTemplate"
  | "nobody"
  | "notFound"
  | "nameRequired"
  | "textRequired"
  | "tooLong"
  | "generic";

export type BulkSmsFailure = {
  ok: false;
  error: BulkSmsErrorKey;
  /** For quietHours: when nothing is sent, "HH:MM". */
  quiet?: { from: string; to: string };
};
