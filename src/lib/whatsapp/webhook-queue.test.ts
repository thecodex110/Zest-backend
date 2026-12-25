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

  function fakeDb(configs: Record<string, string>[] = []) {
    const rows: Record<string, unknown>[] = [];
    const db = {
      from: (table: string) =>
        table === "whatsapp_config"
          ? {
              select: () => ({
                in: async (column: string, ids: string[]) => ({
                  data: configs.filter((c) => ids.includes(c[column])),
                  error: null,
                }),
              }),
            }
          : {
              upsert: (batch: Record<string, unknown>[]) => ({
                select: async () => {
                  const fresh = batch.filter(
                    (row) => !rows.some((r) => r.dedupe_key === row.dedupe_key),
                  );
                  rows.push(...fresh);
                  return { data: fresh.map(() => ({ id: "x" })), error: null };
                },
              }),
            },
    } as unknown as SupabaseClient;
    return { db, rows };
  }

  function delivery(value: Record<string, unknown>, field = "messages") {
    return {
      entry: [
        { id: "waba-1", changes: [{ field, value: { metadata: { phone_number_id: "pn-1" }, ...value } }] },
      ],
    };
  }

  it("stores a burst once, however often Meta sends it", async () => {
    const { db } = fakeDb();
    const events = extractQueuedEventsFromWebhookBody(
      delivery({
        messages: [{ id: "wamid.1", type: "text" }],
        statuses: [{ id: "wamid.2", status: "delivered" }],
      }),
      "{}",
    );
    expect(events).toHaveLength(2);
    expect(await enqueueWebhookEvents(db, events)).toEqual({ inserted: 2, duplicates: 0 });
    expect(await enqueueWebhookEvents(db, events)).toEqual({ inserted: 0, duplicates: 2 });
  });

  it("records the account, the signing app and the order of each event", async () => {
    const { db, rows } = fakeDb([
      { account_id: "acc-1", phone_number_id: "pn-1", waba_id: "waba-1" },
    ]);
    const messages = extractQueuedEventsFromWebhookBody(
      delivery({ messages: [{ id: "wamid.1" }, { id: "wamid.2" }] }),
      "{}",
    );
    const template = extractQueuedEventsFromWebhookBody(
      { entry: [{ id: "waba-1", changes: [{ field: "message_template_status_update", value: {} }] }] },
      "{}",
    );
    await enqueueWebhookEvents(db, [...messages, ...template], "fp-1");

    expect(rows.map((row) => row.account_id)).toEqual(["acc-1", "acc-1", "acc-1"]);
    expect(rows.map((row) => row.signer_fingerprint)).toEqual(["fp-1", "fp-1", "fp-1"]);
    const times = rows.map((row) => String(row.received_at));
    expect([...times].sort()).toEqual(times);
    expect(new Set(times).size).toBe(3);
  });

  it("queues each message with its own sender only", () => {
    const ada = { wa_id: "911", profile: { name: "Ada" } };
    const bob = { wa_id: "922", profile: { name: "Bob" } };
    const events = extractQueuedEventsFromWebhookBody(
      delivery({
        contacts: [ada, bob],
        messages: [
          { id: "wamid.1", from: "911" },
          { id: "wamid.2", from: "911" },
          { id: "wamid.3", from: "922" },
        ],
      }),
      "{}",
    );
    const contacts = events.map(
      (evt) =>
        (evt.payload as { entry: { changes: { value: { contacts: unknown[] } }[] }[] }).entry[0]
          .changes[0].value.contacts,
    );
    expect(contacts).toEqual([[ada], [ada], [bob]]);
  });
});
