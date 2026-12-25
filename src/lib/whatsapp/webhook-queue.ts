import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const BACKOFF_SECONDS = [30, 120, 600, 3600] as const;
export const MAX_WEBHOOK_ATTEMPTS = 5;

export function isAsyncWebhookQueueEnabled(): boolean {
  return process.env.ASYNC_WEBHOOK_QUEUE === "true";
}

export function computeWebhookDedupeKey(parts: {
  phoneNumberId?: string | null;
  wamid?: string | null;
  eventType: string;
  rawFallback?: string;
}): string {
  const base = parts.wamid
    ? `${parts.phoneNumberId ?? "none"}|${parts.wamid}|${parts.eventType}`
    : `${parts.phoneNumberId ?? "none"}|${parts.eventType}|${parts.rawFallback ?? ""}`;
  return crypto.createHash("sha256").update(base).digest("hex");
}

export function computeRetryTransition(
  attempts: number,
  errorMessage: string,
  nowMs: number = Date.now(),
): {
  status: "pending" | "dead_letter";
  nextRetryAt: string;
  lastError: string;
} {
  const truncated = errorMessage.slice(0, 1000);
  if (attempts >= MAX_WEBHOOK_ATTEMPTS) {
    return {
      status: "dead_letter",
      nextRetryAt: new Date(nowMs).toISOString(),
      lastError: truncated,
    };
  }
  const idx = Math.min(Math.max(0, attempts - 1), BACKOFF_SECONDS.length - 1);
  const delayMs = BACKOFF_SECONDS[idx] * 1000;
  return {
    status: "pending",
    nextRetryAt: new Date(nowMs + delayMs).toISOString(),
    lastError: truncated,
  };
}

export interface QueuedWebhookEventInput {
  dedupeKey: string;
  accountId?: string | null;
  phoneNumberId?: string | null;
  eventType: string;
  payload: Record<string, unknown>;
}

/**
 * Idempotent enqueue into `public.webhook_events`.
 * Duplicates are silently ignored (23505) so Meta bursts ACK 200 in <300ms.
 */
export async function enqueueWebhookEvents(
  db: SupabaseClient,
  events: QueuedWebhookEventInput[],
): Promise<{ inserted: number; duplicates: number }> {
  let inserted = 0;
  let duplicates = 0;

  for (const evt of events) {
    const { error } = await db.from("webhook_events").insert({
      dedupe_key: evt.dedupeKey,
      account_id: evt.accountId ?? null,
      phone_number_id: evt.phoneNumberId ?? null,
      event_type: evt.eventType,
      payload: evt.payload,
      status: "pending",
      attempts: 0,
      next_retry_at: new Date().toISOString(),
    });
    if (error) {
      if ((error as { code?: string }).code === "23505") {
        duplicates++;
      } else {
        throw error;
      }
    } else {
      inserted++;
    }
  }
  return { inserted, duplicates };
}

interface RawMetaWebhookEntry {
  id: string;
  changes?: Array<{
    field?: string;
    value?: {
      metadata?: { phone_number_id?: string };
      messages?: Array<{ id?: string; type?: string }>;
      statuses?: Array<{ id?: string; status?: string }>;
    };
  }>;
}

/**
 * Split a verified Meta webhook payload into deterministic per-event queue rows
 * so retries and dead-letter inspections isolate individual messages/statuses.
 */
export function extractQueuedEventsFromWebhookBody(
  body: { entry?: RawMetaWebhookEntry[] },
  rawBody: string,
): QueuedWebhookEventInput[] {
  const entries = body.entry ?? [];
  const out: QueuedWebhookEventInput[] = [];

  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const phoneNumberId = change.value?.metadata?.phone_number_id ?? null;
      const field = change.field ?? "messages";

      if (field !== "messages") {
        out.push({
          dedupeKey: computeWebhookDedupeKey({
            phoneNumberId: entry.id,
            eventType: `template:${field}`,
            rawFallback: JSON.stringify(change),
          }),
          phoneNumberId,
          eventType: field,
          payload: { entry: [{ id: entry.id, changes: [change] }] },
        });
        continue;
      }

      const messages = change.value?.messages ?? [];
      const statuses = change.value?.statuses ?? [];

      for (const msg of messages) {
        out.push({
          dedupeKey: computeWebhookDedupeKey({
            phoneNumberId,
            wamid: msg.id ?? null,
            eventType: `message:${msg.type ?? "unknown"}`,
            rawFallback: JSON.stringify(msg),
          }),
          phoneNumberId,
          eventType: `message:${msg.type ?? "unknown"}`,
          payload: {
            entry: [
              {
                id: entry.id,
                changes: [
                  {
                    ...change,
                    value: { ...change.value, messages: [msg], statuses: undefined },
                  },
                ],
              },
            ],
          },
        });
      }

      for (const st of statuses) {
        out.push({
          dedupeKey: computeWebhookDedupeKey({
            phoneNumberId,
            wamid: st.id ?? null,
            eventType: `status:${st.status ?? "unknown"}`,
            rawFallback: JSON.stringify(st),
          }),
          phoneNumberId,
          eventType: `status:${st.status ?? "unknown"}`,
          payload: {
            entry: [
              {
                id: entry.id,
                changes: [
                  {
                    ...change,
                    value: { ...change.value, messages: undefined, statuses: [st] },
                  },
                ],
              },
            ],
          },
        });
      }

      if (messages.length === 0 && statuses.length === 0) {
        out.push({
          dedupeKey: computeWebhookDedupeKey({
            phoneNumberId,
            eventType: field,
            rawFallback: rawBody,
          }),
          phoneNumberId,
          eventType: field,
          payload: { entry: [{ id: entry.id, changes: [change] }] },
        });
      }
    }
  }

  if (out.length === 0) {
    out.push({
      dedupeKey: computeWebhookDedupeKey({
        eventType: "empty",
        rawFallback: rawBody,
      }),
      eventType: "empty",
      payload: body as Record<string, unknown>,
    });
  }

  return out;
}
