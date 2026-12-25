import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { contactPayloadForMessage, type WaContactPayload } from "./wa-identity";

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
  wabaId?: string | null;
  eventType: string;
  payload: Record<string, unknown>;
}

/**
 * Idempotent enqueue into `public.webhook_events`, in one statement so a
 * burst is either stored whole or not at all. Events already queued are
 * skipped.
 */
export async function enqueueWebhookEvents(
  db: SupabaseClient,
  events: QueuedWebhookEventInput[],
  signerFingerprint: string | null = null,
): Promise<{ inserted: number; duplicates: number }> {
  if (events.length === 0) return { inserted: 0, duplicates: 0 };

  const accountOf = await loadEventAccounts(db, events);
  const now = Date.now();
  const { data, error } = await db
    .from("webhook_events")
    .upsert(
      events.map((evt, index) => ({
        dedupe_key: evt.dedupeKey,
        account_id: evt.accountId ?? accountOf(evt),
        phone_number_id: evt.phoneNumberId ?? null,
        event_type: evt.eventType,
        payload: evt.payload,
        signer_fingerprint: signerFingerprint,
        status: "pending",
        attempts: 0,
        next_retry_at: new Date(now).toISOString(),
        // The worker goes by this, so keep the order Meta sent them in.
        received_at: new Date(now + index).toISOString(),
      })),
      { onConflict: "dedupe_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw error;

  const inserted = data?.length ?? 0;
  return { inserted, duplicates: events.length - inserted };
}

/**
 * Which account each event belongs to, for the failed-deliveries screen.
 * Only a label: a failed lookup must not stop an event being stored.
 */
async function loadEventAccounts(
  db: SupabaseClient,
  events: QueuedWebhookEventInput[],
): Promise<(event: QueuedWebhookEventInput) => string | null> {
  const accounts = new Map<string, string>();
  const load = async (column: "phone_number_id" | "waba_id", ids: Set<string>) => {
    if (ids.size === 0) return;
    const { data, error } = await db
      .from("whatsapp_config")
      .select(`account_id, ${column}`)
      .in(column, [...ids]);
    if (error) {
      console.error("[webhook-queue] account lookup failed:", error.message);
      return;
    }
    for (const row of (data ?? []) as unknown as Record<string, string>[]) {
      accounts.set(row[column], row.account_id);
    }
  };

  const numbers = new Set<string>();
  const wabas = new Set<string>();
  for (const evt of events) {
    if (evt.phoneNumberId) numbers.add(evt.phoneNumberId);
    else if (evt.wabaId) wabas.add(evt.wabaId);
  }
  await Promise.all([load("phone_number_id", numbers), load("waba_id", wabas)]);

  return (evt) => accounts.get(evt.phoneNumberId ?? evt.wabaId ?? "") ?? null;
}

interface RawMetaWebhookEntry {
  id: string;
  changes?: Array<{
    field?: string;
    value?: {
      metadata?: { phone_number_id?: string };
      contacts?: WaContactPayload[];
      messages?: Array<{
        id?: string;
        type?: string;
        from?: string;
        from_user_id?: string;
      }>;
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
          wabaId: entry.id,
          eventType: field,
          payload: { entry: [{ id: entry.id, changes: [change] }] },
        });
        continue;
      }

      const messages = change.value?.messages ?? [];
      const statuses = change.value?.statuses ?? [];

      for (const msg of messages) {
        const sender = contactPayloadForMessage(msg, change.value?.contacts ?? []);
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
                    value: {
                      ...change.value,
                      contacts: sender ? [sender] : undefined,
                      messages: [msg],
                      statuses: undefined,
                    },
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
                    value: {
                      ...change.value,
                      contacts: undefined,
                      messages: undefined,
                      statuses: [st],
                    },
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
          wabaId: entry.id,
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
