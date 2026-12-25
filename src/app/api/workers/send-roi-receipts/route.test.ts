import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  receiptKeys: new Set<string>(),
}));

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "accounts") {
        return {
          select: async () => ({
            data: [{ id: "acc-1", name: "Acme", owner_user_id: "owner-1" }],
            error: null,
          }),
        };
      }
      if (table === "deals") {
        return {
          select: () => ({
            eq: () => ({ eq: async () => ({ data: [{ value: 120000 }], error: null }) }),
          }),
        };
      }
      if (table === "whatsapp_service_ledger") {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({
                data: [{ delivered_service_count: 1200, ctwa_free_count: 150 }],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "monthly_roi_receipts") {
        return {
          insert: async (row: { account_id: string; billing_month: string }) => {
            const key = `${row.account_id}:${row.billing_month}`;
            if (h.receiptKeys.has(key)) {
              return { error: { code: "23505", message: "duplicate" } };
            }
            h.receiptKeys.add(key);
            return { error: null };
          },
        };
      }
      return {};
    },
  }),
}));

import { GET, POST } from "./route";

describe("GET / POST /api/workers/send-roi-receipts", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "roi-secret");
    vi.stubEnv("RESEND_API_KEY", "");
    h.receiptKeys.clear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("enforces CRON_SECRET Bearer auth for GET and POST", async () => {
    const res = await POST(new Request("http://localhost/api/workers/send-roi-receipts", { method: "POST" }));
    expect(res.status).toBe(401);
    const getRes = await GET(new Request("http://localhost/api/workers/send-roi-receipts"));
    expect(getRes.status).toBe(401);
  });

  it("supports GET for Vercel Cron with valid CRON_SECRET", async () => {
    const res = await GET(
      new Request("http://localhost/api/workers/send-roi-receipts", {
        headers: { authorization: "Bearer roi-secret" },
      }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).sent).toBe(1);
  });

  it("inserts at most one monthly ROI receipt per account idempotently", async () => {
    const req = () =>
      new Request("http://localhost/api/workers/send-roi-receipts", {
        method: "POST",
        headers: { authorization: "Bearer roi-secret" },
      });
    const r1 = await POST(req());
    const r2 = await POST(req());
    expect((await r1.json()).sent).toBe(1);
    expect((await r2.json()).skippedDuplicate).toBe(1);
  });
});
