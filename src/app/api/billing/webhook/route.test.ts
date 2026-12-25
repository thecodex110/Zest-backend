import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  events: new Set<string>(),
  subs: new Map<string, Record<string, unknown>>(),
  orders: new Map<string, Record<string, unknown>>(),
  failSubWrites: false,
}));
const endOld = vi.hoisted(() => vi.fn<(id: string) => Promise<void>>());

vi.mock("@/lib/commercial/razorpay", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/commercial/razorpay")>()),
  endSupersededRazorpaySubscription: endOld,
}));

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "billing_webhook_events") {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({
                data: state.events.has(val) ? { id: val } : null,
                error: null,
              }),
            }),
          }),
          insert: async (row: { provider_event_id: string }) => {
            if (state.events.has(row.provider_event_id)) {
              return { error: { code: "23505", message: "duplicate key" } };
            }
            state.events.add(row.provider_event_id);
            return { error: null };
          },
        };
      }
      if (table === "account_subscriptions") {
        return {
          select: () => ({
            eq: (col: string, val: string) => ({
              maybeSingle: async () => {
                if (col === "account_id") return { data: state.subs.get(val) ?? null, error: null };
                const found = [...state.subs.values()].find((r) => r[col] === val) ?? null;
                return { data: found, error: null };
              },
            }),
          }),
          upsert: async (row: Record<string, unknown>) => {
            if (state.failSubWrites) return { error: { code: "57014", message: "timeout" } };
            const key = String(row.account_id);
            const prev = state.subs.get(key) ?? {};
            state.subs.set(key, { ...prev, ...row });
            return { error: null };
          },
          update: (patch: Record<string, unknown>) => ({
            eq: async (_col: string, val: string) => {
              const prev = state.subs.get(val) ?? {};
              state.subs.set(val, { ...prev, ...patch });
              return { error: null };
            },
          }),
          insert: async (row: Record<string, unknown>) => {
            state.subs.set(String(row.account_id), row);
            return { error: null };
          },
        };
      }
      if (table === "addon_orders") {
        return {
          update: (patch: Record<string, unknown>) => ({
            eq: (_col: string, val: string) => ({
              select: () => ({
                maybeSingle: async () => {
                  const found = state.orders.get(val);
                  if (!found) return { data: null, error: null };
                  Object.assign(found, patch);
                  return { data: found, error: null };
                },
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      };
    },
  }),
}));

import { POST } from "./route";

const SECRET = "rzp_test_webhook_secret";

function signedRequest(payload: Record<string, unknown>, eventId: string, secret = SECRET) {
  const body = JSON.stringify(payload);
  const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return new Request("http://localhost/api/billing/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-razorpay-signature": sig,
      "x-razorpay-event-id": eventId,
    },
    body,
  });
}

describe("POST /api/billing/webhook", () => {
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", SECRET);
    state.events.clear();
    state.subs.clear();
    state.orders.clear();
    state.failSubWrites = false;
    endOld.mockReset().mockResolvedValue(undefined);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "rzp_test_secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects invalid HMAC signatures with 401 before touching state", async () => {
    const res = await POST(signedRequest({ event: "subscription.activated" }, "evt_bad", "wrong"));
    expect(res.status).toBe(401);
    expect(state.events.size).toBe(0);
  });

  it("activates annual Growth subscription and auto-unlocks concierge setup free", async () => {
    const res = await POST(
      signedRequest(
        {
          event: "subscription.activated",
          payload: {
            subscription: {
              entity: {
                id: "sub_1",
                current_end: 1800000000,
                notes: { account_id: "acc-1", plan_code: "growth", billing_cycle: "annual" },
              },
            },
          },
        },
        "evt_1",
      ),
    );
    expect(res.status).toBe(200);
    expect(state.subs.get("acc-1")).toMatchObject({
      status: "active",
      plan_code: "growth",
      billing_cycle: "annual",
      concierge_setup_unlocked: true,
    });
  });

  it("deduplicates duplicate Razorpay webhook deliveries idempotently", async () => {
    const payload = {
      event: "subscription.halted",
      payload: {
        subscription: {
          entity: {
            id: "sub_2",
            notes: { account_id: "acc-2", plan_code: "starter", billing_cycle: "monthly" },
          },
        },
      },
    };
    const r1 = await POST(signedRequest(payload, "evt_dup"));
    const r2 = await POST(signedRequest(payload, "evt_dup"));
    expect(r1.status).toBe(200);
    expect(await r2.json()).toEqual({ status: "duplicate_ignored" });
    expect(state.subs.get("acc-2")?.status).toBe("past_due");
  });

  it("unlocks concierge_setup_unlocked on captured ₹2,499 add-on order", async () => {
    state.orders.set("order_1", {
      account_id: "acc-starter",
      addon_code: "concierge_setup",
      status: "created",
    });
    const res = await POST(
      signedRequest(
        {
          event: "payment.captured",
          payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 249900 } } },
        },
        "evt_addon_1",
      ),
    );
    expect(res.status).toBe(200);
    expect(state.orders.get("order_1")?.status).toBe("paid");
    expect(state.subs.get("acc-starter")?.concierge_setup_unlocked).toBe(true);
  });

  function subscriptionEvent(
    event: string,
    id: string,
    extra: { at?: number; end?: number; plan?: string } = {},
  ) {
    return {
      event,
      created_at: extra.at,
      payload: {
        subscription: {
          entity: {
            id,
            current_end: extra.end,
            notes: { account_id: "acc-1", plan_code: extra.plan ?? "growth", billing_cycle: "monthly" },
          },
        },
      },
    };
  }

  function currentRow(over: Record<string, unknown> = {}) {
    state.subs.set("acc-1", {
      account_id: "acc-1",
      plan_code: "business",
      billing_cycle: "monthly",
      status: "active",
      razorpay_subscription_id: "sub_new",
      razorpay_event_at: null,
      concierge_setup_unlocked: false,
      ...over,
    });
  }

  it("answers 500 and lets Razorpay's retry apply the event when a write fails", async () => {
    const payload = subscriptionEvent("subscription.activated", "sub_1");
    state.failSubWrites = true;
    const failed = await POST(signedRequest(payload, "evt_retry"));
    expect(failed.status).toBe(500);
    expect(state.subs.has("acc-1")).toBe(false);

    state.failSubWrites = false;
    const retried = await POST(signedRequest(payload, "evt_retry"));
    expect(await retried.json()).toMatchObject({ status: "ok" });
    expect(state.subs.get("acc-1")?.status).toBe("active");
  });

  it("does not cancel the current plan when an older subscription ends", async () => {
    currentRow();
    await POST(signedRequest(subscriptionEvent("subscription.cancelled", "sub_old"), "evt_old"));
    expect(state.subs.get("acc-1")).toMatchObject({
      status: "active",
      plan_code: "business",
      razorpay_subscription_id: "sub_new",
    });
  });

  it("moves to a newly paid subscription and ends the one it replaces", async () => {
    currentRow({ cancel_at_period_end: true });
    await POST(
      signedRequest(subscriptionEvent("subscription.activated", "sub_3", { plan: "agency" }), "evt_up"),
    );
    expect(endOld).toHaveBeenCalledExactlyOnceWith("sub_new");
    expect(state.subs.get("acc-1")).toMatchObject({
      plan_code: "agency",
      razorpay_subscription_id: "sub_3",
      cancel_at_period_end: false,
    });
  });

  it("keeps the old subscription on record until Razorpay confirms it ended", async () => {
    currentRow();
    endOld.mockRejectedValueOnce(new Error("network"));
    const payload = subscriptionEvent("subscription.activated", "sub_3");
    expect((await POST(signedRequest(payload, "evt_up2"))).status).toBe(500);
    expect(state.subs.get("acc-1")?.razorpay_subscription_id).toBe("sub_new");
    expect((await POST(signedRequest(payload, "evt_up2"))).status).toBe(200);
    expect(endOld).toHaveBeenCalledTimes(2);
    expect(state.subs.get("acc-1")?.razorpay_subscription_id).toBe("sub_3");
  });

  it("ignores an event older than the last one applied", async () => {
    currentRow();
    await POST(signedRequest(subscriptionEvent("subscription.charged", "sub_new", { at: 2_000 }), "evt_a"));
    await POST(signedRequest(subscriptionEvent("subscription.halted", "sub_new", { at: 1_000 }), "evt_b"));
    expect(state.subs.get("acc-1")?.status).toBe("active");
  });

  it("keeps the known period end when an event does not carry one", async () => {
    currentRow({ current_period_end: "2027-01-01T00:00:00.000Z" });
    await POST(signedRequest(subscriptionEvent("subscription.pending", "sub_new"), "evt_p"));
    expect(state.subs.get("acc-1")).toMatchObject({
      status: "past_due",
      current_period_end: "2027-01-01T00:00:00.000Z",
    });
  });

  it("leaves a trial alone when an unpaid checkout is cancelled", async () => {
    await POST(signedRequest(subscriptionEvent("subscription.cancelled", "sub_x"), "evt_x"));
    expect(state.subs.has("acc-1")).toBe(false);
  });
});
