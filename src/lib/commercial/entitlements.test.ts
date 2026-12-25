import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  EntitlementError,
  assertEntitlement,
  loadAccountSubscription,
} from "./entitlements";

function makeFakeDb(opts: {
  subscription?: Record<string, unknown> | null;
  counts?: Record<string, number>;
  accountCreatedAt?: string;
  failing?: string;
}) {
  const failure = { message: "connection reset" };
  return {
    from: (table: string) => {
      if (table === "account_subscriptions") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () =>
                opts.failing === table
                  ? { data: null, error: failure }
                  : { data: opts.subscription ?? null, error: null },
            }),
          }),
        };
      }
      if (table === "accounts") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.accountCreatedAt ? { created_at: opts.accountCreatedAt } : null,
                error: null,
              }),
            }),
          }),
        };
      }
      const chain = {
        eq: () => chain,
        is: () => chain,
        gt: () => chain,
        then: (
          resolve: (val: { count: number | null; error: { message: string } | null }) => unknown,
        ) =>
          Promise.resolve(
            resolve(
              opts.failing === table
                ? { count: null, error: failure }
                : { count: opts.counts?.[table] ?? 0, error: null },
            ),
          ),
      };
      return {
        select: () => chain,
      };
    },
  } as unknown as SupabaseClient;
}

describe("assertEntitlement", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("bypasses all checks cleanly when ENFORCE_PLAN_LIMITS is not 'true'", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "false");
    const db = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "starter", status: "expired", billing_cycle: "monthly" },
      counts: { contacts: 999_999 },
    });
    await expect(assertEntitlement(db, "a1", "contacts", 10)).resolves.toBeUndefined();
    await expect(assertEntitlement(db, "a1", "mcp")).resolves.toBeUndefined();
  });

  it("blocks seats/contacts/wabas/activeFlows when Starter quota is exceeded", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "true");
    const db = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "starter", status: "active", billing_cycle: "monthly" },
      counts: { profiles: 2, account_invitations: 0, contacts: 2000, whatsapp_config: 1, flows: 3 },
    });

    await expect(assertEntitlement(db, "a1", "seats", 1)).rejects.toMatchObject({
      status: 402,
      payload: { code: "PLAN_LIMIT_REACHED", resource: "seats", current: 2, limit: 2, recommendedPlan: "growth" },
    });
    await expect(assertEntitlement(db, "a1", "contacts", 1)).rejects.toBeInstanceOf(EntitlementError);
    await expect(assertEntitlement(db, "a1", "wabas", 1)).rejects.toMatchObject({
      payload: { recommendedPlan: "business" },
    });
    await expect(assertEntitlement(db, "a1", "activeFlows", 1)).rejects.toMatchObject({
      payload: { recommendedPlan: "growth" },
    });
  });

  it("gates webhooks, mcp, byoAi, and paymentReminders by tier", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "true");
    const starterDb = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "starter", status: "active", billing_cycle: "monthly" },
    });
    await expect(assertEntitlement(starterDb, "a1", "webhooks")).rejects.toMatchObject({ status: 403 });
    await expect(assertEntitlement(starterDb, "a1", "byoAi")).rejects.toMatchObject({ status: 403 });
    await expect(assertEntitlement(starterDb, "a1", "paymentReminders")).rejects.toMatchObject({ status: 403 });
    await expect(assertEntitlement(starterDb, "a1", "mcp")).rejects.toMatchObject({ status: 403 });

    const growthDb = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "growth", status: "active", billing_cycle: "monthly" },
    });
    await expect(assertEntitlement(growthDb, "a1", "webhooks")).resolves.toBeUndefined();
    await expect(assertEntitlement(growthDb, "a1", "byoAi")).resolves.toBeUndefined();
    await expect(assertEntitlement(growthDb, "a1", "paymentReminders")).resolves.toBeUndefined();
    await expect(assertEntitlement(growthDb, "a1", "mcp")).rejects.toMatchObject({
      status: 403,
      payload: { recommendedPlan: "business" },
    });
  });

  it("allows unlimited activeFlows on Business and blocks broadcasts when canceled", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "true");
    const businessDb = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "business", status: "active", billing_cycle: "annual" },
      counts: { flows: 999 },
    });
    await expect(assertEntitlement(businessDb, "a1", "activeFlows", 10)).resolves.toBeUndefined();

    const canceledDb = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "growth", status: "canceled", billing_cycle: "monthly" },
    });
    await expect(assertEntitlement(canceledDb, "a1", "broadcasts")).rejects.toMatchObject({
      status: 402,
      payload: { code: "PLAN_LIMIT_REACHED", resource: "broadcasts" },
    });
  });

  it("refuses instead of lifting the limit when usage cannot be counted", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "true");
    const db = makeFakeDb({
      subscription: { account_id: "a1", plan_code: "starter", status: "active", billing_cycle: "monthly" },
      failing: "contacts",
    });
    await expect(assertEntitlement(db, "a1", "contacts", 1)).rejects.toThrow(/connection reset/);
  });

  it("stops broadcasts once the trial is over", async () => {
    vi.stubEnv("ENFORCE_PLAN_LIMITS", "true");
    const db = makeFakeDb({ subscription: null, accountCreatedAt: "2020-01-01T00:00:00Z" });
    await expect(assertEntitlement(db, "a1", "broadcasts")).rejects.toMatchObject({ status: 402 });
  });
});

describe("loadAccountSubscription", () => {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

  it("counts the trial from signup, not from now", async () => {
    const createdAt = daysAgo(10);
    const sub = await loadAccountSubscription(makeFakeDb({ accountCreatedAt: createdAt }), "a1");
    expect(sub).toMatchObject({ plan_code: "growth", status: "trialing" });
    expect(Date.parse(sub.trial_ends_at!) - Date.parse(createdAt)).toBe(14 * 86_400_000);
  });

  it("reports a lapsed trial as expired", async () => {
    expect(
      (await loadAccountSubscription(makeFakeDb({ accountCreatedAt: daysAgo(15) }), "a1")).status,
    ).toBe("expired");
    const stored = { account_id: "a1", plan_code: "growth", status: "trialing", trial_ends_at: daysAgo(1) };
    expect((await loadAccountSubscription(makeFakeDb({ subscription: stored }), "a1")).status).toBe("expired");
  });

  it("does not show a paying customer a trial when the lookup fails", async () => {
    await expect(
      loadAccountSubscription(makeFakeDb({ failing: "account_subscriptions" }), "a1"),
    ).rejects.toThrow(/subscription lookup failed/);
  });
});
