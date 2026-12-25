import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  requireRole: vi.fn(),
  codeRow: null as { id: string; referrer_account_id: string } | null,
  inserts: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/auth/account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account")>();
  return { ...actual, requireRole: h.requireRole };
});

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "referral_codes") {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: h.codeRow, error: null }) }),
          }),
        };
      }
      if (table === "referral_attributions") {
        return {
          insert: async (row: Record<string, unknown>) => {
            h.inserts.push(row);
            return { error: null };
          },
        };
      }
      return {};
    },
  }),
}));

import { POST } from "./route";

describe("POST /api/referrals attribution", () => {
  beforeEach(() => {
    h.requireRole.mockReset();
    h.codeRow = { id: "rc-1", referrer_account_id: "acc-referrer" };
    h.inserts = [];
  });

  it("blocks self-referral attempts with 400", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-referrer", role: "owner" });
    const res = await POST(
      new Request("http://localhost/api/referrals", {
        method: "POST",
        body: JSON.stringify({ code: "ZEST-SELF-1234" }),
      }),
    );
    expect(res.status).toBe(400);
    expect(h.inserts).toHaveLength(0);
  });

  it("records valid referral attribution once", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-new", role: "owner" });
    const res = await POST(
      new Request("http://localhost/api/referrals", {
        method: "POST",
        body: JSON.stringify({ code: "ZEST-AGENCY-9999" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(h.inserts).toEqual([
      { referred_account_id: "acc-new", referral_code_id: "rc-1" },
    ]);
  });
});
