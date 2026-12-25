import type { MetadataRoute } from "next";
import { SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";
import { resolveSiteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = resolveSiteUrl();

  const staticPaths = [
    { path: "/", priority: 1.0 },
    { path: "/pricing", priority: 0.9 },
    { path: "/demo", priority: 0.9 },
    { path: "/solutions", priority: 0.8 },
    { path: "/compare", priority: 0.7 },
    { path: "/help", priority: 0.7 },
    { path: "/about", priority: 0.6 },
    { path: "/privacy", priority: 0.4 },
    { path: "/terms", priority: 0.4 },
    { path: "/contact", priority: 0.5 },
  ];

  const solutionEntries = SOLUTIONS_CATALOG.map((vertical) => ({
    url: `${siteUrl}/solutions/${vertical.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [
    ...staticPaths.map(({ path, priority }) => ({
      url: `${siteUrl}${path}`,
      changeFrequency: "weekly" as const,
      priority,
    })),
    ...solutionEntries,
  ];
}
