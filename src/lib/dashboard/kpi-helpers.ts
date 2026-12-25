import type { Change, Trend, TrendTone } from '@/lib/dashboard/overview'

export interface SparklineGeometry {
  linePath: string
  areaPath: string
  hasData: boolean
  pointCount: number
  points: readonly { x: number; y: number }[]
}

/**
 * Pure SVG path builder for dashboard KPI sparklines.
 * Filters null slots while preserving horizontal index spacing across buckets,
 * clamps flat series safely without dividing by zero, and closes the area path
 * to the bottom baseline.
 */
export function buildSparklinePath(
  values: readonly (number | null)[],
  width = 160,
  height = 36,
  padding = 3,
): SparklineGeometry {
  if (width <= 0 || height <= 0 || values.length === 0) {
    return { linePath: '', areaPath: '', hasData: false, pointCount: 0, points: [] }
  }

  const valid: { idx: number; val: number }[] = []
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (v != null && Number.isFinite(v)) {
      valid.push({ idx: i, val: v })
    }
  }

  const hasNonZero = valid.some((p) => p.val > 0)
  if (!hasNonZero || valid.length === 0) {
    return { linePath: '', areaPath: '', hasData: false, pointCount: 0, points: [] }
  }

  const innerW = Math.max(1, width - padding * 2)
  const innerH = Math.max(1, height - padding * 2)
  const denomIndex = Math.max(1, values.length - 1)

  let min = Infinity
  let max = -Infinity
  for (const p of valid) {
    if (p.val < min) min = p.val
    if (p.val > max) max = p.val
  }
  const span = max - min

  const points = valid.map((p) => {
    const x =
      values.length === 1
        ? padding + innerW / 2
        : padding + (p.idx / denomIndex) * innerW
    const ratioY = span === 0 ? 0.5 : (p.val - min) / span
    const y = padding + innerH * (1 - ratioY)
    return {
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
    }
  })

  if (points.length === 1) {
    const only = points[0]
    const x0 = Math.round(padding * 100) / 100
    const x1 = Math.round((padding + innerW) * 100) / 100
    const linePath = `M ${x0} ${only.y} L ${x1} ${only.y}`
    const areaPath = `${linePath} L ${x1} ${height} L ${x0} ${height} Z`
    return { linePath, areaPath, hasData: true, pointCount: 1, points }
  }

  const lineParts = points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
  const linePath = lineParts.join(' ')
  const first = points[0]
  const last = points[points.length - 1]
  const areaPath = `${linePath} L ${last.x} ${height} L ${first.x} ${height} Z`

  return { linePath, areaPath, hasData: true, pointCount: points.length, points }
}

export interface FormattedKpiDelta {
  sign: '+' | '-' | ''
  text: string
  trend: Trend
  tone: TrendTone
}

/**
 * Formats a KPI comparison delta with explicit sign and text alongside
 * semantic trend/tone for DeltaBadge icons.
 */
export function formatKpiDelta(
  change: Change,
  labels: { noComparison: string; newLabel: string },
): FormattedKpiDelta {
  if (change.percent == null) {
    if (change.trend === 'flat') {
      return {
        sign: '',
        text: labels.noComparison,
        trend: change.trend,
        tone: change.tone,
      }
    }
    const sign: '+' | '-' = change.trend === 'up' ? '+' : '-'
    return {
      sign,
      text: labels.newLabel,
      trend: change.trend,
      tone: change.tone,
    }
  }

  if (change.percent === 0) {
    return {
      sign: '',
      text: '0%',
      trend: change.trend,
      tone: change.tone,
    }
  }

  const sign: '+' | '-' = change.percent > 0 ? '+' : '-'
  return {
    sign,
    text: `${sign}${Math.abs(change.percent)}%`,
    trend: change.trend,
    tone: change.tone,
  }
}
