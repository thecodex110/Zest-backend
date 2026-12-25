import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const single = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn(() => ({ single })));

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({ rpc }),
}));

import { GET, POST } from "./route";

const call = (method: "GET" | "POST", secret?: string) =>
  (method === "GET" ? GET : POST)(
    new Request("http://localhost/api/workers/check-sla", {
      method,
      headers: secret ? { authorization: `Bearer ${secret}` } : {},
    }),
  );

// Which chats and deals raise an alert is covered by supabase/ci/worker-checks.sql.
describe("GET / POST /api/workers/check-sla", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "sla-secret");
    rpc.mockClear();
    single.mockReset().mockResolvedValue({
      data: { accounts_checked: 3, stalled_deals: 1, unanswered_chats: 2 },
      error: null,
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["GET", "POST"] as const)("denies %s without the secret", async (method) => {
    expect((await call(method)).status).toBe(401);
    expect((await call(method, "wrong")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["GET", "POST"] as const)("runs the scan on %s and reports the counts", async (method) => {
    const res = await call(method, "sla-secret");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accountsChecked: 3, stalledDeals: 1, unansweredChats: 2 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("raise_sla_alerts");
  });

  it("reports a failed scan instead of answering 200", async () => {
    single.mockResolvedValue({ data: null, error: { message: "timeout" } });
    expect((await call("GET", "sla-secret")).status).toBe(500);
  });
});
