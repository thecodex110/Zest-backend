import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/lib/auth/account";

const h = vi.hoisted(() => ({
  requireRole: vi.fn(),
}));

vi.mock("@/lib/auth/account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account")>();
  return { ...actual, requireRole: h.requireRole };
});

import { GET } from "./route";

function makeExportClient() {
  const tables: Record<string, Record<string, unknown>[]> = {
    contacts: [{ id: "c1", phone: "+919999999999", name: "=CMD()", email: "a@b.com", company: "Acme" }],
    deals: [{ id: "d1", title: "Flat 3BHK", value: 5000000, currency: "INR", status: "open" }],
    message_templates: [{ id: "t1", name: "welcome", category: "Utility", status: "APPROVED" }],
    conversations: [{ id: "v1", contact_id: "c1", status: "open", unread_count: 1 }],
  };
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          order: async () => ({ data: tables[table] ?? [], error: null }),
        }),
      }),
    }),
  };
}

describe("GET /api/account/export", () => {
  beforeEach(() => {
    h.requireRole.mockReset();
  });

  it("denies agents/viewers with 403", async () => {
    h.requireRole.mockRejectedValue(new ForbiddenError("Admin role required"));
    const res = await GET(new Request("http://localhost/api/account/export"));
    expect(res.status).toBe(403);
  });

  it("exports full workspace bundle with CSV formula neutralization and no subscription gate", async () => {
    h.requireRole.mockResolvedValue({
      accountId: "acc-1",
      role: "admin",
      account: { id: "acc-1", name: "Acme Realty" },
      supabase: makeExportClient(),
    });
    const res = await GET(new Request("http://localhost/api/account/export?format=bundle"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = await res.json();
    expect(json.contacts).toHaveLength(1);
    expect(json.deals).toHaveLength(1);
    expect(json.templates).toHaveLength(1);
    expect(json.conversations).toHaveLength(1);
    expect(json.csv.contacts).toContain("\"'=CMD()\"");
  });

  it("streams contacts CSV when requested", async () => {
    h.requireRole.mockResolvedValue({
      accountId: "acc-1",
      role: "owner",
      account: { id: "acc-1", name: "Acme Realty" },
      supabase: makeExportClient(),
    });
    const res = await GET(new Request("http://localhost/api/account/export?format=contacts-csv"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(await res.text()).toContain("+919999999999");
  });
});
