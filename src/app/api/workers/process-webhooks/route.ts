import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";
import { parseAppSecrets } from "@/lib/whatsapp/webhook-signature";
import { computeRetryTransition } from "@/lib/whatsapp/webhook-queue";
import { getRegisteredWebhookProcessor } from "@/lib/whatsapp/webhook-processor-registry";
// Ensure the webhook route registers its existing domain processor.
import "@/app/api/whatsapp/webhook/route";

export const maxDuration = 60;

interface ClaimedWebhookEvent {
  id: string;
  event_type: string;
  phone_number_id: string | null;
  payload: { entry?: unknown[] };
  attempts: number;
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
  const secrets = [...new Set(parseAppSecrets(process.env.META_APP_SECRET))];
  const defaultSigner = {
    secret: secrets[0] ?? "",
    hasOtherApps: secrets.length > 1,
  };

  let done = 0;
  let retried = 0;
  let deadLettered = 0;

  for (const row of rows) {
    try {
      await processor(row.payload, defaultSigner);
      await admin
        .from("webhook_events")
        .update({
          status: "done",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", row.id);
      done++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const next = computeRetryTransition(row.attempts, message);
      await admin
        .from("webhook_events")
        .update({
          status: next.status,
          next_retry_at: next.nextRetryAt,
          last_error: next.lastError,
        })
        .eq("id", row.id);
      if (next.status === "dead_letter") deadLettered++;
      else retried++;
    }
  }

  const url = new URL(request.url);
  let purged = 0;
  if (url.searchParams.get("purge") === "1") {
    const { data: purgeCount } = await admin.rpc("purge_old_webhook_events");
    purged = typeof purgeCount === "number" ? purgeCount : 0;
  }

  return NextResponse.json({
    claimed: rows.length,
    done,
    retried,
    deadLettered,
    purged,
  });
}
