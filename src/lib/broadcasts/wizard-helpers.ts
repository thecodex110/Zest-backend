export const BROADCAST_WIZARD_STEPS = [
  'template',
  'audience',
  'personalize',
  'send',
] as const

export type BroadcastWizardStep = (typeof BROADCAST_WIZARD_STEPS)[number]

export interface BroadcastWizardStepMeta {
  step: BroadcastWizardStep
  index: number
  totalSteps: 4
  progressScaleX: number
  statuses: readonly ('completed' | 'current' | 'upcoming')[]
}

/**
 * Computes normalized progress and per-step state for the 4-step broadcast wizard.
 */
export function getBroadcastWizardStepMeta(
  step: BroadcastWizardStep,
): BroadcastWizardStepMeta {
  const rawIdx = BROADCAST_WIZARD_STEPS.indexOf(step)
  const index = rawIdx >= 0 ? rawIdx : 0
  const maxIndex = BROADCAST_WIZARD_STEPS.length - 1

  const statuses = BROADCAST_WIZARD_STEPS.map((_, i) =>
    i < index ? 'completed' : i === index ? 'current' : 'upcoming',
  )

  return {
    step: BROADCAST_WIZARD_STEPS[index],
    index,
    totalSteps: 4,
    progressScaleX: maxIndex > 0 ? index / maxIndex : 0,
    statuses,
  }
}

export interface SegmentedProgressInput {
  total: number
  sent: number
  delivered: number
  read: number
  failed: number
}

export interface SegmentedProgressResult {
  total: number
  exclusive: {
    read: number
    delivered: number
    sent: number
    failed: number
    pending: number
  }
  percentages: {
    read: number
    delivered: number
    sent: number
    failed: number
    pending: number
  }
  ariaValueNow: number
}

/**
 * Splits cumulative WhatsApp broadcast funnel counts (`sent >= delivered >= read`)
 * plus `failed` into non-overlapping bar percentages summing to <= 100%.
 */
export function computeSegmentedProgress(
  input: SegmentedProgressInput,
): SegmentedProgressResult {
  const total = Math.max(0, Math.round(input.total || 0))
  if (total === 0) {
    return {
      total: 0,
      exclusive: { read: 0, delivered: 0, sent: 0, failed: 0, pending: 0 },
      percentages: { read: 0, delivered: 0, sent: 0, failed: 0, pending: 0 },
      ariaValueNow: 0,
    }
  }

  const rawRead = Math.max(0, Math.round(input.read || 0))
  const rawDelivered = Math.max(0, Math.round(input.delivered || 0))
  const rawSent = Math.max(0, Math.round(input.sent || 0))
  const rawFailed = Math.max(0, Math.round(input.failed || 0))

  const read = Math.min(total, rawRead)
  const deliveredFloor = Math.max(0, rawDelivered - read)
  const delivered = Math.min(total - read, deliveredFloor)
  const sentFloor = Math.max(0, rawSent - Math.max(rawDelivered, rawRead))
  const sent = Math.min(total - read - delivered, sentFloor)
  const failed = Math.min(total - read - delivered - sent, rawFailed)
  const pending = Math.max(0, total - read - delivered - sent - failed)

  const toPct = (n: number) => Math.round((n / total) * 1000) / 10

  return {
    total,
    exclusive: { read, delivered, sent, failed, pending },
    percentages: {
      read: toPct(read),
      delivered: toPct(delivered),
      sent: toPct(sent),
      failed: toPct(failed),
      pending: toPct(pending),
    },
    ariaValueNow: read + delivered + sent + failed,
  }
}

export interface TemplatePreviewSegment {
  text: string
  isVariable: boolean
  varName?: string
  resolvedValue?: string
}

/**
 * Splits WhatsApp template body text into literal spans and `{{variable}}` pill segments
 * for live preview highlighting.
 */
export function parseTemplatePreviewSegments(
  body: string,
  sampleValues?: Record<string, string>,
): TemplatePreviewSegment[] {
  if (!body) return []

  const regex = /(\{\{[^}]+\}\})/g
  const segments: TemplatePreviewSegment[] = []
  let lastIndex = 0

  for (const match of body.matchAll(regex)) {
    const idx = match.index ?? 0
    if (idx > lastIndex) {
      segments.push({ text: body.slice(lastIndex, idx), isVariable: false })
    }
    const token = match[0]
    const varName = token.slice(2, -2).trim()
    const resolved = sampleValues?.[varName] ?? sampleValues?.[token]
    segments.push({
      text: token,
      isVariable: true,
      varName,
      resolvedValue: resolved?.trim() || undefined,
    })
    lastIndex = idx + token.length
  }

  if (lastIndex < body.length) {
    segments.push({ text: body.slice(lastIndex), isVariable: false })
  }

  return segments
}
