import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import {
  PLAN_BY_ID,
  PLAN_DEFAULTS,
  isConciergeSetupFree,
} from "@/lib/commercial/plans";
import {
  createRazorpaySubscription,
  getRazorpayCredentials,
  getRazorpayPlanId,
} from "@/lib/commercial/razorpay";

const CheckoutSchema = z.object({
  planCode: z.enum(["starter", "growth", "business", "agency"]),
  billingCycle: z.enum(["monthly", "annual"]),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireRole("admin");

    const raw = await request.json().catch(() => null);
    const parsed = CheckoutSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan selection", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { planCode, billingCycle } = parsed.data;
    const plan = PLAN_BY_ID[planCode];
    const creds = getRazorpayCredentials();
    const razorpayPlanId = getRazorpayPlanId(planCode, billingCycle);

    if (!creds || !razorpayPlanId) {
      return NextResponse.json(
        {
          error:
            "Razorpay billing is not configured in this environment yet. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and plan ID env vars to enable live checkout.",
          code: "BILLING_NOT_CONFIGURED",
        },
        { status: 503 },
      );
    }

    const totalCount = billingCycle === "annual" ? 5 : 60;
    const sub = await createRazorpaySubscription({
      planId: razorpayPlanId,
      totalCount,
      notes: {
        account_id: ctx.accountId,
        plan_code: planCode,
        billing_cycle: billingCycle,
      },
    });

    const trialEndsAt = new Date(
      Date.now() + PLAN_DEFAULTS.trialDays * 24 * 60 * 60 * 1000,
    ).toISOString();

    const admin = supabaseAdmin();
    await admin.from("account_subscriptions").upsert(
      {
        account_id: ctx.accountId,
        plan_code: planCode,
        status: "trialing",
        billing_cycle: billingCycle,
        razorpay_subscription_id: sub.id,
        trial_ends_at: trialEndsAt,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "account_id" },
    );

    return NextResponse.json({
      subscriptionId: sub.id,
      keyId: creds.keyId,
      shortUrl: sub.short_url ?? null,
      planCode,
      planName: plan.name,
      billingCycle,
      conciergeSetupIncludedFree: isConciergeSetupFree(planCode, billingCycle),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
