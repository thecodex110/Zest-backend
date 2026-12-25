import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";

/**
 * GET /api/whatsapp/webhook/dead-letters — Owner/Admin only.
 * Strictly scoped to the caller's `account_id`.
 */
export async function GET() {
  try {
    const ctx = await requireRole("admin");
    const admin = supabaseAdmin();

    const { data, error } = await admin
      .from("webhook_events")
      .select("id, event_type, phone_number_id, status, attempts, last_error, received_at, next_retry_at")
      .eq("account_id", ctx.accountId)
      .in("status", ["dead_letter", "pending", "processing"])
      .order("received_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json(
        { events: [], unavailable: true, error: error.message },
        { status: 200 },
      );
    }

    return NextResponse.json(
      { events: data ?? [], unavailable: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
