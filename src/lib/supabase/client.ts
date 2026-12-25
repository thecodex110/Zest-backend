import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireSupabasePublicEnv } from '@/lib/supabase/env'

// Singleton instance — one client shared across the whole browser session.
// Creating multiple clients causes auth-lock contention ("Lock was released
// because another request stole it") and intermittent fetch failures.
let browserClient: SupabaseClient | undefined

export function createClient() {
  if (browserClient) return browserClient

  const { url, anonKey } = requireSupabasePublicEnv()
  browserClient = createBrowserClient(url, anonKey)

  return browserClient
}
