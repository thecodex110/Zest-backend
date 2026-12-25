'use client'

import { useId } from 'react'
import { motion } from 'motion/react'
import { buildSparklinePath } from '@/lib/dashboard/kpi-helpers'
import { EASING, useReducedMotion } from '@/lib/motion'

const SPARKLINE_WIDTH = 160
const SPARKLINE_HEIGHT = 36

/**
 * Lightweight SVG sparkline with a single 600ms path draw-in on mount.
 * Respects prefers-reduced-motion and stays static after first draw-in.
 */
export function Sparkline({ values }: { values: (number | null)[] }) {
  const gradId = useId()
  const reducedMotion = useReducedMotion()
  const { linePath, areaPath, hasData } = buildSparklinePath(
    values,
    SPARKLINE_WIDTH,
    SPARKLINE_HEIGHT,
    3,
  )

  return (
    <div className="h-9 w-full" aria-hidden="true">
      {hasData ? (
        <svg
          viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <motion.path
            d={areaPath}
            fill={`url(#${gradId})`}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.45, delay: 0.15, ease: EASING.emphasizedOut }
            }
          />
          <motion.path
            d={linePath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            initial={reducedMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.6, ease: EASING.emphasizedOut }
            }
          />
        </svg>
      ) : (
        <div className="mt-6 h-px w-full bg-border" />
      )}
    </div>
  )
}
