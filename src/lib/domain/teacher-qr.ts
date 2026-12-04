// The code a teacher's page shows for the reception scanner:
//   t1.<teacher_id>.<time_step>.<signature>
// A step is 30 seconds of Unix time; the signature is HMAC-SHA256 of
// "t1.<teacher_id>.<time_step>" with the teacher's secret, in hex. The
// database checks it the same way (supabase/migrations/20261220100000_teacher_checkin.sql).

export const QR_STEP_SECONDS = 30;

/** The 30-second step a moment falls in. */
export const qrStep = (at: Date) => Math.floor(at.getTime() / 1000 / QR_STEP_SECONDS);

/** Seconds until the code shown at `at` is replaced by the next one. */
export const secondsLeftInStep = (at: Date) => QR_STEP_SECONDS - (Math.floor(at.getTime() / 1000) % QR_STEP_SECONDS);

export async function teacherQrCode(secret: string, teacherId: string, at: Date): Promise<string> {
  const payload = `t1.${teacherId}.${qrStep(at)}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  return `${payload}.${Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}
