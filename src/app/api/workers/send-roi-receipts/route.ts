import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";
import {
  computeMonthlyRoiMetrics,
  renderRoiReceiptHtml,
  type MonthlyRoiMetrics,
} from "@/lib/commercial/roi-receipts";
import { resolveSiteUrl } from "@/lib/site-url";
import { chunk, fetchAllPages } from "@/lib/supabase/paged-query";

export const maxDuration = 300;

/** The most emails Resend takes in one batch call. */
const BATCH_SIZE = 100;

interface RoiInput {
  account_id: string;
  account_name: string;
  deals_won_count: number;
  deals_won_value_inr: number;
  delivered_service_count: number;
  ctwa_free_count: number;
  recipients: string[];
}

interface Receipt {
  accountId: string;
  accountName: string;
  recipients: string[];
  metrics: MonthlyRoiMetrics;
}

function previousBillingMonth(now: Date = new Date()): string {
  const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * GET / POST /api/workers/send-roi-receipts
 *
 * Exports GET alongside POST so native Vercel Crons (which send GET) work
 * out of the box using the exact same constant-time Bearer CRON_SECRET auth.
 *
 * Emails each workspace its receipt for the previous month. Safe to
 * repeat: `sent_at` is claimed before sending and released when sending
 * fails, so a rerun sends only the receipts that did not go out.
 */
export async function GET(request: Request) {
  return handleSendRoiReceipts(request);
}

export async function POST(request: Request) {
  return handleSendRoiReceipts(request);
}

async function handleSendRoiReceipts(request: Request) {
  const auth = verifyCronBearerToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? "Cron not configured" : "Unauthorized" },
      { status: auth.status },
    );
  }

  const admin = supabaseAdmin();
  const billingMonth = previousBillingMonth();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const resend = resendKey ? new Resend(resendKey) : null;

  let inputs: RoiInput[];
  try {
    inputs = await fetchAllPages<RoiInput>((from, to) =>
      admin.rpc("monthly_roi_inputs", { p_month: billingMonth }).range(from, to),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[workers/send-roi-receipts] loading inputs failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }

  let sent = 0;
  let failed = 0;
  for (const batch of chunk(inputs, BATCH_SIZE)) {
    const receipts = batch.map((input): Receipt => ({
      accountId: input.account_id,
      accountName: input.account_name,
      recipients: input.recipients,
      metrics: computeMonthlyRoiMetrics({
        billingMonth,
        dealsWonCount: input.deals_won_count,
        dealsWonValueInr: Number(input.deals_won_value_inr),
        deliveredServiceCount: input.delivered_service_count,
        ctwaFreeCount: input.ctwa_free_count,
      }),
    }));
    try {
      await saveReceipts(admin, receipts);
      if (resend) {
        const result = await emailReceipts(admin, resend, billingMonth, receipts);
        sent += result.sent;
        failed += result.failed;
      }
    } catch (err) {
      // One bad batch must not stop the workspaces after it.
      failed += receipts.length;
      console.error(
        "[workers/send-roi-receipts] batch failed:",
        err instanceof Error ? err.message : err,
      );
    }
  }

  return NextResponse.json(
    { billingMonth, pending: inputs.length, sent, failed },
    { status: failed > 0 ? 500 : 200 },
  );
}

type Admin = ReturnType<typeof supabaseAdmin>;

async function saveReceipts(admin: Admin, receipts: Receipt[]): Promise<void> {
  const { error } = await admin.from("monthly_roi_receipts").upsert(
    receipts.map(({ accountId, metrics }) => ({
      account_id: accountId,
      billing_month: metrics.billingMonth,
      deals_won_count: metrics.dealsWonCount,
      deals_won_value_paise: metrics.dealsWonValuePaise,
      total_outbound_msgs: metrics.totalOutboundMsgs,
      free_service_used: metrics.freeServiceUsed,
      ctwa_free_used: metrics.ctwaFreeUsed,
      estimated_meta_direct_paise: metrics.estimatedMetaDirectPaise,
      estimated_bsp_savings_paise: metrics.estimatedBspSavingsPaise,
    })),
    { onConflict: "account_id,billing_month", ignoreDuplicates: true },
  );
  if (error) throw new Error(`saving receipts: ${error.message}`);
}

async function emailReceipts(
  admin: Admin,
  resend: Resend,
  billingMonth: string,
  receipts: Receipt[],
): Promise<{ sent: number; failed: number }> {
  const reachable = receipts.filter((r) => r.recipients.length > 0);
  if (reachable.length === 0) return { sent: 0, failed: 0 };

  // Claim first, so two overlapping runs cannot both email a workspace.
  const { data: claimed, error: claimErr } = await admin
    .from("monthly_roi_receipts")
    .update({ sent_at: new Date().toISOString() })
    .eq("billing_month", billingMonth)
    .in("account_id", reachable.map((r) => r.accountId))
    .is("sent_at", null)
    .select("account_id");
  if (claimErr) throw new Error(`claiming receipts: ${claimErr.message}`);

  const mine = new Set((claimed ?? []).map((row) => row.account_id as string));
  const toSend = reachable.filter((r) => mine.has(r.accountId));
  if (toSend.length === 0) return { sent: 0, failed: 0 };

  const unsent = await sendBatch(resend, billingMonth, toSend);
  if (unsent.length > 0) {
    const { error } = await admin
      .from("monthly_roi_receipts")
      .update({ sent_at: null })
      .eq("billing_month", billingMonth)
      .in("account_id", unsent);
    if (error) {
      console.error(
        `[workers/send-roi-receipts] ${unsent.length} unsent receipts stay marked as sent:`,
        error.message,
      );
    }
  }
  return { sent: toSend.length - unsent.length, failed: unsent.length };
}

/** Returns the account ids whose email was not accepted. */
async function sendBatch(
  resend: Resend,
  billingMonth: string,
  receipts: Receipt[],
): Promise<string[]> {
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "Zest <noreply@zest.app>";
  const siteUrl = resolveSiteUrl();
  const accountIds = receipts.map((r) => r.accountId);
  const idempotencyKey = `roi-${billingMonth}-${crypto
    .createHash("sha256")
    .update(accountIds.join())
    .digest("hex")
    .slice(0, 32)}`;

  try {
    const { data, error } = await resend.batch.send(
      receipts.map(({ accountName, recipients, metrics }) => ({
        from,
        to: recipients,
        subject: `Your ${billingMonth} Zest ROI & Savings Receipt`,
        html: renderRoiReceiptHtml({
          accountName,
          metrics,
          dashboardUrl: `${siteUrl}/dashboard`,
          billingUrl: `${siteUrl}/settings?tab=billing`,
        }),
      })),
      // One malformed address must not hold back the other 99.
      { idempotencyKey, batchValidation: "permissive" },
    );
    if (error) throw new Error(error.message);
    const rejected = data.errors ?? [];
    for (const { index, message } of rejected) {
      console.error(
        `[workers/send-roi-receipts] email for ${accountIds[index]} rejected:`,
        message,
      );
    }
    return rejected.map(({ index }) => accountIds[index]);
  } catch (err) {
    console.error(
      "[workers/send-roi-receipts] Resend batch failed:",
      err instanceof Error ? err.message : err,
    );
    return accountIds;
  }
}
