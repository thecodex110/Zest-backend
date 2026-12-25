import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'

function sameSecret(supplied: string, expected: string): boolean {
  const a = Buffer.from(supplied)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Let only a scheduler in. Returns the response to send when the caller
 * is refused, or null when it may go on.
 *
 * Two schedulers are supported: Vercel Cron, which always sends
 * `Authorization: Bearer <CRON_SECRET>`, and any other one, which sends
 * `x-cron-secret: <AUTOMATION_CRON_SECRET>`.
 */
export function refuseUnlessCron(request: Request): NextResponse | null {
  const headerSecret = process.env.AUTOMATION_CRON_SECRET?.trim()
  const bearerSecret = process.env.CRON_SECRET?.trim()
  if (!headerSecret && !bearerSecret) {
    return NextResponse.json({ error: 'cron not configured' }, { status: 503 })
  }

  const header = request.headers.get('x-cron-secret')
  if (headerSecret && header && sameSecret(header, headerSecret)) return null

  const bearer = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (bearerSecret && bearer && sameSecret(bearer.trim(), bearerSecret)) return null

  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
