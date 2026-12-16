import { describe, expect, it } from "vitest";

import { deliveryUpdate, eskizCallbackKey, eskizCallbackUrl, readEskizReport } from "./delivery";
import { EskizProvider, eskizDeliveryState } from "./eskiz";
import { moderationByText, moderationStatus, moderationText, statusOf } from "./moderation";
import type { Fetch } from "./types";

// Eskiz as its documentation describes it; nothing here reaches a network.

function fakeFetch(answer: (url: string, init?: RequestInit) => Response) {
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  const fetch: Fetch = async (url, init) => {
    calls.push({ path: url.replace("https://notify.eskiz.uz/api", ""), init });
    return answer(url, init);
  };
  return { fetch, calls };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const LOGIN = { message: "token_generated", data: { token: "T1" }, token_type: "bearer" };
const eskiz = (answer: (path: string, init?: RequestInit) => Response, callbackUrl: string | null = null) => {
  const { fetch, calls } = fakeFetch((url, init) => (url.endsWith("/auth/login") ? json(LOGIN) : answer(url.replace("https://notify.eskiz.uz/api", ""), init)));
  return { provider: new EskizProvider({ email: "a@b.uz", password: "secret", sender: "Seon", callbackUrl, fetch }), calls };
};

describe("delivery", () => {
  it("Eskiz's words for what became of an SMS: delivered, failed, or not known yet", () => {
    for (const name of ["DELIVERED", "DELIVRD", "delivrd"]) expect(eskizDeliveryState(name)).toBe("delivered");
    for (const name of ["REJECTED", "REJECTD", "UNDELIV", "UNDELIVERABLE", "EXPIRED", "DELETED"]) expect(eskizDeliveryState(name)).toBe("failed");
    for (const name of ["NEW", "STORED", "ACCEPTED", "PARTDELIVERED", "ENROUTE", "UNKNOWN", "waiting", "", null, 7]) expect(eskizDeliveryState(name)).toBe("pending");
  });

  it("a send carries the address for delivery reports and gives back Eskiz's id", async () => {
    const { provider, calls } = eskiz(() => json({ id: "59bf10a2-aba8-4694-8fd5-0be20102a580", message: "Waiting for SMS provider", status: "waiting" }), "https://crm.example.uz/api/eskiz/callback?key=k");
    expect(await provider.send("+998901234567", "Salom")).toEqual({ ok: true, id: "59bf10a2-aba8-4694-8fd5-0be20102a580" });
    expect((calls[1].init?.body as FormData).get("callback_url")).toBe("https://crm.example.uz/api/eskiz/callback?key=k");
    // Without a public address there is nothing to call back.
    const local = eskiz(() => json({ id: "x", status: "waiting" }));
    await local.provider.send("+998901234567", "Salom");
    expect((local.calls[1].init?.body as FormData).has("callback_url")).toBe(false);
  });

  it("the callback address needs an https address and the secret; its key is not the secret", () => {
    expect(eskizCallbackUrl("http://localhost:3000", "secret")).toBeNull();
    expect(eskizCallbackUrl("https://crm.example.uz/", undefined)).toBeNull();
    const url = eskizCallbackUrl("https://crm.example.uz/", "secret")!;
    expect(url).toBe(`https://crm.example.uz/api/eskiz/callback?key=${eskizCallbackKey("secret")}`);
    expect(eskizCallbackKey("secret")).toMatch(/^[0-9a-f]{40}$/);
    expect(eskizCallbackKey("secret")).not.toContain("secret");
    expect(eskizCallbackKey("other")).not.toBe(eskizCallbackKey("secret"));
  });

  it("a delivery report names its message: by the request, and in a batch by its number too", () => {
    const one = readEskizReport({ request_id: "UUID-1", message_id: "4385062", user_sms_id: "", country: "UZ", phone_number: "998991234567", sms_count: "1", status: "DELIVRD", status_date: "2021-04-02 00:39:36" });
    expect(one).toEqual({ providerIds: ["UUID-1"], state: "delivered", name: "DELIVRD", at: "2021-04-02T00:39:36+05:00" });
    expect(readEskizReport({ request_id: "UUID-2", user_sms_id: "7", status: "UNDELIV" })).toEqual({ providerIds: ["UUID-2/7", "UUID-2"], state: "failed", name: "UNDELIV", at: null });
    expect(readEskizReport({ message_id: "1", status: "DELIVRD" })).toBeNull();
    expect(readEskizReport({ request_id: "UUID-3" })).toBeNull();
  });

  it("a report marks the message delivered, or failed with Eskiz's word; one still on its way changes nothing", () => {
    const now = new Date("2026-11-30T10:00:00Z");
    expect(deliveryUpdate({ state: "delivered", name: "DELIVRD", at: "2026-11-30T14:59:00+05:00" }, now)).toEqual({ delivered_at: "2026-11-30T14:59:00+05:00" });
    expect(deliveryUpdate({ state: "delivered", name: "DELIVERED", at: null }, now)).toEqual({ delivered_at: "2026-11-30T10:00:00.000Z" });
    expect(deliveryUpdate({ state: "failed", name: "EXPIRED", at: null }, now)).toEqual({ status: "failed", error: "Eskiz: EXPIRED" });
    expect(deliveryUpdate({ state: "pending", name: "ACCEPTED", at: null }, now)).toBeNull();
  });

  it("asks about one SMS by its id", async () => {
    const { provider, calls } = eskiz(() => json({ status: "success", data: { id: 61359094, request_id: "b169553b", status: "DELIVERED", delivery_sm_at: "2024-05-31T22:02:32Z" }, id: null }));
    expect(await provider.status("b169553b")).toEqual({ state: "delivered", name: "DELIVERED", at: "2024-05-31T22:02:32Z" });
    expect(calls[1].path).toBe("/message/sms/status_by_id/b169553b");
    expect(calls[1].init?.method).toBe("GET");
    // An answer that says nothing is "not known".
    expect(await eskiz(() => json({ message: "Not found" }, 404)).provider.status("x")).toBeNull();
  });
});

describe("a batch", () => {
  it("is one request: every SMS with its number, the phones as numbers, and the address for reports", async () => {
    const { provider, calls } = eskiz(() => json({ id: "03759b6d", message: "Waiting for SMS provider", status: ["waiting", "error"] }), "https://crm.example.uz/api/eskiz/callback?key=k");
    const result = await provider.sendBatch([
      { recipient: "+998990000000", body: "eto test" },
      { recipient: "+998980000000", body: "eto test 2" },
    ]);
    expect(result).toEqual({ ok: true, id: "03759b6d", accepted: [true, false] });
    expect(calls.map((call) => call.path)).toEqual(["/auth/login", "/message/sms/send-batch"]);
    const body = JSON.parse(calls[1].init?.body as string);
    expect(body).toMatchObject({
      messages: [
        { user_sms_id: "0", to: 998990000000, text: "eto test" },
        { user_sms_id: "1", to: 998980000000, text: "eto test 2" },
      ],
      from: "Seon",
      callback_url: "https://crm.example.uz/api/eskiz/callback?key=k",
    });
    expect(Number.isInteger(body.dispatch_id)).toBe(true);
    expect((calls[1].init?.headers as Record<string, string>)["content-type"]).toBe("application/json");
  });

  it("a refused request fails every SMS of it with Eskiz's reason", async () => {
    const { provider } = eskiz(() => json({ message: "Insufficient balance" }, 402));
    expect(await provider.sendBatch([{ recipient: "+998990000000", body: "x" }])).toEqual({ ok: false, error: "Eskiz 402: Insufficient balance" });
  });
});

describe("balance and approval", () => {
  it("reads the balance; a service that does not answer gives none", async () => {
    const { provider, calls } = eskiz(() => json({ data: { balance: 148500 }, status: "success" }));
    expect(await provider.balance()).toBe(148500);
    expect(calls[1].path).toBe("/user/get-limit");
    expect(await eskiz(() => json({ message: "Server error" }, 500)).provider.balance()).toBeNull();
    expect(await new EskizProvider({ email: undefined, password: undefined }).balance()).toBeNull();
  });

  it("lists the texts sent in with their status, and sends one in", async () => {
    const { provider, calls } = eskiz((path) =>
      path === "/user/templates"
        ? json({ success: true, result: [{ id: 1, template: "", original_text: "Eskiz API test 2", status: "moderation" }, { id: 2, template: "", original_text: "Salom", status: "service" }] })
        : json({ template: "Yangi matn" }),
    );
    expect(await provider.templates()).toEqual([
      { id: 1, text: "Eskiz API test 2", status: "moderation" },
      { id: 2, text: "Salom", status: "service" },
    ]);
    expect(await provider.submitTemplate("Yangi matn")).toEqual({ ok: true });
    expect(calls.at(-1)?.path).toBe("/user/template");
    expect((calls.at(-1)?.init?.body as FormData).get("template")).toBe("Yangi matn");
  });

  it("a text is known by its wording as it goes out; the later answer for the same wording counts", () => {
    expect(moderationText("  Hurmatli {student}, ertaga dars boʻlmaydi. ")).toBe("Hurmatli {student}, ertaga dars bo'lmaydi.");
    expect(["moderation", "inproccess", "service", "reklama", "rejected", "something new"].map(moderationStatus)).toEqual(["inReview", "inReview", "approved", "advertising", "rejected", "inReview"]);
    const moderation = moderationByText([
      { id: 5, text: "Salom", status: "service" },
      { id: 2, text: "Salom", status: "rejected" },
      { id: 3, text: "Hurmatli {student}, ertaga dars bo'lmaydi.", status: "moderation" },
    ]);
    expect(statusOf(moderation, "Salom")).toBe("approved");
    expect(statusOf(moderation, "Hurmatli {student}, ertaga dars boʻlmaydi.")).toBe("inReview");
    expect(statusOf(moderation, "Never sent in")).toBe("none");
  });
});
