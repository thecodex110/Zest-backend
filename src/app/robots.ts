import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/site-url";

/**
 * Allow search engines to index Zest's public marketing, pricing, demo,
 * solution, comparison, and help pages while disallowing authenticated
 * workspace screens, auth flows, invite tokens, internal prototypes, and APIs.
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = resolveSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/pricing",
          "/demo",
          "/solutions",
          "/help",
          "/compare",
          "/about",
          "/privacy",
          "/terms",
          "/contact",
        ],
        disallow: [
          "/dashboard",
          "/inbox",
          "/contacts",
          "/pipelines",
          "/broadcasts",
          "/automations",
          "/flows",
          "/agents",
          "/notifications",
          "/settings",
          "/onboarding",
          "/concepts",
          "/login",
          "/signup",
          "/forgot-password",
          "/reset-password",
          "/join",
          "/auth",
          "/api",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
