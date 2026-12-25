import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";

export const maxDuration = 60;

/**
 * GET / POST /api/workers/check-sla
 *
 * Exports GET alongside POST so native Vercel Crons (which send GET) work
 * out of the box using the exact same constant-time Bearer CRON_SECRET auth.
 *
 * Raises in-app alerts for open deals untouched past `stalled_deal_hours`
 * (default 48h) and open chats awaiting a reply past
 * `unanswered_chat_minutes` (default 30m). The scan and the
 * once-per-stall rule live in `raise_sla_alerts` (migration 079), so it
 * is safe to run on any schedule.
 */
export async function GET(request: Request) {
  return handleCheckSla(request);
}

export async function POST(request: Request) {
  return handleCheckSla(request);
}

interface SlaRun {
  accounts_checked: number;
  stalled_deals: number;
  unanswered_chats: number;
}

async function handleCheckSla(request: Request) {
  const auth = verifyCronBearerToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? "Cron not configured" : "Unauthorized" },
      { status: auth.status },
    );
  }

  const { data, error } = await supabaseAdmin().rpc("raise_sla_alerts").single<SlaRun>();
  if (error) {
    console.error("[workers/check-sla] scan failed:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    accountsChecked: data.accounts_checked,
    stalledDeals: data.stalled_deals,
    unansweredChats: data.unanswered_chats,
  });
}
