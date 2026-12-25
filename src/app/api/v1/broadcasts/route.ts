// ============================================================
// POST /api/v1/broadcasts — launch a template broadcast
// (scope: broadcasts:send).
//
// Body:
//   {
//     "name": "July promo",                 // optional label
//     "template_name": "promo_july",        // required, approved template
//     "template_language": "en_US",         // optional (default en_US)
//     "recipients": [                        // required, 1..1000
//       { "to": "+14155550123", "params": ["Jane"] },
//       { "to": "+14155550124" }
//     ]
//   }
//
// The broadcast + its recipient rows are persisted synchronously, then
// the Meta fan-out runs in `after()` so the request returns fast. Poll
// `GET /api/v1/broadcasts/{id}` for progress.
//
// Response (202):
//   { "data": { "broadcast_id", "status": "sending",
//               "total_recipients", "accepted", "rejected" } }
// ============================================================

import { after } from 'next/server';

import { requireApiKey } from '@/lib/auth/api-context';
import { ok, fail, toApiErrorResponse } from '@/lib/api/v1/respond';
import { resolveAuditUserId, ContactError } from '@/lib/api/v1/contacts';
import {
  createBroadcast,
  BroadcastError,
} from '@/lib/whatsapp/broadcast-core';
import { runLockedDelivery } from '@/lib/whatsapp/broadcast-resume';
import {
  EntitlementError,
  assertEntitlement,
  entitlementErrorResponse,
} from '@/lib/commercial/entitlements';
import { resolveAccountWhatsAppConfig } from '@/lib/whatsapp/config-selector';

// The `after()` fan-out runs within this. Whoever is not reached in time
// stays 'pending', and Resume in the dashboard sends to them.
export const maxDuration = 300;

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const ctx = await requireApiKey(request, 'broadcasts:send');

    try {
      await assertEntitlement(ctx.supabase, ctx.accountId, 'broadcasts', 1);
    } catch (err) {
      if (err instanceof EntitlementError) return entitlementErrorResponse(err);
      throw err;
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== 'object') {
      return fail('bad_request', 'Request body must be a JSON object', 400);
    }

    const requestedPhoneNumberId =
      typeof body.phone_number_id === 'string' ? body.phone_number_id.trim() : null;
    if (requestedPhoneNumberId) {
      const selected = await resolveAccountWhatsAppConfig(
        ctx.supabase,
        ctx.accountId,
        requestedPhoneNumberId,
      );
      if (!selected) {
        return fail(
          'not_found',
          `WhatsApp phone_number_id "${requestedPhoneNumberId}" not found in this account`,
          404,
        );
      }
    }

    const templateName =
      typeof body.template_name === 'string' ? body.template_name : '';
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];

    const auditUserId = await resolveAuditUserId(ctx.supabase, ctx.accountId);

    const plan = await createBroadcast(ctx.supabase, ctx.accountId, auditUserId, {
      name: typeof body.name === 'string' ? body.name : null,
      templateName,
      templateLanguage:
        typeof body.template_language === 'string'
          ? body.template_language
          : null,
      recipients: recipients.map((r) => ({
        to: typeof r?.to === 'string' ? r.to : '',
        params: Array.isArray(r?.params) ? r.params : undefined,
      })),
      phoneNumberId: requestedPhoneNumberId,
    });

    // Fan out after the response is sent. Uses the same service-role
    // client — no request-scoped auth needed for the Meta calls or
    // the account-scoped row updates.
    after(() => runLockedDelivery(ctx.supabase, plan, startedAt));

    return ok(
      {
        broadcast_id: plan.broadcastId,
        status: 'sending',
        total_recipients: plan.planned.length,
        accepted: plan.planned.length,
        rejected: plan.rejected,
        duplicates: plan.duplicates,
      },
      202
    );
  } catch (err) {
    if (err instanceof BroadcastError) {
      return fail(err.code, err.message, err.status);
    }
    if (err instanceof ContactError) {
      return fail(
        err.status === 400 ? 'bad_request' : 'internal',
        err.message,
        err.status
      );
    }
    return toApiErrorResponse(err);
  }
}
