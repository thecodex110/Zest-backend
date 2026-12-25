import { describe, expect, it } from 'vitest'
import { buildSparklinePath, formatKpiDelta } from './kpi-helpers'

describe('buildSparklinePath', () => {
  it('returns empty paths when all values are null, zero, or empty', () => {
    expect(buildSparklinePath([]).hasData).toBe(false)
    expect(buildSparklinePath([null, null]).hasData).toBe(false)
    expect(buildSparklinePath([0, 0, 0]).hasData).toBe(false)
  })

  it('draws a level horizontal line across bounds for flat non-zero values without NaN', () => {
    const res = buildSparklinePath([5, 5, 5], 100, 36, 4)
    expect(res.hasData).toBe(true)
    expect(res.linePath).toContain('M ')
    expect(res.linePath).not.toContain('NaN')
    expect(res.points.every((p) => p.y === 18)).toBe(true)
  })

  it('spans a single valid data point smoothly across width', () => {
    const res = buildSparklinePath([null, 12, null], 100, 36, 4)
    expect(res.hasData).toBe(true)
    expect(res.pointCount).toBe(1)
    expect(res.linePath).toBe('M 4 18 L 96 18')
    expect(res.areaPath).toBe('M 4 18 L 96 18 L 96 36 L 4 36 Z')
  })

  it('normalizes multi-point ascending series from bottom padding to top padding', () => {
    const res = buildSparklinePath([10, 20, 30], 100, 40, 4)
    expect(res.hasData).toBe(true)
    expect(res.points).toEqual([
      { x: 4, y: 36 },
      { x: 50, y: 20 },
      { x: 96, y: 4 },
    ])
    expect(res.areaPath.endsWith('L 96 40 L 4 40 Z')).toBe(true)
  })
})

describe('formatKpiDelta', () => {
  const labels = { noComparison: 'No baseline', newLabel: 'New' }

  it('includes explicit sign for positive and negative percentage changes', () => {
    expect(formatKpiDelta({ percent: 24, trend: 'up', tone: 'good' }, labels)).toEqual({
      sign: '+',
      text: '+24%',
      trend: 'up',
      tone: 'good',
    })
    expect(formatKpiDelta({ percent: -15, trend: 'down', tone: 'good' }, labels)).toEqual({
      sign: '-',
      text: '-15%',
      trend: 'down',
      tone: 'good',
    })
  })

  it('formats zero percentage and missing comparison labels cleanly', () => {
    expect(formatKpiDelta({ percent: 0, trend: 'flat', tone: 'neutral' }, labels)).toEqual({
      sign: '',
      text: '0%',
      trend: 'flat',
      tone: 'neutral',
    })
    expect(formatKpiDelta({ percent: null, trend: 'flat', tone: 'neutral' }, labels)).toEqual({
      sign: '',
      text: 'No baseline',
      trend: 'flat',
      tone: 'neutral',
    })
    expect(formatKpiDelta({ percent: null, trend: 'up', tone: 'good' }, labels)).toEqual({
      sign: '+',
      text: 'New',
      trend: 'up',
      tone: 'good',
    })
  })
})
