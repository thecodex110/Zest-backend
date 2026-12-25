import { describe, expect, it } from 'vitest'
import { readSupabasePublicEnv } from './env'

describe('readSupabasePublicEnv', () => {
  it('accepts and trims valid HTTP/HTTPS Supabase URLs and keys', () => {
    const res = readSupabasePublicEnv(
      '  https://mqesptvpthqmhrrpnjfi.supabase.co\n',
      '  sb_publishable_example_key \r\n',
    )

    expect(res).toEqual({
      configured: true,
      url: 'https://mqesptvpthqmhrrpnjfi.supabase.co',
      anonKey: 'sb_publishable_example_key',
    })
  })

  it('rejects missing, blank, or invalid URLs without leaking values', () => {
    expect(readSupabasePublicEnv('', 'key')).toMatchObject({
      configured: false,
      reason: 'missing_url',
    })
    expect(readSupabasePublicEnv('   ', 'key')).toMatchObject({
      configured: false,
      reason: 'missing_url',
    })
    expect(readSupabasePublicEnv('mqesptvpthqmhrrpnjfi.supabase.co', 'key')).toMatchObject({
      configured: false,
      reason: 'invalid_url',
    })
    expect(readSupabasePublicEnv('ftp://mqesptvpthqmhrrpnjfi.supabase.co', 'key')).toMatchObject({
      configured: false,
      reason: 'invalid_url',
    })
  })

  it('rejects missing or whitespace-only API keys', () => {
    expect(readSupabasePublicEnv('https://example.supabase.co', '   ')).toMatchObject({
      configured: false,
      reason: 'missing_anon_key',
    })
  })
})
