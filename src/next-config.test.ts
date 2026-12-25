import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import nextConfig from "../next.config";

async function cacheControlFor(pathname: string) {
  const rules = (await nextConfig.headers?.()) ?? [];
  const values = rules
    .filter((rule) => getPathMatch(rule.source, { strict: true })(pathname))
    .flatMap((rule) => rule.headers)
    .filter((header) => header.key.toLowerCase() === "cache-control")
    .map((header) => header.value);
  return values.at(-1);
}

const dashboardRoutes = readdirSync(join(__dirname, "app", "(dashboard)"), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => `/${entry.name}`);

const authRoutes = readdirSync(join(__dirname, "app", "(auth)"), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => `/${entry.name}`);

describe("next.config Cache-Control", () => {
  it.each([
    "/",
    "/pricing",
    "/demo",
    "/solutions",
    "/solutions/real-estate",
    "/help",
    "/compare",
    "/about",
    "/privacy",
    "/terms",
    "/contact",
  ])(
    "allows public marketing route %s to revalidate without shared long-term edge stalls",
    async (pathname) => {
      const value = await cacheControlFor(pathname);
      expect(value).toBe("public, max-age=0, must-revalidate");
      expect(value).not.toMatch(/s-maxage=31536000|private/);
    },
  );

  it.each([
    ...authRoutes,
    ...dashboardRoutes,
    "/onboarding",
    "/concepts",
    "/inbox/123",
    "/settings/team",
    "/join/abc",
  ])("keeps %s out of shared caches", async (pathname) => {
    const value = await cacheControlFor(pathname);
    expect(value).toBe("private, no-store");
    expect(value).not.toMatch(/public|s-maxage|stale-while-revalidate/);
  });

  it("sends no-store on API and auth callback routes", async () => {
    expect(await cacheControlFor("/api/whatsapp/templates")).toBe("no-store");
    expect(await cacheControlFor("/auth/callback")).toBe("no-store");
  });

  it.each(["/_next/static/chunks/app.js", "/_next/image"])(
    "leaves %s to Next's own caching",
    async (pathname) => {
      expect(await cacheControlFor(pathname)).toBeUndefined();
    },
  );
});
