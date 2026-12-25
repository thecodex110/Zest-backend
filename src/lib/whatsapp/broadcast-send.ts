import type { SupabaseClient } from '@supabase/supabase-js';

import { sendTemplateMessage } from '@/lib/whatsapp/meta-api';
import {
  isRecipientNotAllowedError,
  phoneVariants,
} from '@/lib/whatsapp/phone-utils';

/** Sends of one broadcast running at a time. Meta allows 80 a second. */
export const PARALLEL_SENDS = 10;

const SAVE_ATTEMPTS = 3;
const SAVE_BACKOFF_MS = 250;

export type RecipientResult =
  | { status: 'sent'; messageId: string }
  | { status: 'failed'; error: string };

/**
 * Send a template to one number. Numbers that Meta only knows with (or
 * without) a trunk 0 are retried in the other spelling.
 */
export async function sendTemplateToPhone(
  phone: string,
  message: Omit<Parameters<typeof sendTemplateMessage>[0], 'to'>
): Promise<RecipientResult> {
  let error = 'Unknown error';
  for (const to of phoneVariants(phone)) {
    try {
      const { messageId } = await sendTemplateMessage({ ...message, to });
      return { status: 'sent', messageId };
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unknown error';
      if (!isRecipientNotAllowedError(error)) break;
    }
  }
  return { status: 'failed', error };
}

/**
 * Record what happened to one recipient. Throws when it cannot: a send
 * nobody recorded looks unsent, and a resume would message that person
 * again. Never moves a row back that a delivery receipt already advanced.
 */
export async function saveRecipientResult(
  db: SupabaseClient,
  recipientRowId: string,
  result: RecipientResult
): Promise<void> {
  const patch =
    result.status === 'sent'
      ? {
          status: 'sent',
          sent_at: new Date().toISOString(),
          whatsapp_message_id: result.messageId,
          error_message: null,
        }
      : { status: 'failed', error_message: result.error };

  let lastError = '';
  for (let attempt = 1; attempt <= SAVE_ATTEMPTS; attempt++) {
    const { error } = await db
      .from('broadcast_recipients')
      .update(patch)
      .eq('id', recipientRowId)
      .in('status', ['pending', 'failed']);
    if (!error) return;
    lastError = error.message;
    if (attempt < SAVE_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, SAVE_BACKOFF_MS * attempt));
    }
  }
  throw new Error(`saving a broadcast result failed: ${lastError}`);
}
