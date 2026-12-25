import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/account", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/account")>(
    "@/lib/auth/account",
  );
  return {
    ...actual,
    requireRole: vi.fn(async () => ({
      userId: "admin-1",
      accountId: "acct-1",
      role: "admin",
      account: { id: "acct-1", name: "Zest" },
      supabase: {
        from: () => ({
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: {
                  id: "inv-1",
                  role: "agent",
                  label: null,
                  expires_at: "2027-01-01T00:00:00.000Z",
                  created_at: "2026-12-24T00:00:00.000Z",
                },
                error: null,
              }),
            }),
          }),
        }),
      },
    })),
  };
});

import { POST } from "./route";
import { __resetRateLimitForTests } from "@/lib/rate-limit";

describe("POST /api/account/invitations base URL fallback", () => {
  beforeEach(() => {
    __resetRateLimitForTests();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("ALLOWED_INVITE_HOSTS", "app.zest.example");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("never falls back to wacrm.tech or a rejected spoofed Host header", async () => {
    const res = await POST(
      new Request("https://evil.example/api/account/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          host: "evil.example",
        },
        body: JSON.stringify({ role: "agent" }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { url: string };
    expect(body.url).not.toContain("wacrm.tech");
    expect(body.url).not.toContain("evil.example");
    expect(body.url.startsWith("http://localhost:3000/join/")).toBe(true);
  });

  it("prefers NEXT_PUBLIC_SITE_URL when configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://app.zest.example/");
    const res = await POST(
      new Request("https://app.zest.example/api/account/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "agent" }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { url: string };
    expect(body.url.startsWith("https://app.zest.example/join/")).toBe(true);
  });
});
