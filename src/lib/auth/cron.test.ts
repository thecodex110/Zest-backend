import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { refuseUnlessCron } from './cron'

function status(headers: Record<string, string>) {
  return refuseUnlessCron(new Request('http://localhost/cron', { headers }))?.status ?? 'allowed'
}

describe('refuseUnlessCron', () => {
  beforeEach(() => {
    vi.stubEnv('AUTOMATION_CRON_SECRET', 'header-secret')
    vi.stubEnv('CRON_SECRET', 'bearer-secret')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('lets in Vercel Cron and an external scheduler', () => {
    expect(status({ authorization: 'Bearer bearer-secret' })).toBe('allowed')
    expect(status({ 'x-cron-secret': 'header-secret' })).toBe('allowed')
  })

  it('refuses a missing, wrong or swapped secret', () => {
    expect(status({})).toBe(401)
    expect(status({ 'x-cron-secret': 'wrong' })).toBe(401)
    expect(status({ 'x-cron-secret': 'bearer-secret' })).toBe(401)
    expect(status({ authorization: 'Bearer header-secret' })).toBe(401)
  })

  it('works with either secret alone and stays closed with none', () => {
    vi.stubEnv('AUTOMATION_CRON_SECRET', '')
    expect(status({ authorization: 'Bearer bearer-secret' })).toBe('allowed')
    expect(status({ 'x-cron-secret': '' })).toBe(401)
    vi.stubEnv('CRON_SECRET', '')
    expect(status({ authorization: 'Bearer ' })).toBe(503)
  })
})
