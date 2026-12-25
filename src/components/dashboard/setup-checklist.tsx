'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { setupSteps, type OverviewSetup } from '@/lib/dashboard/overview'
import { EASING, TRANSITION, useReducedMotion } from '@/lib/motion'
import { readWithLegacyMigration } from '@/lib/storage/legacy-key'
import { cn } from '@/lib/utils'

const DISMISS_STORAGE_KEY = 'zest_dashboard_setup_dismissed'
const LEGACY_DISMISS_STORAGE_KEY = 'wacrm_dashboard_setup_dismissed'

function AnimatedStepCheck({ done, reducedMotion }: { done: boolean; reducedMotion: boolean }) {
  if (!done) return null
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
      <motion.path
        d="M3.5 8.5 6.5 11.5 12.5 5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.25, ease: EASING.emphasizedOut }}
      />
    </svg>
  )
}

export function SetupChecklist({ setup }: { setup: OverviewSetup }) {
  const t = useTranslations('Dashboard.overview.setup')
  const reducedMotion = useReducedMotion()
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false
    return (
      readWithLegacyMigration(
        window.localStorage,
        DISMISS_STORAGE_KEY,
        LEGACY_DISMISS_STORAGE_KEY,
      ) === '1'
    )
  })
  const steps = setupSteps(setup)
  const done = steps.filter((s) => s.done).length
  const nextId = steps.find((s) => !s.done)?.id
  const ratio = steps.length > 0 ? done / steps.length : 0

  function handleDismiss() {
    setDismissed(true)
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1')
    } catch {}
  }

  return (
    <AnimatePresence initial={false}>
      {!dismissed ? (
        <motion.div
          key="setup-checklist"
          initial={{ opacity: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0, transition: TRANSITION.fast }
              : { opacity: 0, height: 0, overflow: 'hidden', transition: TRANSITION.base }
          }
          className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
        >
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle>{t('title')}</CardTitle>
                <CardDescription>{t('progress', { done, total: steps.length })}</CardDescription>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={t('dismiss')}
                title={t('dismiss')}
                className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </CardHeader>
            <CardContent className="space-y-1">
              <div
                className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={steps.length}
                aria-valuenow={done}
                aria-label={t('progress', { done, total: steps.length })}
              >
                <motion.div
                  className="h-full w-full origin-left rounded-full bg-status-good"
                  initial={reducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: ratio }}
                  transition={reducedMotion ? { duration: 0 } : TRANSITION.base}
                />
              </div>
              <ol className="divide-y divide-border">
                {steps.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-3">
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                        s.done ? 'border-status-good bg-status-good text-white' : 'border-border',
                      )}
                    >
                      <AnimatedStepCheck done={s.done} reducedMotion={reducedMotion} />
                    </span>
                    <div className="min-w-0 flex-1">
                  <p className={cn('text-sm font-medium', s.done ? 'text-muted-foreground line-through' : 'text-foreground')}>
                    {t(`steps.${s.id}.title`)}
                    <span className="sr-only"> {s.done ? t('doneLabel') : t('todoLabel')}</span>
                  </p>
                  {!s.done ? <p className="text-xs text-muted-foreground">{t(`steps.${s.id}.description`)}</p> : null}
                </div>
                {!s.done ? (
                  <Link
                    href={s.href}
                    className={buttonVariants({ variant: s.id === nextId ? 'default' : 'outline', size: 'sm' })}
                  >
                    {t(`steps.${s.id}.action`)}
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card className="justify-center">
        <CardContent className="py-8 text-center">
          <p className="text-sm font-semibold text-foreground">{t('previewTitle')}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{t('previewHint')}</p>
          <Link href="/inbox" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4')}>
            {t('previewAction')}
          </Link>
        </CardContent>
      </Card>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
