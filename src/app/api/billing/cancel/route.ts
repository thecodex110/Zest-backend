import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import {
  cancelRazorpaySubscription,
  getRazorpayCredentials,
} from "@/lib/commercial/razorpay";

/**
 * 1-click cancellation at period end. Owner only.
 * Never blocks inbound WhatsApp webhooks, inbox reading, or data export.
 */
export async function POST() {
  try {
    const ctx = await requireRole("owner");
    const admin = supabaseAdmin();

    const { data: sub, error: readErr } = await admin
      .from("account_subscriptions")
      .select("account_id, razorpay_subscription_id, status, cancel_at_period_end")
      .eq("account_id", ctx.accountId)
      .maybeSingle();

    if (readErr) {
      console.error("[billing/cancel] read error:", readErr.message);
      return NextResponse.json(
        { error: "Failed to load subscription" },
        { status: 500 },
      );
    }

    if (!sub || sub.status === "canceled" || sub.status === "expired") {
      return NextResponse.json(
        { error: "No active paid subscription found for this workspace." },
        { status: 404 },
      );
    }

    if (sub.razorpay_subscription_id && !sub.cancel_at_period_end) {
      // Saying "canceled" while Razorpay keeps charging would be worse than failing.
      if (!getRazorpayCredentials()) {
        return NextResponse.json(
          {
            error:
              "Razorpay is not configured in this environment, so the subscription could not be canceled. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
            code: "BILLING_NOT_CONFIGURED",
          },
          { status: 503 },
        );
      }
      await cancelRazorpaySubscription(sub.razorpay_subscription_id, true);
    }

    const { error: updErr } = await admin
      .from("account_subscriptions")
      .update({
        cancel_at_period_end: true,
        updated_at: new Date().toISOString(),
      })
      .eq("account_id", ctx.accountId);

    if (updErr) {
      console.error("[billing/cancel] update error:", updErr.message);
      return NextResponse.json(
        { error: "Failed to cancel subscription" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      cancelAtPeriodEnd: true,
      message:
        "Subscription renewal canceled. Your data, inbound webhooks, and 1-click export remain fully accessible.",
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
