import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  claimed: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ id: string; patch: Record<string, unknown> }>,
  processor: vi.fn(),
  purgeCount: 0,
}));

vi.mock("@/app/api/whatsapp/webhook/route", () => ({}));
vi.mock("@/lib/whatsapp/webhook-processor-registry", () => ({
  getRegisteredWebhookProcessor: () => h.processor,
}));
vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    rpc: async (fn: string) => {
      if (fn === "claim_webhook_events") return { data: h.claimed, error: null };
      if (fn === "purge_old_webhook_events") return { data: h.purgeCount, error: null };
      return { data: null, error: null };
    },
    from: () => ({
      update: (patch: Record<string, unknown>) => ({
        eq: async (_col: string, id: string) => {
          h.updates.push({ id, patch });
          return { error: null };
        },
      }),
    }),
  }),
}));

import { signerFingerprint } from "@/lib/whatsapp/webhook-signature";
import { GET, POST } from "./route";

describe("GET / POST /api/workers/process-webhooks", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron-secret-123");
    vi.stubEnv("META_APP_SECRET", "app-one,app-two");
    h.claimed = [];
    h.updates = [];
    h.processor.mockReset();
    h.purgeCount = 0;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects missing/wrong Bearer CRON_SECRET with 401 and unset secret with 503", async () => {
    const bad = await POST(
      new Request("http://localhost/api/workers/process-webhooks", {
        method: "POST",
        headers: { authorization: "Bearer wrong" },
      }),
    );
    expect(bad.status).toBe(401);

    vi.stubEnv("CRON_SECRET", "");
    const unset = await POST(
      new Request("http://localhost/api/workers/process-webhooks", {
        method: "POST",
        headers: { authorization: "Bearer cron-secret-123" },
      }),
    );
    expect(unset.status).toBe(503);
  });

  function run() {
    return POST(
      new Request("http://localhost/api/workers/process-webhooks", {
        method: "POST",
        headers: { authorization: "Bearer cron-secret-123" },
      }),
    );
  }

  function messageEvent(id: string, from: string, receivedAt: string) {
    return {
      id,
      event_type: "message:text",
      attempts: 1,
      phone_number_id: "pn-1",
      received_at: receivedAt,
      payload: { entry: [{ changes: [{ value: { messages: [{ id, from }] } }] }] },
    };
  }

  it("hands each event the app that signed it, not the first one configured", async () => {
    h.claimed = [
      { id: "e1", event_type: "x", attempts: 1, payload: {}, signer_fingerprint: signerFingerprint("app-two") },
      { id: "e2", event_type: "x", attempts: 1, payload: {}, signer_fingerprint: null },
    ];
    h.processor.mockResolvedValue(undefined);
    await run();
    expect(h.processor.mock.calls.map((call) => call[1])).toEqual([
      { secret: "app-two", hasOtherApps: true },
      { secret: "app-one", hasOtherApps: true },
    ]);
  });

  it("does not process an event whose app is no longer configured", async () => {
    h.claimed = [
      { id: "e1", event_type: "x", attempts: 5, payload: {}, signer_fingerprint: signerFingerprint("removed") },
    ];
    expect((await (await run()).json()).deadLettered).toBe(1);
    expect(h.processor).not.toHaveBeenCalled();
    expect(h.updates[0].patch.last_error).toContain("META_APP_SECRET");
  });

  it("keeps one customer's messages in the order they arrived", async () => {
    h.claimed = [
      messageEvent("late", "911", "2026-12-25T10:00:00.002Z"),
      messageEvent("other", "922", "2026-12-25T10:00:00.003Z"),
      messageEvent("early", "911", "2026-12-25T10:00:00.001Z"),
    ];
    const log: string[] = [];
    h.processor.mockImplementation(async (payload) => {
      const { id } = payload.entry[0].changes[0].value.messages[0];
      log.push(`start ${id}`);
      await new Promise((resolve) => setTimeout(resolve, id === "early" ? 20 : 1));
      log.push(`end ${id}`);
    });
    await run();
    expect(log.indexOf("end early")).toBeLessThan(log.indexOf("start late"));
    expect(log.indexOf("start other")).toBeLessThan(log.indexOf("end early"));
  });

  it("gives back events it has no time left for, without using up an attempt", async () => {
    vi.useFakeTimers();
    try {
      h.claimed = [
        messageEvent("e1", "911", "2026-12-25T10:00:00.001Z"),
        messageEvent("e2", "911", "2026-12-25T10:00:00.002Z"),
      ];
      h.processor.mockImplementation(async () => {
        vi.setSystemTime(Date.now() + 45_000);
      });
      expect(await (await run()).json()).toMatchObject({ done: 1, released: 1 });
    } finally {
      vi.useRealTimers();
    }
    expect(h.updates.find((u) => u.id === "e2")?.patch).toMatchObject({
      status: "pending",
      attempts: 0,
    });
  });

  it("marks succeeded events done, retries transient errors, and dead-letters attempt 5", async () => {
    h.claimed = [
      { id: "e1", event_type: "message:text", attempts: 1, payload: { entry: [] } },
      { id: "e2", event_type: "message:text", attempts: 2, payload: { entry: [] } },
      { id: "e3", event_type: "status:delivered", attempts: 5, payload: { entry: [] } },
    ];
    h.processor
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("transient timeout"))
      .mockRejectedValueOnce(new Error("permanent failure"));

    const res = await POST(
      new Request("http://localhost/api/workers/process-webhooks", {
        method: "POST",
        headers: { authorization: "Bearer cron-secret-123" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      claimed: 3,
      done: 1,
      retried: 1,
      deadLettered: 1,
      released: 0,
      purged: 0,
    });
    expect(h.updates.find((u) => u.id === "e1")?.patch.status).toBe("done");
    expect(h.updates.find((u) => u.id === "e2")?.patch.status).toBe("pending");
    expect(h.updates.find((u) => u.id === "e3")?.patch.status).toBe("dead_letter");
  });

  it("supports GET for Vercel Cron with the exact same CRON_SECRET auth", async () => {
    const unauth = await GET(new Request("http://localhost/api/workers/process-webhooks"));
    expect(unauth.status).toBe(401);

    h.claimed = [{ id: "e-get", event_type: "message:text", attempts: 1, payload: { entry: [] } }];
    h.processor.mockResolvedValueOnce(undefined);
    const ok = await GET(
      new Request("http://localhost/api/workers/process-webhooks", {
        headers: { authorization: "Bearer cron-secret-123" },
      }),
    );
    expect(ok.status).toBe(200);
    expect((await ok.json()).done).toBe(1);
  });
});
