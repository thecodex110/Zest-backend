'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'

import { AlertTriangle, CheckCircle2, HelpCircle, Unplug } from 'lucide-react'
import type { PhoneHealth } from '@/lib/whatsapp/phone-health'
import { cn } from '@/lib/utils'

const DOT_CLASS = {
  GREEN: 'bg-status-good',
  YELLOW: 'bg-status-warning',
  RED: 'bg-status-critical',
  UNKNOWN: 'bg-muted-foreground/60',
} as const

export function WhatsAppHealthChip() {
  const t = useTranslations('Dashboard.overview.health')
  const format = useFormatter()
  const [health, setHealth] = useState<PhoneHealth | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/whatsapp/health')
      .then((res) => (res.ok ? (res.json() as Promise<PhoneHealth>) : null))
      .then((body) => {
        if (!cancelled && body) setHealth(body)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (!health) return null

  const limit =
    health.limit?.kind === 'unlimited'
      ? t('unlimited')
      : health.limit
        ? t('perDay', { count: format.number(health.limit.perDay, { notation: 'compact' }) })
        : null

  const label =
    health.state === 'disconnected'
      ? t('disconnected')
      : health.state === 'unavailable'
        ? t('unavailable')
        : [health.displayPhoneNumber, t(`quality.${health.quality}`), limit].filter(Boolean).join(' · ')

  const dot =
    health.state === 'connected' ? DOT_CLASS[health.quality] : health.state === 'disconnected' ? DOT_CLASS.RED : DOT_CLASS.UNKNOWN
  const StatusIcon =
    health.state === 'disconnected'
      ? Unplug
      : health.state === 'unavailable' || health.quality === 'RED' || health.quality === 'YELLOW'
        ? AlertTriangle
        : health.quality === 'GREEN'
          ? CheckCircle2
          : HelpCircle
  const iconTone =
    health.state === 'disconnected' || health.quality === 'RED'
      ? 'text-status-critical'
      : health.state === 'unavailable' || health.quality === 'YELLOW'
        ? 'text-status-warning'
        : health.quality === 'GREEN'
          ? 'text-status-good'
          : 'text-muted-foreground'

  return (
    <Link
      href="/settings?tab=whatsapp"
      title={t('title')}
      className="inline-flex min-h-11 sm:min-h-8 max-w-full items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <StatusIcon className={cn('size-3.5 shrink-0', iconTone)} aria-hidden="true" />
      <span className={cn('size-1.5 shrink-0 rounded-full', dot)} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Link>
  )
}
