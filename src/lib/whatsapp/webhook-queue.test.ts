import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BACKOFF_SECONDS,
  MAX_WEBHOOK_ATTEMPTS,
  computeRetryTransition,
  computeWebhookDedupeKey,
  enqueueWebhookEvents,
  extractQueuedEventsFromWebhookBody,
} from "./webhook-queue";

describe("webhook-queue", () => {
  it("computes deterministic SHA-256 dedupe keys for bursts", () => {
    const k1 = computeWebhookDedupeKey({
      phoneNumberId: "pn-1",
      wamid: "wamid.abc",
      eventType: "status:delivered",
    });
    const k2 = computeWebhookDedupeKey({
      phoneNumberId: "pn-1",
      wamid: "wamid.abc",
      eventType: "status:delivered",
    });
    const k3 = computeWebhookDedupeKey({
      phoneNumberId: "pn-1",
      wamid: "wamid.abc",
      eventType: "status:read",
    });
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).toHaveLength(64);
  });

  it("applies exact exponential backoff schedule and transitions to dead_letter at attempt 5", () => {
    const now = 1_700_000_000_000;
    for (let i = 1; i <= 4; i++) {
      const t = computeRetryTransition(i, "timeout", now);
      expect(t.status).toBe("pending");
      expect(Date.parse(t.nextRetryAt) - now).toBe(BACKOFF_SECONDS[i - 1] * 1000);
    }
    const dead = computeRetryTransition(MAX_WEBHOOK_ATTEMPTS, "fatal error", now);
    expect(dead.status).toBe("dead_letter");
    expect(dead.lastError).toBe("fatal error");
  });

  it("deduplicates duplicate inserts cleanly on unique violation 23505", async () => {
    const seen = new Set<string>();
    const db = {
      from: () => ({
        insert: async (row: { dedupe_key: string }) => {
          if (seen.has(row.dedupe_key)) {
            return { error: { code: "23505", message: "duplicate" } };
          }
          seen.add(row.dedupe_key);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const events = extractQueuedEventsFromWebhookBody(
      {
        entry: [
          {
            id: "waba-1",
            changes: [
              {
                field: "messages",
                value: {
                  metadata: { phone_number_id: "pn-1" },
                  messages: [{ id: "wamid.1", type: "text" }],
                  statuses: [{ id: "wamid.2", status: "delivered" }],
                },
              },
            ],
          },
        ],
      },
      "{}",
    );
    expect(events).toHaveLength(2);
    const first = await enqueueWebhookEvents(db, events);
    const second = await enqueueWebhookEvents(db, events);
    expect(first).toEqual({ inserted: 2, duplicates: 0 });
    expect(second).toEqual({ inserted: 0, duplicates: 2 });
  });
});
