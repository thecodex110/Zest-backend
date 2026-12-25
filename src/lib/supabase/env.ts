/**
 * Validated public Supabase configuration reader safe for Browser, Node.js,
 * and Vercel Edge Middleware.
 *
 * Uses explicit property lookups (`process.env.NEXT_PUBLIC_*`) so Next.js /
 * Turbopack inlines build-time values into client and Edge bundles. Never logs
 * or exposes raw URLs or keys in error messages.
 */
export type SupabasePublicEnvReason =
  | 'missing_url'
  | 'invalid_url'
  | 'missing_anon_key'

export type SupabasePublicEnvResult =
  | {
      configured: true
      url: string
      anonKey: string
    }
  | {
      configured: false
      reason: SupabasePublicEnvReason
      message: string
    }

export function readSupabasePublicEnv(
  rawUrl?: string,
  rawAnonKey?: string,
): SupabasePublicEnvResult {
  const url = (
    rawUrl !== undefined ? rawUrl : process.env.NEXT_PUBLIC_SUPABASE_URL
  )?.trim() ?? ''
  const anonKey = (
    rawAnonKey !== undefined
      ? rawAnonKey
      : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim() ?? ''

  if (!url) {
    return {
      configured: false,
      reason: 'missing_url',
      message:
        'NEXT_PUBLIC_SUPABASE_URL is missing. Configure it in your environment variables.',
    }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        configured: false,
        reason: 'invalid_url',
        message:
          'NEXT_PUBLIC_SUPABASE_URL must use an http:// or https:// origin.',
      }
    }
  } catch {
    return {
      configured: false,
      reason: 'invalid_url',
      message:
        'NEXT_PUBLIC_SUPABASE_URL is not a valid URL. Include https:// and remove extra characters.',
    }
  }

  if (!anonKey) {
    return {
      configured: false,
      reason: 'missing_anon_key',
      message:
        'NEXT_PUBLIC_SUPABASE_ANON_KEY is missing. Configure your Supabase publishable or anon key.',
    }
  }

  return {
    configured: true,
    url,
    anonKey,
  }
}

export function requireSupabasePublicEnv(): { url: string; anonKey: string } {
  const env = readSupabasePublicEnv()
  if (!env.configured) {
    throw new Error(`@supabase/ssr configuration error: ${env.message}`)
  }
  return { url: env.url, anonKey: env.anonKey }
}
