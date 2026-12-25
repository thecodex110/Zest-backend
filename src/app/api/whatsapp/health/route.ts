import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'
import { decrypt } from '@/lib/whatsapp/encryption'
import { getPhoneNumberHealth } from '@/lib/whatsapp/meta-api'
import {
  parseMessagingLimit,
  parseQualityRating,
  type PhoneHealth,
} from '@/lib/whatsapp/phone-health'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'
import { supabaseAdmin } from '@/lib/commercial/admin-client'
import { isQualityDegradedDrop } from '@/lib/commercial/roi-receipts'
import { queryAccountWhatsAppConfig } from '@/lib/whatsapp/config-selector'

const CACHE_HEADERS = { 'Cache-Control': 'private, max-age=300' }

function reply(body: PhoneHealth) {
  return NextResponse.json(body, { headers: CACHE_HEADERS })
}

const EMPTY: Omit<PhoneHealth, 'state'> = {
  displayPhoneNumber: null,
  quality: 'UNKNOWN',
  limit: null,
}

export async function GET() {
  try {
    const { supabase, accountId, userId } = await getCurrentAccount()

    const limit = checkRateLimit(`whatsapp-health:${userId}`, RATE_LIMITS.whatsappHealth)
    if (!limit.success) return rateLimitResponse(limit)

    const { data: config } = await queryAccountWhatsAppConfig<{
      phone_number_id: string
      access_token: string
      status: string
      quality_rating?: string | null
    }>(supabase, accountId, {
      columns: 'phone_number_id, access_token, status, quality_rating',
    })

    if (!config || config.status !== 'connected' || !config.phone_number_id) {
      return reply({ state: 'disconnected', ...EMPTY })
    }

    try {
      const info = await getPhoneNumberHealth({
        phoneNumberId: config.phone_number_id,
        accessToken: decrypt(config.access_token),
      })
      const quality = parseQualityRating(info.quality_rating)
      const limitInfo = parseMessagingLimit(info.whatsapp_business_manager_messaging_limit)

      // Persist quality rating + fire alert notification on GREEN -> YELLOW/RED drop (best-effort).
      try {
        const admin = supabaseAdmin()
        const limitLabel = limitInfo
          ? limitInfo.kind === 'unlimited'
            ? 'UNLIMITED'
            : `TIER_${limitInfo.perDay}`
          : null
        await admin
          .from('whatsapp_config')
          .update({
            quality_rating: quality,
            messaging_limit_tier: limitLabel,
            quality_checked_at: new Date().toISOString(),
          })
          .eq('account_id', accountId)
          .eq('phone_number_id', config.phone_number_id)

        if (isQualityDegradedDrop((config as { quality_rating?: string | null }).quality_rating, quality)) {
          await admin.from('notifications').insert({
            account_id: accountId,
            user_id: userId,
            type: 'conversation_assigned',
            title: `WhatsApp quality dropped to ${quality}`,
            body: 'Reduce cold marketing blasts immediately and honor STOP opt-outs to avoid number restriction.',
          })
        }
      } catch {
        // Non-blocking: health endpoint remains responsive even pre-migration.
      }

      return reply({
        state: 'connected',
        displayPhoneNumber: info.display_phone_number ?? null,
        quality,
        limit: limitInfo,
      })
    } catch (err) {
      console.error('[whatsapp/health] lookup failed:', err instanceof Error ? err.message : err)
      return reply({ state: 'unavailable', ...EMPTY })
    }
  } catch (err) {
    return toErrorResponse(err)
  }
}
