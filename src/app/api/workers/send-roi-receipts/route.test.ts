import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  inputs: [] as Array<Record<string, unknown>>,
  /** account_id -> sent_at */
  receipts: new Map<string, string | null>(),
  inputsError: null as { message: string } | null,
  send: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    batch = { send: h.send };
  },
}));

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    rpc: () => ({
      range: async (from: number, to: number) => ({
        data: h.inputs.filter((i) => !h.receipts.get(String(i.account_id))).slice(from, to + 1),
        error: h.inputsError,
      }),
    }),
    from: () => ({
      upsert: async (rows: Array<{ account_id: string }>) => {
        for (const row of rows) {
          if (!h.receipts.has(row.account_id)) h.receipts.set(row.account_id, null);
        }
        return { error: null };
      },
      update: ({ sent_at }: { sent_at: string | null }) => ({
        eq: () => ({
          in: (_col: string, ids: string[]) => {
            const release = () => ids.forEach((id) => h.receipts.set(id, sent_at));
            return {
              is: () => ({
                select: async () => {
                  const free = ids.filter((id) => h.receipts.get(id) === null);
                  free.forEach((id) => h.receipts.set(id, sent_at));
                  return { data: free.map((account_id) => ({ account_id })), error: null };
                },
              }),
              then: (resolve: (v: { error: null }) => unknown) => {
                release();
                return Promise.resolve(resolve({ error: null }));
              },
            };
          },
        }),
      }),
    }),
  }),
}));

import { GET, POST } from "./route";

const run = (secret = "roi-secret", handler = GET) =>
  handler(
    new Request("http://localhost/api/workers/send-roi-receipts", {
      method: handler === GET ? "GET" : "POST",
      headers: { authorization: `Bearer ${secret}` },
    }),
  );

const account = (id: string, recipients = [`${id}@example.test`]) => ({
  account_id: id,
  account_name: `Workspace ${id}`,
  deals_won_count: 1,
  deals_won_value_inr: 1000,
  delivered_service_count: 1200,
  ctwa_free_count: 150,
  recipients,
});

describe("GET / POST /api/workers/send-roi-receipts", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "roi-secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.inputs = [account("a"), account("b")];
    h.inputsError = null;
    h.receipts.clear();
    h.send.mockReset().mockResolvedValue({ data: { data: [] }, error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("enforces CRON_SECRET Bearer auth for GET and POST", async () => {
    expect((await run("wrong")).status).toBe(401);
    expect((await run("wrong", POST)).status).toBe(401);
    expect(h.send).not.toHaveBeenCalled();
  });

  it("emails every workspace once, however often it runs", async () => {
    expect(await (await run()).json()).toMatchObject({ sent: 2, failed: 0 });
    expect(h.send.mock.calls[0][0].map((m: { to: string[] }) => m.to)).toEqual([
      ["a@example.test"],
      ["b@example.test"],
    ]);
    expect(await (await run()).json()).toMatchObject({ pending: 0, sent: 0 });
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it("sends again on the next run when Resend refuses the batch", async () => {
    h.send.mockResolvedValueOnce({ data: null, error: { message: "rate limited" } });
    const failed = await run();
    expect(failed.status).toBe(500);
    expect(await failed.json()).toMatchObject({ sent: 0, failed: 2 });
    expect(await (await run()).json()).toMatchObject({ sent: 2, failed: 0 });
  });

  it("retries only the address Resend rejected", async () => {
    h.send.mockResolvedValueOnce({
      data: { data: [], errors: [{ index: 1, message: "invalid address" }] },
      error: null,
    });
    expect(await (await run()).json()).toMatchObject({ sent: 1, failed: 1 });
    expect(h.receipts.get("a")).toBeTruthy();
    expect(h.receipts.get("b")).toBeNull();
  });

  it("keeps the receipt but sends nothing without a Resend key", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await (await run()).json()).toMatchObject({ pending: 2, sent: 0 });
    expect(h.receipts.get("a")).toBeNull();
    expect(h.send).not.toHaveBeenCalled();
  });

  it("splits large installs into batches Resend accepts", async () => {
    h.inputs = Array.from({ length: 250 }, (_, i) => account(`acc-${i}`));
    expect(await (await run()).json()).toMatchObject({ sent: 250 });
    expect(h.send.mock.calls.map(([mails]) => mails.length)).toEqual([100, 100, 50]);
  });

  it("answers 500 when the figures cannot be read", async () => {
    h.inputsError = { message: "timeout" };
    expect((await run()).status).toBe(500);
  });
});
