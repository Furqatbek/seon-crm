import { describe, expect, it } from "vitest";

import { devSmsServiceName, sendDevSmsCode } from "./devsms";
import type { Fetch } from "./types";

function fake(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetch: Fetch = async (url, init) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  };
  return { fetch, calls };
}

const code = { token: "key-1", phone: "+998901234567", code: "561166", kind: "sign_up", serviceName: "Seon oʻquv markazi" } as const;

describe("DevSMS codes", () => {
  it("sends a sign-up code as a universal OTP with the centre's name", async () => {
    const { fetch, calls } = fake(200, { success: true, data: { sms_id: 126, status: "sent" } });
    expect(await sendDevSmsCode({ ...code, fetch })).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://devsms.uz/api/sms/send");
    expect(new Headers(calls[0].init.headers).get("authorization")).toBe("Bearer key-1");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      phone: "998901234567",
      type: "universal_otp",
      template_type: 3,
      service_name: "Seon oquv markazi",
      otp_code: "561166",
    });
  });

  it("uses the confirm-an-action text for someone who already has an account", async () => {
    const { fetch, calls } = fake(200, { success: true });
    await sendDevSmsCode({ ...code, kind: "confirm", fetch });
    expect(JSON.parse(String(calls[0].init.body)).template_type).toBe(1);
  });

  it("reports a refusal with DevSMS's words, and an unreachable service", async () => {
    const refused = fake(403, { success: false, error: "Korxona nomi nomaqbul deb topildi", charged: false });
    expect(await sendDevSmsCode({ ...code, fetch: refused.fetch })).toEqual({ ok: false, error: "DevSMS 403: Korxona nomi nomaqbul deb topildi" });
    const poor = fake(400, { success: false, error: "Balansda yetarli mablag' yo'q" });
    expect((await sendDevSmsCode({ ...code, fetch: poor.fetch })).ok).toBe(false);
    const down: Fetch = async () => {
      throw new Error("connect timeout");
    };
    expect(await sendDevSmsCode({ ...code, fetch: down })).toEqual({ ok: false, error: "DevSMS: connect timeout" });
  });

  it("counts a charged message with an unknown result as sent", async () => {
    const { fetch } = fake(400, { success: false, error: "natija noma'lum", charged: true, sms_id: 125 });
    expect(await sendDevSmsCode({ ...code, fetch })).toEqual({ ok: true });
  });

  it("asks nothing of DevSMS for a name or a code it would refuse", async () => {
    const { fetch, calls } = fake(200, { success: true });
    expect((await sendDevSmsCode({ ...code, serviceName: "ʻ", fetch })).ok).toBe(false);
    expect((await sendDevSmsCode({ ...code, code: "123456789", fetch })).ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("makes a name of letters, digits, spaces, dots and dashes, 2 to 50 long", () => {
    expect(devSmsServiceName("Seon oʻquv markazi")).toBe("Seon oquv markazi");
    expect(devSmsServiceName("  Seon   Topik!  ")).toBe("Seon Topik");
    expect(devSmsServiceName("A-1 Study.uz")).toBe("A-1 Study.uz");
    expect(devSmsServiceName("x".repeat(80))).toHaveLength(50);
    expect(devSmsServiceName("?")).toBeNull();
  });
});
