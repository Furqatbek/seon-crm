import type { BatchResult, DeliveryState, Fetch, SendResult, SmsProvider } from "./types.ts";

// SMS through Eskiz.uz, as its documentation describes it
// (https://documenter.getpostman.com/view/663428/RzfmES4z).

const API = "https://notify.eskiz.uz/api";
/** Eskiz's shared sender name, used until the centre has its own. */
const DEFAULT_SENDER = "4546";
const TIMEOUT_MS = 15_000;

/** How Eskiz names what became of a message, or of one part of it. */
const DELIVERED = new Set(["DELIVERED", "DELIVRD"]);
const FAILED = new Set(["REJECTED", "REJECTD", "UNDELIV", "UNDELIVERABLE", "EXPIRED", "DELETED"]);

/** NEW, STORED, ACCEPTED, PARTDELIVERED, ENROUTE, UNKNOWN and anything new are "not known yet". */
export function eskizDeliveryState(status: unknown): DeliveryState {
  const name = typeof status === "string" ? status.trim().toUpperCase() : "";
  return DELIVERED.has(name) ? "delivered" : FAILED.has(name) ? "failed" : "pending";
}

/** A text as Eskiz has it for approval. */
export type EskizTemplate = {
  id: number;
  /** The text that was sent in. */
  text: string;
  /** moderation · inproccess · service (approved) · reklama (approved as advertising) · rejected */
  status: string;
};

type Json = Record<string, unknown> | null;
const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value ?? "no details"));

/**
 * Logs in with email and password for a token (it lives 30 days), keeps it,
 * and logs in again once when a request comes back 401.
 * A phone is given as +998XXXXXXXXX; Eskiz takes it without the plus.
 */
export class EskizProvider implements SmsProvider {
  readonly channel = "sms" as const;
  private readonly email: string | undefined;
  private readonly password: string | undefined;
  private readonly sender: string;
  /** Where Eskiz reports each delivery, or null when the CRM has no public address. */
  readonly callbackUrl: string | null;
  private readonly fetch: Fetch;
  private token: string | null = null;
  /** One login at a time, however many messages are waiting for it. */
  private login: Promise<string> | null = null;

  constructor(options: { email: string | undefined; password: string | undefined; sender?: string; callbackUrl?: string | null; fetch?: Fetch }) {
    this.email = options.email;
    this.password = options.password;
    this.sender = options.sender || DEFAULT_SENDER;
    this.callbackUrl = options.callbackUrl ?? null;
    this.fetch = options.fetch ?? fetch;
  }

  get configured(): boolean {
    return Boolean(this.email && this.password);
  }

  private async logIn(): Promise<string> {
    const form = new FormData();
    form.set("email", this.email ?? "");
    form.set("password", this.password ?? "");
    const response = await this.fetch(`${API}/auth/login`, { method: "POST", body: form });
    const result = (await response.json().catch(() => null)) as { data?: { token?: string }; message?: string } | null;
    const token = result?.data?.token;
    if (!response.ok || !token) {
      throw new Error(`Eskiz login ${response.status}: ${result?.message ?? "no token"}`);
    }
    return token;
  }

  private async getToken(fresh: boolean): Promise<string> {
    if (this.token && !fresh) return this.token;
    this.login ??= this.logIn().finally(() => {
      this.login = null;
    });
    this.token = await this.login;
    return this.token;
  }

  /** One call with the token; once more with a new token when the old one ran out. */
  private async call(path: string, init: () => RequestInit): Promise<{ response: Response; json: Json }> {
    const once = async (fresh: boolean) => {
      const token = await this.getToken(fresh);
      const request = init();
      // A service that does not answer must not hold a page or a job for long.
      return this.fetch(`${API}${path}`, { ...request, signal: AbortSignal.timeout(TIMEOUT_MS), headers: { ...(request.headers as Record<string, string> | undefined), authorization: `Bearer ${token}` } });
    };
    let response = await once(false);
    if (response.status === 401) {
      this.token = null;
      response = await once(true);
    }
    return { response, json: (await response.json().catch(() => null)) as Json };
  }

  private failure(response: Response, json: Json): string {
    return `Eskiz ${response.status}: ${text(json?.message)}`;
  }

  async send(recipient: string, body: string): Promise<SendResult> {
    if (!this.configured) return { ok: false, error: "SMS is not configured" };
    try {
      const { response, json } = await this.call("/message/sms/send", () => {
        const form = new FormData();
        form.set("mobile_phone", recipient.replace(/\D/g, ""));
        form.set("message", body);
        form.set("from", this.sender);
        if (this.callbackUrl) form.set("callback_url", this.callbackUrl);
        return { method: "POST", body: form };
      });
      if (!response.ok) return { ok: false, error: this.failure(response, json) };
      // {"id": "<uuid>", "message": "Waiting for SMS provider", "status": "waiting"}
      return typeof json?.id === "string" && json.id !== "" ? { ok: true, id: json.id } : { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Eskiz: request failed" };
    }
  }

  /** Many SMS in one request. Each carries its number in the batch, which the delivery report gives back. */
  async sendBatch(messages: Array<{ recipient: string; body: string }>): Promise<BatchResult> {
    if (!this.configured) return { ok: false, error: "SMS is not configured" };
    try {
      const { response, json } = await this.call("/message/sms/send-batch", () => ({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: messages.map((message, index) => ({ user_sms_id: String(index), to: Number(message.recipient.replace(/\D/g, "")), text: message.body })),
          from: this.sender,
          // Eskiz's own number for a batch: the second it was sent.
          dispatch_id: Math.floor(Date.now() / 1000),
          callback_url: this.callbackUrl ?? "",
        }),
      }));
      if (!response.ok || typeof json?.id !== "string") return { ok: false, error: this.failure(response, json) };
      // {"id": "<uuid>", "message": "Waiting for SMS provider", "status": ["waiting", "waiting"]}
      const statuses = Array.isArray(json.status) ? json.status : [];
      return { ok: true, id: json.id, accepted: messages.map((_, index) => statuses[index] === undefined || statuses[index] === "waiting") };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Eskiz: request failed" };
    }
  }

  /** What became of one SMS, by the id `send` returned. Null when Eskiz does not say. */
  async status(id: string): Promise<{ state: DeliveryState; name: string; at: string | null } | null> {
    if (!this.configured) return null;
    try {
      const { response, json } = await this.call(`/message/sms/status_by_id/${encodeURIComponent(id)}`, () => ({ method: "GET" }));
      const data = json?.data as { status?: unknown; delivery_sm_at?: unknown } | undefined;
      if (!response.ok || typeof data?.status !== "string") return null;
      return { state: eskizDeliveryState(data.status), name: data.status, at: typeof data.delivery_sm_at === "string" ? data.delivery_sm_at : null };
    } catch {
      return null;
    }
  }

  /** The account's balance as Eskiz reports it, or null when it cannot be read. */
  async balance(): Promise<number | null> {
    if (!this.configured) return null;
    try {
      const { response, json } = await this.call("/user/get-limit", () => ({ method: "GET" }));
      const balance = (json?.data as { balance?: unknown } | undefined)?.balance;
      return response.ok && typeof balance === "number" ? balance : null;
    } catch {
      return null;
    }
  }

  /** Every text sent in for approval, with its status. Null when the list cannot be read. */
  async templates(): Promise<EskizTemplate[] | null> {
    if (!this.configured) return null;
    try {
      const { response, json } = await this.call("/user/templates", () => ({ method: "GET" }));
      if (!response.ok || !Array.isArray(json?.result)) return null;
      return (json.result as Array<Record<string, unknown>>).flatMap((row) =>
        typeof row.id === "number" && typeof row.status === "string"
          ? [{ id: row.id, text: String(row.original_text ?? row.template ?? ""), status: row.status }]
          : [],
      );
    } catch {
      return null;
    }
  }

  /** Sends a text in for approval. */
  async submitTemplate(template: string): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!this.configured) return { ok: false, error: "SMS is not configured" };
    try {
      const { response, json } = await this.call("/user/template", () => {
        const form = new FormData();
        form.set("template", template);
        return { method: "POST", body: form };
      });
      return response.ok ? { ok: true } : { ok: false, error: this.failure(response, json) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Eskiz: request failed" };
    }
  }
}
