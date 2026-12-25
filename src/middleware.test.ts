import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";

// --- Scenario knobs the mock reads -----------------------------------------
// `mockUser`         — what getUser() resolves to (a refreshed session ⇒ user,
//                      or null for the logged-out path).
// `refreshedCookies` — cookies Supabase writes via setAll() during getUser(),
//                      i.e. the freshly *rotated* auth token. The whole point
//                      of the test is that these must survive onto whatever
//                      response the middleware returns — including redirects.
let mockUser: { id: string } | null = null;
let mockGetUserError: Error | null = null;
let lastCreateServerClientArgs: [string, string] | null = null;
let refreshedCookies: Array<{
  name: string;
  value: string;
  options: Record<string, unknown>;
}> = [];

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    url: string,
    key: string,
    opts: {
      cookies: { setAll: (c: typeof refreshedCookies) => void };
    },
  ) => {
    lastCreateServerClientArgs = [url, key];
    return {
      auth: {
        // Mirrors real auth-js: an expired access token is transparently
        // refreshed inside getUser(), which rotates the refresh token and
        // pushes the new cookies through setAll() before resolving.
        getUser: async () => {
          if (mockGetUserError) throw mockGetUserError;
          if (refreshedCookies.length) opts.cookies.setAll(refreshedCookies);
          return { data: { user: mockUser }, error: null };
        },
      },
    };
  },
}));

// Imported after the mock is registered.
const { middleware } = await import("./middleware");

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  delete process.env.NEXT_PUBLIC_UI_PREVIEW;
  mockUser = null;
  mockGetUserError = null;
  lastCreateServerClientArgs = null;
  refreshedCookies = [];
});

afterEach(() => vi.clearAllMocks());

const ROTATED = {
  name: "sb-test-auth-token",
  value: "rotated-refresh-token",
  options: { path: "/", httpOnly: true },
};

describe("middleware — refreshed auth cookies survive redirects", () => {
  it("carries the rotated token when redirecting a signed-in user off /login", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/login"),
    );

    // Redirect to /dashboard…
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/dashboard");
    // …and the rotated cookie MUST ride along, otherwise the browser keeps
    // replaying the now-consumed refresh token and the session wedges until
    // the user manually clears cookies.
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });

  it("carries the rotated token when redirecting an unauth user to /login", async () => {
    mockUser = null;
    // Even on the logged-out path getUser() may emit cookie writes (e.g.
    // clearing a dead session); those must not be dropped on the redirect.
    refreshedCookies = [{ ...ROTATED, value: "cleared" }];

    const res = await middleware(
      new NextRequest("https://app.test/dashboard"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
    expect(res.cookies.get(ROTATED.name)?.value).toBe("cleared");
  });

  it("redirects a signed-in user with an invite token to /join/<token>", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/login?invite=abc123"),
    );

    expect(res.headers.get("location")).toContain("/join/abc123");
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });

  it("passes through (no redirect) for a signed-in user on a protected page", async () => {
    mockUser = { id: "user-1" };
    refreshedCookies = [ROTATED];

    const res = await middleware(
      new NextRequest("https://app.test/dashboard"),
    );

    // No redirect — the normal NextResponse.next() already carries cookies.
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get(ROTATED.name)?.value).toBe(ROTATED.value);
  });
});

describe("middleware — every dashboard route requires a session", () => {
  // Read the route group rather than hard-coding a list, so a new page added
  // under src/app/(dashboard)/ fails here until it is added to
  // protectedPaths. /flows, /agents and /notifications were missed that way
  // and rendered a broken page to signed-out visitors instead of redirecting.
  const dashboardRoutes = readdirSync(join(__dirname, "app", "(dashboard)"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `/${entry.name}`);

  it("finds the dashboard route group", () => {
    expect(dashboardRoutes).toContain("/dashboard");
  });

  it.each(dashboardRoutes)("redirects a signed-out visitor from %s to /login", async (route) => {
    mockUser = null;

    const res = await middleware(new NextRequest(`https://app.test${route}`));

    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });
});

describe("middleware — fail-safe error and missing-config handling", () => {
  it("trims whitespace around public Supabase env vars", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "  https://test.supabase.co\n";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = " anon-key \r\n";

    await middleware(new NextRequest("https://app.test/"));

    expect(lastCreateServerClientArgs).toEqual([
      "https://test.supabase.co",
      "anon-key",
    ]);
  });

  it("keeps public routes up and fails closed on protected routes when Supabase env vars are missing", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      const homeRes = await middleware(new NextRequest("https://app.test/"));
      expect(homeRes.status).toBe(200);

      const healthRes = await middleware(new NextRequest("https://app.test/api/health"));
      expect(healthRes.status).toBe(200);

      const webhookRes = await middleware(new NextRequest("https://app.test/api/whatsapp/webhook"));
      expect(webhookRes.status).toBe(200);

      const dashRes = await middleware(new NextRequest("https://app.test/dashboard"));
      expect(dashRes.status).toBe(307);
      expect(new URL(dashRes.headers.get("location")!).pathname).toBe("/login");

      const apiRes = await middleware(new NextRequest("https://app.test/api/whatsapp/send"));
      expect(apiRes.status).toBe(503);
    } finally {
      errSpy.mockRestore();
    }
  });

  it("keeps public routes up and fails closed when getUser throws", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      mockGetUserError = new Error("fetch failed");

      const homeRes = await middleware(new NextRequest("https://app.test/"));
      expect(homeRes.status).toBe(200);

      const dashRes = await middleware(new NextRequest("https://app.test/dashboard"));
      expect(dashRes.status).toBe(307);
      expect(new URL(dashRes.headers.get("location")!).pathname).toBe("/login");

      const apiRes = await middleware(new NextRequest("https://app.test/api/whatsapp/send"));
      expect(apiRes.status).toBe(401);
    } finally {
      errSpy.mockRestore();
    }
  });
});
