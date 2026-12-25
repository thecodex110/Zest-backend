const FALLBACK_SITE_URL = "http://localhost:3000";

function defaultEnvSiteUrl(): string | undefined {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit;

  // Vercel automatically sets hostnames without a scheme during builds/runtime.
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    return vercelHost.startsWith("http://") || vercelHost.startsWith("https://")
      ? vercelHost
      : `https://${vercelHost}`;
  }

  return undefined;
}

/**
 * Resolves the canonical public origin for metadata, sitemaps, and robots.txt.
 * Uses NEXT_PUBLIC_SITE_URL first, then Vercel's deployment URL env vars when
 * running on Vercel, and falls back safely to localhost during local dev.
 */
export function resolveSiteUrl(raw = defaultEnvSiteUrl()): string {
  const trimmed = raw?.trim();
  if (!trimmed) return FALLBACK_SITE_URL;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return FALLBACK_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export function resolveMetadataBase(raw = process.env.NEXT_PUBLIC_SITE_URL): URL {
  return new URL(resolveSiteUrl(raw));
}
