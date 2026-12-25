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

import { GET, POST } from "./route";

describe("GET / POST /api/workers/process-webhooks", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron-secret-123");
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
      new Request("http://localhost/api/workers/process-webhooks?purge=1", {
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
