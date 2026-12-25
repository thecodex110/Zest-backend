import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";
import {
  computeServicePoolState,
  currentBillingMonth,
  lookupRateCard,
} from "@/lib/whatsapp/cost-guard";
import { queryAccountWhatsAppConfig } from "@/lib/whatsapp/config-selector";

const QuerySchema = z.object({
  phone_number_id: z.string().trim().min(1).max(64).optional(),
});

/**
 * GET /api/whatsapp/cost-status?phone_number_id=...
 * Authenticated, account-scoped. Returns fail-open Oct-2026 pool status.
 */
export async function GET(request: Request) {
  try {
    const ctx = await getCurrentAccount();
    const url = new URL(request.url);
    const parsed = QuerySchema.safeParse({
      phone_number_id: url.searchParams.get("phone_number_id") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid phone_number_id" },
        { status: 400 },
      );
    }

    let phoneNumberId = parsed.data.phone_number_id ?? null;
    if (!phoneNumberId) {
      const { data: cfg } = await queryAccountWhatsAppConfig<{
        phone_number_id: string;
      }>(ctx.supabase, ctx.accountId, { columns: "phone_number_id" });
      phoneNumberId = cfg?.phone_number_id ?? null;
    }

    const billingMonth = currentBillingMonth();
    let deliveredServiceCount = 0;
    let ctwaFreeCount = 0;

    if (phoneNumberId) {
      const { data: ledger } = await ctx.supabase
        .from("whatsapp_service_ledger")
        .select("delivered_service_count, ctwa_free_count")
        .eq("account_id", ctx.accountId)
        .eq("phone_number_id", phoneNumberId)
        .eq("billing_month", billingMonth)
        .maybeSingle();
      deliveredServiceCount = Number(ledger?.delivered_service_count ?? 0);
      ctwaFreeCount = Number(ledger?.ctwa_free_count ?? 0);
    }

    const pool = computeServicePoolState(deliveredServiceCount);
    const rateCard = lookupRateCard("+91");

    return NextResponse.json(
      {
        phoneNumberId,
        billingMonth,
        deliveredServiceCount: pool.deliveredServiceCount,
        ctwaFreeCount,
        freeRemaining: pool.freeRemaining,
        isPaidServiceMode: pool.isPaidServiceMode,
        rateCard,
      },
      { headers: { "Cache-Control": "private, max-age=30" } },
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
