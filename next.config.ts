import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Baseline security headers applied to every response.
 *
 * CSP ships as `Content-Security-Policy-Report-Only` so the browser
 * surfaces violations in the console without blocking anything — once
 * we have confidence nothing legit trips it (two deploys, a pass on
 * every route), flip the key to `Content-Security-Policy` to enforce.
 *
 * The rest of the headers are straight blocks, safe to enforce today:
 *   - HSTS: only meaningful on HTTPS (no-op on http://localhost).
 *   - X-Content-Type-Options / X-Frame-Options / Referrer-Policy:
 *     baseline OWASP hardening, no behavioural cost.
 *   - Permissions-Policy: we don't use camera / microphone / etc, so
 *     deny them. A supply-chain compromise or a forgotten plugin
 *     can't silently opt back in.
 */
const SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    // Microphone is allowed for same-origin (`self`) so the inbox
    // composer can record voice notes via MediaRecorder. Payment Request
    // is allowed only for same-origin and Razorpay Checkout iframes so
    // UPI/card checkout works cleanly; everything else stays denied.
    key: "Permissions-Policy",
    value:
      'camera=(), microphone=(self), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com"), usb=()',
  },
  {
    // Flip key from `Content-Security-Policy-Report-Only` to
    // `Content-Security-Policy` once staging checks verify zero console
    // violations across Meta Embedded Signup, Razorpay Checkout, Inbox
    // media previews, and Realtime websockets.
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      // Next.js needs 'unsafe-inline' for its inline hydration script
      // and 'unsafe-eval' in dev + some production optimisations.
      // Nonce-based CSP is a later project. Meta Embedded Signup uses
      // connect.facebook.net and Razorpay Checkout uses checkout.razorpay.com.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://connect.facebook.net https://checkout.razorpay.com",
      // Tailwind + inline style attributes on lots of components.
      "style-src 'self' 'unsafe-inline'",
      // Supabase public/proxy avatars, contact avatars, OG images, data URLs.
      "img-src 'self' data: blob: https:",
      // Outbound media previews (blob: from MediaRecorder + file picker)
      // and Supabase storage media the inbox renders.
      "media-src 'self' blob: https://*.supabase.co",
      "font-src 'self' data:",
      // Supabase REST + realtime (WSS), Meta Embedded Signup SDK, and
      // Razorpay Checkout API/telemetry.
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.facebook.com https://graph.facebook.com https://api.razorpay.com https://lumberjack.razorpay.com",
      // Meta Embedded Signup dialogs and Razorpay Checkout modal iframes.
      "frame-src 'self' https://*.facebook.com https://www.facebook.com https://api.razorpay.com https://checkout.razorpay.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
] as const;

const APP_LOCALE = ["en", "pt", "es", "ko"].includes(process.env.NEXT_PUBLIC_APP_LOCALE ?? "")
  ? (process.env.NEXT_PUBLIC_APP_LOCALE as string)
  : "en";

const PUBLIC_MARKETING_SOURCES = [
  "/",
  "/pricing",
  "/calculator",
  "/demo",
  "/solutions/:path*",
  "/help",
  "/compare",
  "/compare/:path*",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
] as const;

const PRIVATE_HTML_SOURCES = [
  "/login/:path*",
  "/signup/:path*",
  "/forgot-password/:path*",
  "/reset-password/:path*",
  "/join/:path*",
  "/dashboard/:path*",
  "/inbox/:path*",
  "/contacts/:path*",
  "/pipelines/:path*",
  "/broadcasts/:path*",
  "/automations/:path*",
  "/flows/:path*",
  "/agents/:path*",
  "/notifications/:path*",
  "/settings/:path*",
  "/onboarding/:path*",
  "/playbooks",
  "/playbooks/:path*",
  "/concepts",
] as const;

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: {
    resolveAlias: {
      "@app-messages": `./messages/${APP_LOCALE}.json`,
    },
  },
  // Emit a self-contained server bundle (.next/standalone) so the
  // Docker image can run without node_modules or the Next CLI.
  // Harmless outside Docker: `next start` keeps working as before.
  output: "standalone",
  experimental: {
    cpus: 4,
  },
  // Stop `next dev` from overwriting the repo's hand-written AGENTS.md.
  agentRules: false,

  /**
   * Cross-origin dev access (Next.js 16).
   *
   * Next 16 blocks requests to dev-only resources (`/_next/*` internals,
   * the HMR websocket, the dev overlay) unless the browser's Origin is
   * the host the dev server booted on — `localhost` by default. Tunnels
   * like ngrok serve the app from a public HTTPS host, so without
   * allow-listing that host those dev requests come back 403: HMR stops
   * working and the dev session degrades over the tunnel (issue #365).
   *
   * Wildcards match subdomains only (Next's CSRF matcher), so the
   * randomised tunnel subdomain is covered. Add any other host via
   * `ALLOWED_DEV_ORIGINS` (comma-separated). This key is dev-only and
   * has no effect on a production build.
   */
  allowedDevOrigins: [
    "*.ngrok-free.app",
    "*.ngrok.app",
    "*.ngrok.io",
    "*.trycloudflare.com",
    "*.loca.lt",
    ...(process.env.ALLOWED_DEV_ORIGINS
      ? process.env.ALLOWED_DEV_ORIGINS.split(",")
          .map((origin) => origin.trim())
          .filter(Boolean)
      : []),
  ],

  /**
   * Cache-Control policy.
   *
   * Why this exists:
   *   Some upstream CDNs apply `s-maxage=31536000` (1 year) to
   *   prerendered HTML pages by default. When a new deploy shipped
   *   fresh Turbopack chunk hashes, the edge kept serving year-old
   *   HTML referencing chunk filenames that no longer existed on
   *   disk — result: HTML 200, every /_next/static/*.js and .css
   *   came back 404, the page rendered unstyled. Private/incognito
   *   did nothing because the cache is server-side.
   *
   * Strategy:
   *   - /               — public landing page: allow indexing and BFcache,
   *     while forcing CDN revalidation (`max-age=0, must-revalidate`) so a
   *     deploy never serves year-old HTML referencing deleted JS/CSS chunks.
   *   - /_next/static/* — leave to Next. Turbopack dev chunks can go
   *     stale if we force immutable caching here; Next already emits
   *     the correct production headers for hashed assets.
   *   - /api/*, /auth/* — no-store. Responses and OAuth exchanges are
   *     per-user and must never be shared across requests at the edge.
   *   - (dashboard) / (auth) / join — private, no-store. Keeps signed-in
   *     screens and auth forms out of shared caches.
   *
   * Security headers are appended via a separate catch-all rule
   * below — Next.js merges headers from every matching rule, so
   * they apply to every response regardless of which cache rule
   * matched.
   */
  async headers() {
    return [
      ...PUBLIC_MARKETING_SOURCES.map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      })),
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/auth/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      ...PRIVATE_HTML_SOURCES.map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store",
          },
        ],
      })),
      {
        // Security headers on every response, including /_next/static
        // assets (nosniff matters there) and /api/* (HSTS + referrer-
        // policy don't hurt).
        source: "/:path*",
        headers: [...SECURITY_HEADERS],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
