import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";
import { signerFromFingerprint } from "@/lib/whatsapp/webhook-signature";
import { computeRetryTransition } from "@/lib/whatsapp/webhook-queue";
import { getRegisteredWebhookProcessor } from "@/lib/whatsapp/webhook-processor-registry";
// Ensure the webhook route registers its existing domain processor.
import "@/app/api/whatsapp/webhook/route";

export const maxDuration = 60;

/** Stop starting events here, so the last one can finish before the limit. */
const WORK_BUDGET_MS = 40_000;
/** Customers handled at the same time. Events of one customer stay in order. */
const PARALLEL_CUSTOMERS = 5;

interface ClaimedWebhookEvent {
  id: string;
  event_type: string;
  phone_number_id: string | null;
  payload: { entry?: unknown[] };
  attempts: number;
  signer_fingerprint: string | null;
  received_at: string;
}

/** Who an event is about, so two of their messages never run side by side. */
function customerKey(row: ClaimedWebhookEvent): string {
  const payload = row.payload as {
    entry?: {
      changes?: {
        value?: {
          messages?: { from?: string; from_user_id?: string }[];
          statuses?: { recipient_id?: string }[];
        };
      }[];
    }[];
  };
  const value = payload.entry?.[0]?.changes?.[0]?.value;
  const message = value?.messages?.[0];
  const customer =
    message?.from ?? message?.from_user_id ?? value?.statuses?.[0]?.recipient_id ?? "";
  return `${row.phone_number_id ?? ""}|${customer}`;
}

function groupByCustomer(rows: ClaimedWebhookEvent[]): ClaimedWebhookEvent[][] {
  const groups = new Map<string, ClaimedWebhookEvent[]>();
  const oldestFirst = [...rows].sort((a, b) =>
    (a.received_at ?? "").localeCompare(b.received_at ?? ""),
  );
  for (const row of oldestFirst) {
    const key = customerKey(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}

/**
 * GET / POST /api/workers/process-webhooks
 *
 * Exports GET alongside POST so native Vercel Crons (which send GET) work
 * out of the box using the exact same constant-time Bearer CRON_SECRET auth.
 * Atomically claims up to 25 events via `claim_webhook_events` (`FOR UPDATE SKIP LOCKED`),
 * executes the existing webhook domain processor, and schedules exponential backoff
 * (`30s`, `2m`, `10m`, `1h`; max 5 attempts -> `dead_letter`).
 */
export async function GET(request: Request) {
  return handleProcessWebhooks(request);
}

export async function POST(request: Request) {
  return handleProcessWebhooks(request);
}

async function handleProcessWebhooks(request: Request) {
  const auth = verifyCronBearerToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? "Cron not configured" : "Unauthorized" },
      { status: auth.status },
    );
  }

  const processor = getRegisteredWebhookProcessor();
  if (!processor) {
    return NextResponse.json(
      { error: "Webhook processor unavailable" },
      { status: 500 },
    );
  }

  const admin = supabaseAdmin();
  const { data: claimed, error: claimErr } = await admin.rpc(
    "claim_webhook_events",
    { batch_size: 25 },
  );

  if (claimErr) {
    console.error("[workers/process-webhooks] claim failed:", claimErr.message);
    return NextResponse.json({ error: claimErr.message }, { status: 500 });
  }

  const rows = (claimed ?? []) as ClaimedWebhookEvent[];
  const counts = { done: 0, retried: 0, deadLettered: 0, released: 0 };
  const deadline = Date.now() + WORK_BUDGET_MS;

  const settle = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await admin.from("webhook_events").update(patch).eq("id", id);
    // The claim runs out in five minutes and the event is handled again,
    // which is safe: a message that was stored is recognised as a replay.
    if (error) {
      console.error(`[workers/process-webhooks] saving event ${id} failed:`, error.message);
    }
  };

  const handle = async (row: ClaimedWebhookEvent) => {
    if (Date.now() >= deadline) {
      counts.released++;
      await settle(row.id, {
        status: "pending",
        attempts: row.attempts - 1,
        next_retry_at: new Date().toISOString(),
      });
      return;
    }
    try {
      const signer = signerFromFingerprint(row.signer_fingerprint);
      if (!signer) {
        throw new Error("Signed by a Meta app that is no longer in META_APP_SECRET");
      }
      await processor(row.payload, signer);
      counts.done++;
      await settle(row.id, {
        status: "done",
        processed_at: new Date().toISOString(),
        last_error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const next = computeRetryTransition(row.attempts, message);
      if (next.status === "dead_letter") counts.deadLettered++;
      else counts.retried++;
      await settle(row.id, {
        status: next.status,
        next_retry_at: next.nextRetryAt,
        last_error: next.lastError,
      });
    }
  };

  const queue = groupByCustomer(rows);
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL_CUSTOMERS, queue.length) }, async () => {
      for (let group = queue.shift(); group; group = queue.shift()) {
        for (const row of group) await handle(row);
      }
    }),
  );

  const { data: purgeCount, error: purgeErr } = await admin.rpc("purge_old_webhook_events");
  if (purgeErr) {
    console.error("[workers/process-webhooks] purge failed:", purgeErr.message);
  }

  return NextResponse.json({
    claimed: rows.length,
    ...counts,
    purged: typeof purgeCount === "number" ? purgeCount : 0,
  });
}
