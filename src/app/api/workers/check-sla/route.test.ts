import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  insertedNotifications: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "accounts") {
        return {
          select: async () => ({
            data: [{ id: "acc-1", owner_user_id: "owner-1" }],
            error: null,
          }),
        };
      }
      if (table === "sla_alert_rules") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { stalled_deal_hours: 48, unanswered_chat_minutes: 30, enabled: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "deals") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                lt: () => ({
                  limit: async () => ({
                    data: [{ id: "d-1", title: "3BHK Flat", assigned_to: null }],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "conversations") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                lt: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "c-1",
                        contact_id: "ct-1",
                        assigned_agent_id: "rep-1",
                        last_inbound_at: "2026-12-20T00:00:00.000Z",
                        last_reply_at: null,
                      },
                      {
                        id: "c-2",
                        contact_id: "ct-2",
                        assigned_agent_id: "rep-2",
                        last_inbound_at: "2026-12-20T00:00:00.000Z",
                        last_reply_at: "2026-12-20T00:05:00.000Z",
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "notifications") {
        return {
          insert: async (row: Record<string, unknown>) => {
            h.insertedNotifications.push(row);
            return { error: null };
          },
        };
      }
      return {};
    },
  }),
}));

import { GET, POST } from "./route";

describe("GET / POST /api/workers/check-sla", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "sla-secret");
    h.insertedNotifications = [];
  });
  afterEach(() => vi.unstubAllEnvs());

  it("denies unauthorized requests with 401", async () => {
    const res = await POST(
      new Request("http://localhost/api/workers/check-sla", { method: "POST" }),
    );
    expect(res.status).toBe(401);
    const getRes = await GET(new Request("http://localhost/api/workers/check-sla"));
    expect(getRes.status).toBe(401);
  });

  it("supports GET for Vercel Cron with valid CRON_SECRET", async () => {
    const res = await GET(
      new Request("http://localhost/api/workers/check-sla", {
        headers: { authorization: "Bearer sla-secret" },
      }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).accountsChecked).toBe(1);
  });

  it("alerts on stalled deals and unanswered chats while skipping replied threads", async () => {
    const res = await POST(
      new Request("http://localhost/api/workers/check-sla", {
        method: "POST",
        headers: { authorization: "Bearer sla-secret" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      accountsChecked: 1,
      stalledDeals: 1,
      unansweredChats: 1,
    });
    expect(h.insertedNotifications).toHaveLength(2);
    expect(h.insertedNotifications[0].user_id).toBe("owner-1");
    expect(h.insertedNotifications[1].user_id).toBe("rep-1");
  });
});
