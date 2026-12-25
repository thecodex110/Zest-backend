import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { verifyCronBearerToken } from "@/lib/commercial/razorpay";

/**
 * GET / POST /api/workers/check-sla
 *
 * Exports GET alongside POST so native Vercel Crons (which send GET) work
 * out of the box using the exact same constant-time Bearer CRON_SECRET auth.
 * Scans open deals untouched past `stalled_deal_hours` (default 48h) and
 * open inbound conversations awaiting reply past `unanswered_chat_minutes`
 * (default 30m), emitting in-app notifications scoped strictly to `account_id`.
 */
export async function GET(request: Request) {
  return handleCheckSla(request);
}

export async function POST(request: Request) {
  return handleCheckSla(request);
}

async function handleCheckSla(request: Request) {
  const auth = verifyCronBearerToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? "Cron not configured" : "Unauthorized" },
      { status: auth.status },
    );
  }

  const admin = supabaseAdmin();
  const nowMs = Date.now();

  const { data: accounts, error: accErr } = await admin
    .from("accounts")
    .select("id, owner_user_id");

  if (accErr) {
    return NextResponse.json({ error: accErr.message }, { status: 500 });
  }

  let stalledDeals = 0;
  let unansweredChats = 0;

  for (const acc of accounts ?? []) {
    const { data: rule } = await admin
      .from("sla_alert_rules")
      .select("stalled_deal_hours, unanswered_chat_minutes, enabled")
      .eq("account_id", acc.id)
      .maybeSingle();

    if (rule && rule.enabled === false) continue;

    const dealCutoff = new Date(
      nowMs - Number(rule?.stalled_deal_hours ?? 48) * 3_600_000,
    ).toISOString();
    const chatCutoff = new Date(
      nowMs - Number(rule?.unanswered_chat_minutes ?? 30) * 60_000,
    ).toISOString();

    const { data: staleDeals } = await admin
      .from("deals")
      .select("id, title, assigned_to")
      .eq("account_id", acc.id)
      .eq("status", "open")
      .lt("updated_at", dealCutoff)
      .limit(20);

    for (const deal of staleDeals ?? []) {
      stalledDeals++;
      await admin.from("notifications").insert({
        account_id: acc.id,
        user_id: deal.assigned_to ?? acc.owner_user_id,
        type: "conversation_assigned",
        title: `Stalled deal: ${deal.title}`,
        body: "No updates beyond your SLA threshold — follow up today.",
      });
    }

    const { data: staleChats } = await admin
      .from("conversations")
      .select("id, contact_id, assigned_agent_id, last_inbound_at, last_reply_at")
      .eq("account_id", acc.id)
      .eq("status", "open")
      .lt("last_inbound_at", chatCutoff)
      .limit(20);

    for (const chat of staleChats ?? []) {
      const inboundMs = chat.last_inbound_at ? Date.parse(chat.last_inbound_at) : 0;
      const replyMs = chat.last_reply_at ? Date.parse(chat.last_reply_at) : 0;
      if (replyMs >= inboundMs) continue;

      unansweredChats++;
      await admin.from("notifications").insert({
        account_id: acc.id,
        user_id: chat.assigned_agent_id ?? acc.owner_user_id,
        type: "conversation_assigned",
        conversation_id: chat.id,
        contact_id: chat.contact_id,
        title: "Unanswered WhatsApp chat past SLA",
        body: "Customer is waiting past your configured response window.",
      });
    }
  }

  return NextResponse.json({
    accountsChecked: (accounts ?? []).length,
    stalledDeals,
    unansweredChats,
  });
}
