import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { decrypt } from '@/lib/whatsapp/encryption'
import type { SendTimeParams } from '@/lib/whatsapp/template-send-builder'
import { resolveTemplateRow } from '@/lib/whatsapp/template-body'
import { queryAccountWhatsAppConfig } from '@/lib/whatsapp/config-selector'
import { sanitizePhoneForMeta, isValidE164 } from '@/lib/whatsapp/phone-utils'
import {
  PARALLEL_SENDS,
  saveRecipientResult,
  sendTemplateToPhone,
  type RecipientResult,
} from '@/lib/whatsapp/broadcast-send'
import { runParallel } from '@/lib/parallel'
import { isUuid } from '@/lib/api/v1/pagination'
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from '@/lib/rate-limit'
import { supabaseAdmin } from '@/lib/commercial/admin-client'
import {
  EntitlementError,
  assertEntitlement,
  entitlementErrorResponse,
  isPlanEnforcementEnabled,
} from '@/lib/commercial/entitlements'
import { getT } from '@/lib/i18n/translate'

const t = getT('Api')

// Sends and records up to MAX_RECIPIENTS messages.
export const maxDuration = 60

/** The wizard sends 10 at a time. */
const MAX_RECIPIENTS = 100

interface BroadcastResult {
  phone: string
  recipient_id?: string
  status: 'sent' | 'failed'
  whatsapp_message_id?: string
  error?: string
  /** The result is already on the recipient's row; nothing left to write. */
  saved?: boolean
}

/**
 * Two input shapes are accepted:
 *
 *   NEW (preferred — supports per-recipient variable substitution):
 *     {
 *       recipients: Array<{ phone, params, recipient_id? }>,
 *       template_name, template_language
 *     }
 *
 *   With `recipient_id` (a `broadcast_recipients` row) the result is
 *   recorded here, right after each send. A browser that goes away
 *   mid-request then leaves no sent message behind that looks unsent,
 *   and a row that was already sent is not sent again.
 *
 *   LEGACY (all phones receive the same params — kept so existing
 *   callers don't break):
 *     {
 *       phone_numbers: string[],
 *       template_params: string[],
 *       template_name, template_language
 *     }
 *
 * Previous implementation only supported the legacy shape, and the
 * sending hook was forced to ship every batch with `templateParams[0]`
 * — meaning every recipient got contact-0's personalization. The new
 * shape is what actually fixes that.
 */
interface NewRecipient {
  phone: string
  recipient_id?: string
  /** Body variable values, one per {{N}}. Legacy field. */
  params?: string[]
  /**
   * Structured per-send values (header text variable, media URL
   * override, URL/COPY_CODE button values). When set, takes
   * precedence over `params` for the body too — see
   * sendTemplateMessage for the merge rules.
   */
  messageParams?: SendTimeParams
}

export async function POST(request: Request) {
  try {
    // Requires the 'agent' role — `canSendMessages` in lib/auth/roles is
    // explicit that running broadcasts is a write operation and that
    // viewers are read-only.
    //
    // Without recipient ids this endpoint writes NOTHING to the database:
    // it reads the config and template, then calls Meta directly. So unlike
    // the rest of the app there was no RLS policy backstopping a missing
    // role check —
    // resolving `account_id` straight off the profile (which only needs
    // 'viewer') was the ONLY gate, and it let a viewer blast a template
    // to arbitrary phone numbers from the account's WhatsApp number.
    // Nothing about that is recoverable after the fact, so the check has
    // to happen here.
    const { supabase, accountId, userId } = await requireRole('agent')

    // Per-user broadcast budget. Note: this limits how often a user
    // can *start* a campaign, not how many messages go out inside
    // one — the fan-out loop below runs without additional gating.
    const limit = checkRateLimit(`broadcast:${userId}`, RATE_LIMITS.broadcast)
    if (!limit.success) {
      return rateLimitResponse(limit)
    }

    if (isPlanEnforcementEnabled()) {
      try {
        await assertEntitlement(supabaseAdmin(), accountId, 'broadcasts', 1)
      } catch (err) {
        if (err instanceof EntitlementError) return entitlementErrorResponse(err)
        throw err
      }
    }

    const body = await request.json()
    const {
      recipients: newRecipients,
      phone_numbers,
      template_name,
      template_language,
      template_params,
      phone_number_id: requestedPhoneNumberId,
    } = body

    // Normalize to a list of {phone, params} regardless of shape.
    let recipients: NewRecipient[]
    if (Array.isArray(newRecipients) && newRecipients.length > 0) {
      recipients = newRecipients
    } else if (Array.isArray(phone_numbers) && phone_numbers.length > 0) {
      const shared: string[] = Array.isArray(template_params)
        ? template_params
        : []
      recipients = phone_numbers.map((phone: string) => ({
        phone,
        params: shared,
      }))
    } else {
      return NextResponse.json(
        {
          error:
            t('broadcast.recipientsRequired'),
        },
        { status: 400 }
      )
    }

    // Checked before the first send: a bad entry found halfway would throw
    // away the results of everybody already messaged.
    if (recipients.length > MAX_RECIPIENTS) {
      return NextResponse.json(
        { error: t('broadcast.tooManyRecipients', { max: MAX_RECIPIENTS }) },
        { status: 400 }
      )
    }
    const recipientIds = recipients
      .map((r) => r?.recipient_id)
      .filter((id) => id !== undefined)
    if (
      recipients.some((r) => typeof r?.phone !== 'string') ||
      recipientIds.some((id) => typeof id !== 'string' || !isUuid(id))
    ) {
      return NextResponse.json(
        { error: t('broadcast.invalidRecipients') },
        { status: 400 }
      )
    }

    if (!template_name) {
      return NextResponse.json(
        { error: t('broadcast.templateNameRequired') },
        { status: 400 }
      )
    }

    const explicitPhoneNumberId =
      typeof requestedPhoneNumberId === 'string' ? requestedPhoneNumberId.trim() : null
    const { data: config, error: configError } = await queryAccountWhatsAppConfig<{
      phone_number_id: string
      access_token: string
    }>(supabase, accountId, {
      columns: '*',
      phoneNumberId: explicitPhoneNumberId,
    })

    if (configError || !config) {
      if (explicitPhoneNumberId) {
        return NextResponse.json(
          { error: `WhatsApp phone_number_id "${explicitPhoneNumberId}" not found in this account` },
          { status: 404 }
        )
      }
      return NextResponse.json(
        {
          error:
            t('common.whatsappNotConfiguredSetup'),
        },
        { status: 400 }
      )
    }

    const accessToken = decrypt(config.access_token)

    // Load the template row once so sendTemplateMessage can build
    // header + button components on each iteration. Loading inside
    // the loop would N+1 against Supabase for every recipient.
    // Guard against a malformed local row crashing every send in
    // the loop with the same opaque TypeError — fail loudly once.
    const resolvedTemplate = await resolveTemplateRow(
      supabase,
      accountId,
      template_name,
      template_language,
    )
    if (resolvedTemplate.malformed) {
      return NextResponse.json(
        {
          error:
            t('broadcast.templateMalformed'),
        },
        { status: 500 },
      )
    }
    const templateRow = resolvedTemplate.row

    const rows = new Map<string, { status: string; whatsapp_message_id: string | null }>()
    if (recipientIds.length > 0) {
      const { data, error } = await supabase
        .from('broadcast_recipients')
        .select('id, status, whatsapp_message_id, broadcasts!inner(account_id)')
        .in('id', recipientIds)
        .eq('broadcasts.account_id', accountId)
      if (error) throw new Error(`recipient lookup failed: ${error.message}`)
      for (const row of data ?? []) rows.set(row.id, row)
      if (recipientIds.some((id) => !rows.has(id as string))) {
        return NextResponse.json(
          { error: t('broadcast.invalidRecipients') },
          { status: 400 }
        )
      }
    }

    const deliver = async (recipient: NewRecipient): Promise<BroadcastResult> => {
      const base = { phone: recipient.phone, recipient_id: recipient.recipient_id }
      const row = recipient.recipient_id ? rows.get(recipient.recipient_id) : undefined
      if (row && row.status !== 'pending' && row.status !== 'failed') {
        return {
          ...base,
          status: 'sent',
          whatsapp_message_id: row.whatsapp_message_id ?? undefined,
          saved: true,
        }
      }

      const phone = sanitizePhoneForMeta(recipient.phone)
      const result: RecipientResult = isValidE164(phone)
        ? await sendTemplateToPhone(phone, {
            phoneNumberId: config.phone_number_id,
            accessToken,
            accountId,
            templateName: template_name,
            language: resolvedTemplate.language,
            template: templateRow ?? undefined,
            messageParams: recipient.messageParams,
            params: recipient.params ?? [],
          })
        : { status: 'failed', error: t('broadcast.invalidPhoneFormat') }
      if (result.status === 'failed') {
        console.error(`Failed to send broadcast to ${recipient.phone}:`, result.error)
      }

      let saved = false
      if (recipient.recipient_id) {
        try {
          await saveRecipientResult(supabase, recipient.recipient_id, result)
          saved = true
        } catch (err) {
          // The browser gets the result and tries to write it itself.
          console.error('[broadcast]', err instanceof Error ? err.message : err)
        }
      }
      return result.status === 'sent'
        ? { ...base, status: 'sent', whatsapp_message_id: result.messageId, saved }
        : { ...base, status: 'failed', error: result.error, saved }
    }

    const results = new Array<BroadcastResult>(recipients.length)
    await runParallel(recipients, PARALLEL_SENDS, async (recipient, index) => {
      results[index] = await deliver(recipient)
    })
    const sentCount = results.filter((r) => r.status === 'sent').length
    const failedCount = results.length - sentCount

    return NextResponse.json({
      success: true,
      total: recipients.length,
      sent: sentCount,
      failed: failedCount,
      results,
    })
  } catch (error) {
    // requireRole throws Unauthorized/Forbidden; toErrorResponse maps
    // those to 401/403 and collapses anything else to a generic 500.
    console.error('Error in WhatsApp broadcast POST:', error)
    return toErrorResponse(error)
  }
}
