import { cn } from '@/lib/utils'

/**
 * Shared skeleton primitive — subtle 1.4s shimmer block sized to its container.
 * Shimmer automatically disables under `prefers-reduced-motion: reduce`.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton-shimmer rounded-sm bg-surface-muted', className)} />
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-5 shadow-soft-1',
        className,
      )}
    >
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-4 h-8 w-20" />
      <Skeleton className="mt-2 h-3 w-16" />
    </div>
  )
}
