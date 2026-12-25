import { beforeEach, describe, expect, it, vi } from "vitest";

const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";

const h = vi.hoisted(() => ({
  rows: [] as { id: string; status: string; whatsapp_message_id: string | null }[],
  send: vi.fn(),
  failSaves: false,
}));

vi.mock("@/lib/auth/account", async (original) => ({
  ...(await original<typeof import("@/lib/auth/account")>()),
  requireRole: async () => ({ supabase: { from }, accountId: "acct-1", userId: "u-1" }),
}));
vi.mock("@/lib/whatsapp/meta-api", () => ({ sendTemplateMessage: h.send }));
vi.mock("@/lib/whatsapp/encryption", () => ({ decrypt: (v: string) => v }));
vi.mock("@/lib/whatsapp/config-selector", () => ({
  queryAccountWhatsAppConfig: async () => ({
    data: { phone_number_id: "pn-1", access_token: "tok" },
    error: null,
  }),
}));
vi.mock("@/lib/whatsapp/template-body", () => ({
  resolveTemplateRow: async () => ({ row: null, language: "en_US", malformed: false }),
}));
vi.mock("@/lib/rate-limit", async (original) => ({
  ...(await original<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: () => ({ success: true }),
}));

function from() {
  let patch: Record<string, unknown> | null = null;
  let ids: string[] = [];
  const b: Record<string, unknown> = {
    select: () => b,
    update: (row: Record<string, unknown>) => {
      patch = row;
      return b;
    },
    eq: (col: string, value: string) => {
      if (col === "id") ids = [value];
      return b;
    },
    in: (col: string, values: string[]) => {
      if (col === "id") ids = values;
      return b;
    },
    then: (resolve: (r: unknown) => unknown) => {
      const hits = h.rows.filter((r) => ids.includes(r.id));
      if (patch) {
        if (h.failSaves) return resolve({ error: { message: "db down" } });
        for (const row of hits) Object.assign(row, patch);
      }
      return resolve({ data: hits, error: null });
    },
  };
  return b;
}

import { POST } from "./route";

async function post(recipients: unknown[]) {
  const res = await POST(
    new Request("http://localhost/api/whatsapp/broadcast", {
      method: "POST",
      body: JSON.stringify({ recipients, template_name: "promo" }),
    }),
  );
  return { status: res.status, body: await res.json() };
}

describe("POST /api/whatsapp/broadcast", () => {
  beforeEach(() => {
    h.rows = [
      { id: R1, status: "pending", whatsapp_message_id: null },
      { id: R2, status: "delivered", whatsapp_message_id: "wamid.old" },
    ];
    h.failSaves = false;
    h.send.mockReset();
    h.send.mockImplementation(async ({ to }: { to: string }) => ({ messageId: `wamid.${to}` }));
  });

  it("records each send itself and does not send a delivered row again", async () => {
    const { body } = await post([
      { phone: "+14155550001", recipient_id: R1 },
      { phone: "+14155550002", recipient_id: R2 },
    ]);
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.rows[0]).toMatchObject({ status: "sent", whatsapp_message_id: "wamid.14155550001" });
    expect(body.results).toMatchObject([
      { recipient_id: R1, status: "sent", saved: true },
      { recipient_id: R2, status: "sent", whatsapp_message_id: "wamid.old", saved: true },
    ]);
  });

  it("sends nothing when one entry is unusable or belongs to another account", async () => {
    for (const bad of [
      {},
      null,
      { phone: 14155550002 },
      { phone: "+14155550002", recipient_id: "x" },
      { phone: "+14155550002", recipient_id: "33333333-3333-4333-8333-333333333333" },
    ]) {
      const { status } = await post([{ phone: "+14155550001", recipient_id: R1 }, bad]);
      expect(status).toBe(400);
    }
    expect(h.send).not.toHaveBeenCalled();
  });

  it("refuses more recipients than one request can carry", async () => {
    const { status } = await post(Array.from({ length: 101 }, () => ({ phone: "+14155550001" })));
    expect(status).toBe(400);
    expect(h.send).not.toHaveBeenCalled();
  });

  it("tells the browser when a result still has to be saved", async () => {
    h.failSaves = true;
    const { body } = await post([{ phone: "+14155550001", recipient_id: R1 }]);
    expect(body.results[0]).toMatchObject({ status: "sent", whatsapp_message_id: "wamid.14155550001", saved: false });
  });
});
