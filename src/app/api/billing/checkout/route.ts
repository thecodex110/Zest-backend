import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import {
  PLAN_BY_ID,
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

    const { data: current, error: currentErr } = await supabaseAdmin()
      .from("account_subscriptions")
      .select("plan_code, billing_cycle, status, razorpay_subscription_id, cancel_at_period_end")
      .eq("account_id", ctx.accountId)
      .maybeSingle();
    if (currentErr) {
      console.error("[billing/checkout] read error:", currentErr.message);
      return NextResponse.json({ error: "Failed to load subscription" }, { status: 500 });
    }
    if (
      current?.razorpay_subscription_id &&
      current.status === "active" &&
      !current.cancel_at_period_end &&
      current.plan_code === planCode &&
      current.billing_cycle === billingCycle
    ) {
      return NextResponse.json(
        {
          error: `You are already on the ${plan.name} plan. It renews automatically.`,
          code: "ALREADY_SUBSCRIBED",
        },
        { status: 409 },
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

    // Nothing is saved yet: opening a payment link is not a purchase. The
    // webhook moves the account to this plan once Razorpay confirms payment,
    // and finds the account through the notes above.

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
