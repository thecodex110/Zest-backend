import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";

/**
 * POST /api/whatsapp/webhook/dead-letters/[id]/retry — Owner/Admin only.
 * Moves a dead-letter event belonging to `ctx.accountId` back to `pending`.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireRole("admin");
    const { id } = await context.params;
    const admin = supabaseAdmin();

    const { data, error } = await admin
      .from("webhook_events")
      .update({
        status: "pending",
        attempts: 0,
        next_retry_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", id)
      .eq("account_id", ctx.accountId)
      .eq("status", "dead_letter")
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Dead-letter event not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, id: data.id });
  } catch (err) {
    return toErrorResponse(err);
  }
}
