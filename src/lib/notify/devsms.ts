import type { Fetch } from "./types.ts";

// Confirmation codes through DevSMS (https://devsms.uz/docs/api), used in
// place of Eskiz while DEVSMS_API_TOKEN is set. Its "universal OTP" sends one
// of four texts the operators have already approved, so nothing waits for a
// template: we give only the centre's name and the code.

const API = "https://devsms.uz/api/sms/send";
/** The hook answers Supabase sooner than this and lets a slow request finish afterwards. */
const TIMEOUT_MS = 8_000;

/** DevSMS's ready texts: 1 confirm an action · 2 reset a password · 3 sign up · 4 sign in. */
const TEMPLATE = { sign_up: 3, confirm: 1 } as const;

/**
 * A name DevSMS accepts: 2–50 letters, digits, spaces, dots and dashes.
 * Apostrophes and other marks are dropped ("Seon oʻquv markazi" → "Seon oquv markazi").
 */
export function devSmsServiceName(name: string): string | null {
  const clean = name
    // ʻ and ʼ are "modifier letters" to Unicode, so the letter classes are named one by one.
    .replace(/[^\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{N} .-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50)
    .trim();
  return clean.length >= 2 ? clean : null;
}

export type DevSmsCode = {
  token: string;
  /** +998XXXXXXXXX */
  phone: string;
  code: string;
  kind: keyof typeof TEMPLATE;
  serviceName: string;
  fetch?: Fetch;
};

/**
 * Sends one code. A failure carries DevSMS's own words, for the log only.
 * "Charged, result unknown" counts as sent: the message may well arrive, and
 * the phone's hourly allowance should not be given back for it.
 */
export async function sendDevSmsCode(options: DevSmsCode): Promise<{ ok: true } | { ok: false; error: string }> {
  const serviceName = devSmsServiceName(options.serviceName);
  if (!serviceName) return { ok: false, error: "DevSMS: the service name is empty" };
  if (!/^\d{4,8}$/.test(options.code)) return { ok: false, error: "DevSMS: the code must be 4 to 8 digits" };
  try {
    const response = await (options.fetch ?? fetch)(API, {
      method: "POST",
      headers: { authorization: `Bearer ${options.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        phone: options.phone.replace(/\D/g, ""),
        type: "universal_otp",
        template_type: TEMPLATE[options.kind],
        service_name: serviceName,
        otp_code: options.code,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as { success?: unknown; error?: unknown; charged?: unknown } | null;
    if (response.ok && body?.success === true) return { ok: true };
    if (body?.charged === true) return { ok: true };
    return { ok: false, error: `DevSMS ${response.status}: ${typeof body?.error === "string" ? body.error : "no details"}` };
  } catch (error) {
    return { ok: false, error: `DevSMS: ${error instanceof Error ? error.message : "request failed"}` };
  }
}
