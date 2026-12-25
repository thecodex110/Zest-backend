import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/lib/auth/account";

const h = vi.hoisted(() => ({
  requireRole: vi.fn(),
  sub: null as Record<string, unknown> | null,
  updated: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/auth/account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account")>();
  return {
    ...actual,
    requireRole: h.requireRole,
  };
});

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: h.sub, error: null }),
        }),
      }),
      update: (patch: Record<string, unknown>) => ({
        eq: async () => {
          h.updated = patch;
          return { error: null };
        },
      }),
    }),
  }),
}));

import { POST } from "./route";

describe("POST /api/billing/cancel", () => {
  beforeEach(() => {
    h.requireRole.mockReset();
    h.sub = null;
    h.updated = null;
  });

  it("denies non-owner callers with 403", async () => {
    h.requireRole.mockRejectedValue(new ForbiddenError("Owner role required"));
    const res = await POST();
    expect(res.status).toBe(403);
    expect(h.updated).toBeNull();
  });

  it("marks cancel_at_period_end true for the owner", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", role: "owner" });
    h.sub = { account_id: "acc-1", razorpay_subscription_id: null, status: "active" };
    const res = await POST();
    expect(res.status).toBe(200);
    expect(h.updated?.cancel_at_period_end).toBe(true);
  });
});
