'use client'

import { BarChart3 } from 'lucide-react'
import type { ComponentType } from 'react'
import { useTranslations } from 'next-intl'

import { EmptyState as SharedEmptyState } from '@/components/ui/empty-state'
import { cn } from '@/lib/utils'

/**
 * Shared empty-state panel for dashboard cards that can't render meaningfully
 * without a minimum amount of data. Wraps the shared EmptyState primitive so
 * every dashboard panel gets calm, consistent entrance motion and typography.
 */
export function EmptyState({
  title,
  hint,
  icon: Icon = BarChart3,
  className,
}: {
  title?: string
  hint?: string
  icon?: ComponentType<{ className?: string }>
  className?: string
}) {
  const t = useTranslations('Dashboard.emptyState')
  const defaultTitle = t('title')

  return (
    <SharedEmptyState
      illustration={
        <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      }
      title={title || defaultTitle}
      description={hint}
      className={cn(
        'min-h-40 border-dashed bg-surface-muted/40 px-4 py-6 shadow-none',
        className,
      )}
    />
  )
}
