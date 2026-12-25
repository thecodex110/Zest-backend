import { describe, expect, it } from 'vitest'
import {
  BROADCAST_WIZARD_STEPS,
  computeSegmentedProgress,
  getBroadcastWizardStepMeta,
  parseTemplatePreviewSegments,
} from './wizard-helpers'

describe('getBroadcastWizardStepMeta', () => {
  it('computes indices, scaleX, and step statuses for all 4 wizard steps', () => {
    expect(BROADCAST_WIZARD_STEPS).toEqual([
      'template',
      'audience',
      'personalize',
      'send',
    ])

    const first = getBroadcastWizardStepMeta('template')
    expect(first.index).toBe(0)
    expect(first.progressScaleX).toBe(0)
    expect(first.statuses).toEqual(['current', 'upcoming', 'upcoming', 'upcoming'])

    const third = getBroadcastWizardStepMeta('personalize')
    expect(third.index).toBe(2)
    expect(third.progressScaleX).toBeCloseTo(2 / 3)
    expect(third.statuses).toEqual(['completed', 'completed', 'current', 'upcoming'])

    const last = getBroadcastWizardStepMeta('send')
    expect(last.index).toBe(3)
    expect(last.progressScaleX).toBe(1)
    expect(last.statuses).toEqual(['completed', 'completed', 'completed', 'current'])
  })
})

describe('computeSegmentedProgress', () => {
  it('handles zero total safely', () => {
    const res = computeSegmentedProgress({
      total: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
    })
    expect(res.total).toBe(0)
    expect(res.percentages).toEqual({
      read: 0,
      delivered: 0,
      sent: 0,
      failed: 0,
      pending: 0,
    })
  })

  it('splits cumulative funnel counts into mutually exclusive percentages within 100%', () => {
    const res = computeSegmentedProgress({
      total: 100,
      sent: 80,
      delivered: 60,
      read: 35,
      failed: 10,
    })

    expect(res.exclusive).toEqual({
      read: 35,
      delivered: 25,
      sent: 20,
      failed: 10,
      pending: 10,
    })
    expect(res.percentages).toEqual({
      read: 35,
      delivered: 25,
      sent: 20,
      failed: 10,
      pending: 10,
    })
    expect(res.ariaValueNow).toBe(90)
  })

  it('caps out-of-order cumulative numbers so total segments never exceed 100%', () => {
    const res = computeSegmentedProgress({
      total: 50,
      sent: 55,
      delivered: 40,
      read: 45,
      failed: 12,
    })
    const sumExclusive =
      res.exclusive.read +
      res.exclusive.delivered +
      res.exclusive.sent +
      res.exclusive.failed +
      res.exclusive.pending
    expect(sumExclusive).toBe(50)
  })
})

describe('parseTemplatePreviewSegments', () => {
  it('parses template variables and optional sample values', () => {
    const segments = parseTemplatePreviewSegments(
      'Hi {{1}}, your order {{order_id}} ships today!',
      { '1': 'Amina' },
    )
    expect(segments).toEqual([
      { text: 'Hi ', isVariable: false },
      { text: '{{1}}', isVariable: true, varName: '1', resolvedValue: 'Amina' },
      { text: ', your order ', isVariable: false },
      { text: '{{order_id}}', isVariable: true, varName: 'order_id', resolvedValue: undefined },
      { text: ' ships today!', isVariable: false },
    ])
  })
})
