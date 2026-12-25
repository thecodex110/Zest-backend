import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { CONCIERGE_SETUP_ADDON } from "@/lib/commercial/plans";
import {
  createRazorpayOrder,
  getRazorpayCredentials,
} from "@/lib/commercial/razorpay";

export async function POST() {
  try {
    const ctx = await requireRole("admin");
    const creds = getRazorpayCredentials();

    if (!creds) {
      return NextResponse.json(
        {
          error:
            "Razorpay is not configured in this environment yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable Guided Setup orders.",
          code: "BILLING_NOT_CONFIGURED",
        },
        { status: 503 },
      );
    }

    const receipt = `setup_${ctx.accountId.slice(0, 8)}_${Date.now()}`;
    const order = await createRazorpayOrder({
      amountPaise: CONCIERGE_SETUP_ADDON.amountPaise,
      currency: "INR",
      receipt,
      notes: {
        account_id: ctx.accountId,
        addon_code: CONCIERGE_SETUP_ADDON.code,
      },
    });

    const admin = supabaseAdmin();
    const { error } = await admin.from("addon_orders").insert({
      account_id: ctx.accountId,
      addon_code: CONCIERGE_SETUP_ADDON.code,
      amount_paise: CONCIERGE_SETUP_ADDON.amountPaise,
      razorpay_order_id: order.id,
      status: "created",
    });

    if (error) {
      console.error("[billing/setup-addon] insert error:", error.message);
      return NextResponse.json(
        { error: "Failed to record setup add-on order" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      orderId: order.id,
      keyId: creds.keyId,
      amountPaise: CONCIERGE_SETUP_ADDON.amountPaise,
      currency: "INR",
      addonCode: CONCIERGE_SETUP_ADDON.code,
      name: CONCIERGE_SETUP_ADDON.name,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
