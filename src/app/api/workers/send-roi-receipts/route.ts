import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";
import {
  computeMonthlyRoiMetrics,
  renderRoiReceiptHtml,
} from "@/lib/commercial/roi-receipts";
import { resolveSiteUrl } from "@/lib/site-url";

function previousBillingMonth(now: Date = new Date()): string {
  const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * GET / POST /api/workers/send-roi-receipts
 *
 * Exports GET alongside POST so native Vercel Crons (which send GET) work
 * out of the box using the exact same constant-time Bearer CRON_SECRET auth.
 * Monthly CRON_SECRET-authenticated worker.
 * Strictly idempotent per `(account_id, billing_month)` via UNIQUE constraint.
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
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim() || "Zest <noreply@zest.app>";
  const resend = resendKey ? new Resend(resendKey) : null;
  const siteUrl = resolveSiteUrl();

  const { data: accounts, error: accErr } = await admin
    .from("accounts")
    .select("id, name, owner_user_id");

  if (accErr) {
    return NextResponse.json({ error: accErr.message }, { status: 500 });
  }

  let sent = 0;
  let skippedDuplicate = 0;

  for (const acc of accounts ?? []) {
    const [{ data: deals }, { data: ledgers }] = await Promise.all([
      admin
        .from("deals")
        .select("value")
        .eq("account_id", acc.id)
        .eq("status", "won"),
      admin
        .from("whatsapp_service_ledger")
        .select("delivered_service_count, ctwa_free_count")
        .eq("account_id", acc.id)
        .eq("billing_month", billingMonth),
    ]);

    const wonRows = (deals ?? []) as Array<{ value?: number }>;
    const dealsWonValueInr = wonRows.reduce((s, d) => s + Number(d.value ?? 0), 0);
    const ledgerRows = (ledgers ?? []) as Array<{
      delivered_service_count?: number;
      ctwa_free_count?: number;
    }>;
    const deliveredSvc = ledgerRows.reduce(
      (s, r) => s + Number(r.delivered_service_count ?? 0),
      0,
    );
    const ctwaFree = ledgerRows.reduce((s, r) => s + Number(r.ctwa_free_count ?? 0), 0);

    const metrics = computeMonthlyRoiMetrics({
      billingMonth,
      dealsWonCount: wonRows.length,
      dealsWonValueInr,
      deliveredServiceCount: deliveredSvc,
      ctwaFreeCount: ctwaFree,
    });

    const { error: insErr } = await admin.from("monthly_roi_receipts").insert({
      account_id: acc.id,
      billing_month: billingMonth,
      deals_won_count: metrics.dealsWonCount,
      deals_won_value_paise: metrics.dealsWonValuePaise,
      total_outbound_msgs: metrics.totalOutboundMsgs,
      free_service_used: metrics.freeServiceUsed,
      ctwa_free_used: metrics.ctwaFreeUsed,
      estimated_meta_direct_paise: metrics.estimatedMetaDirectPaise,
      estimated_bsp_savings_paise: metrics.estimatedBspSavingsPaise,
      sent_at: resend ? new Date().toISOString() : null,
    });

    if (insErr) {
      if ((insErr as { code?: string }).code === "23505") {
        skippedDuplicate++;
      }
      continue;
    }

    if (resend) {
      const { data: admins } = await admin
        .from("profiles")
        .select("email")
        .eq("account_id", acc.id)
        .in("account_role", ["owner", "admin"]);
      const recipients = (admins ?? [])
        .map((a: { email?: string | null }) => a.email)
        .filter((e): e is string => Boolean(e));

      if (recipients.length > 0) {
        await resend.emails.send({
          from: resendFrom,
          to: recipients,
          subject: `Your ${billingMonth} Zest ROI & Savings Receipt`,
          html: renderRoiReceiptHtml({
            accountName: acc.name,
            metrics,
            dashboardUrl: `${siteUrl}/dashboard`,
            billingUrl: `${siteUrl}/settings?tab=billing`,
          }),
        });
      }
    }
    sent++;
  }

  return NextResponse.json({ billingMonth, sent, skippedDuplicate });
}
