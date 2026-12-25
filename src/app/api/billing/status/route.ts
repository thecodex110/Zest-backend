import { NextResponse } from "next/server";
import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { getAccountUsageSnapshot } from "@/lib/commercial/entitlements";

export async function GET() {
  try {
    const ctx = await getCurrentAccount();
    const snapshot = await getAccountUsageSnapshot(supabaseAdmin(), ctx.accountId);
    return NextResponse.json(
      {
        ...snapshot,
        role: ctx.role,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
