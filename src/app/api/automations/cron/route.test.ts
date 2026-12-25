import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  pending: [] as { id: string; status: string }[],
  resume: vi.fn(),
}))

vi.mock('@/lib/automations/admin-client', () => ({
  supabaseAdmin: () => ({
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        lte: () => chain,
        order: () => chain,
        limit: async (n: number) => ({
          data: h.pending.filter((row) => row.status === 'pending').slice(0, n),
          error: null,
        }),
      }
      return chain
    },
  }),
}))
vi.mock('@/lib/automations/engine', () => ({
  expireAwaitingReplies: async () => 0,
  requeueStalledExecutions: async () => 0,
  claimPendingExecution: async (id: string) => {
    const row = h.pending.find((r) => r.id === id)!
    row.status = 'running'
    return true
  },
  resumePendingExecution: h.resume,
}))

import { GET } from './route'

function call() {
  return GET(
    new Request('http://localhost/api/automations/cron', {
      headers: { authorization: 'Bearer cron-secret' },
    }),
  )
}

describe('GET /api/automations/cron', () => {
  beforeEach(() => {
    vi.stubEnv('CRON_SECRET', 'cron-secret')
    h.resume.mockReset()
    h.pending = Array.from({ length: 120 }, (_, i) => ({ id: `p${i}`, status: 'pending' }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('works through everything that is due, not only the first page', async () => {
    expect(await (await call()).json()).toMatchObject({ processed: 120 })
  })

  it('stops in time and leaves the rest unclaimed for the next call', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    h.resume.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 15_000)
    })
    expect(await (await call()).json()).toMatchObject({ processed: 3 })
    expect(h.pending.filter((row) => row.status === 'pending')).toHaveLength(117)
  })
})
