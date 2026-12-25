import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  PLAN_BY_ID,
  PLAN_DEFAULTS,
  PRICING_PLANS,
  isPlanId,
  type PlanEntitlements,
  type PlanId,
} from "./plans";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "expired";

export type EntitlementResource =
  | "seats"
  | "wabas"
  | "contacts"
  | "activeFlows"
  | "webhooks"
  | "mcp"
  | "byoAi"
  | "broadcasts"
  | "paymentReminders";

export interface AccountSubscriptionRow {
  account_id: string;
  plan_code: PlanId;
  status: SubscriptionStatus;
  billing_cycle: "monthly" | "annual";
  razorpay_customer_id: string | null;
  razorpay_subscription_id: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  concierge_setup_unlocked: boolean;
}

export interface EntitlementPayload {
  code: "PLAN_LIMIT_REACHED";
  resource: EntitlementResource;
  current: number;
  limit: number;
  recommendedPlan: PlanId;
}

export class EntitlementError extends Error {
  readonly status: 402 | 403;
  readonly payload: EntitlementPayload;

  constructor(
    status: 402 | 403,
    message: string,
    payload: EntitlementPayload,
  ) {
    super(message);
    this.name = "EntitlementError";
    this.status = status;
    this.payload = payload;
  }
}

export function isPlanEnforcementEnabled(): boolean {
  return process.env.ENFORCE_PLAN_LIMITS === "true";
}

export function entitlementErrorResponse(err: EntitlementError): NextResponse {
  return NextResponse.json(
    {
      error: err.message,
      ...err.payload,
    },
    { status: err.status },
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The free trial runs from the day the account was created. */
async function trialEndFromSignup(
  db: SupabaseClient,
  accountId: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("accounts")
    .select("created_at")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw new Error(`account lookup failed: ${error.message}`);
  const createdAt = Date.parse(String(data?.created_at ?? ""));
  if (!Number.isFinite(createdAt)) return null;
  return new Date(createdAt + PLAN_DEFAULTS.trialDays * DAY_MS).toISOString();
}

/** What an account that never started a checkout is on. */
function trialSubscription(accountId: string): AccountSubscriptionRow {
  return {
    account_id: accountId,
    plan_code: "growth",
    status: "trialing",
    billing_cycle: "monthly",
    razorpay_customer_id: null,
    razorpay_subscription_id: null,
    trial_ends_at: null,
    current_period_end: null,
    cancel_at_period_end: false,
    concierge_setup_unlocked: false,
  };
}

/**
 * The account's plan as it stands now. A trial past its end date is
 * reported as `expired`: nothing rewrites the row when a trial lapses.
 *
 * Throws when the plan cannot be read, rather than guessing one.
 */
export async function loadAccountSubscription(
  db: SupabaseClient,
  accountId: string,
): Promise<AccountSubscriptionRow> {
  const { data, error } = await db
    .from("account_subscriptions")
    .select(
      "account_id, plan_code, status, billing_cycle, razorpay_customer_id, razorpay_subscription_id, trial_ends_at, current_period_end, cancel_at_period_end, concierge_setup_unlocked",
    )
    .eq("account_id", accountId)
    .maybeSingle();
  if (error) throw new Error(`subscription lookup failed: ${error.message}`);

  const row =
    data && isPlanId(String(data.plan_code))
      ? (data as AccountSubscriptionRow)
      : trialSubscription(accountId);
  if (row.status !== "trialing") return row;

  const trialEndsAt = row.trial_ends_at ?? (await trialEndFromSignup(db, accountId));
  const lapsed = trialEndsAt !== null && Date.parse(trialEndsAt) <= Date.now();
  return {
    ...row,
    trial_ends_at: trialEndsAt,
    status: lapsed ? "expired" : "trialing",
  };
}

export interface AccountUsageSnapshot {
  subscription: AccountSubscriptionRow;
  plan: PlanEntitlements;
  usage: {
    seats: number;
    wabas: number;
    contacts: number;
    activeFlows: number;
  };
  enforcePlanLimits: boolean;
}

/** Throws on a failed count: reading it as 0 would lift the plan limit. */
async function exactCount(
  db: SupabaseClient,
  table: string,
  apply: (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => PromiseLike<{ count: number | null; error: unknown }>,
): Promise<number> {
  const { count, error } = await apply(
    db.from(table).select("*", { count: "exact", head: true }),
  );
  if (error) {
    const message = (error as { message?: string }).message ?? String(error);
    throw new Error(`usage count for ${table} failed: ${message}`);
  }
  return count ?? 0;
}

export async function getAccountUsageSnapshot(
  db: SupabaseClient,
  accountId: string,
): Promise<AccountUsageSnapshot> {
  const [subscription, seats, pendingInvites, wabas, contacts, activeFlows] =
    await Promise.all([
      loadAccountSubscription(db, accountId),
      exactCount(db, "profiles", (q) => q.eq("account_id", accountId)),
      exactCount(db, "account_invitations", (q) =>
        q
          .eq("account_id", accountId)
          .is("accepted_at", null)
          .gt("expires_at", new Date().toISOString()),
      ),
      exactCount(db, "whatsapp_config", (q) => q.eq("account_id", accountId)),
      exactCount(db, "contacts", (q) => q.eq("account_id", accountId)),
      exactCount(db, "flows", (q) =>
        q.eq("account_id", accountId).eq("status", "active"),
      ),
    ]);

  return {
    subscription,
    plan: PLAN_BY_ID[subscription.plan_code],
    usage: {
      seats: seats + pendingInvites,
      wabas,
      contacts,
      activeFlows,
    },
    enforcePlanLimits: isPlanEnforcementEnabled(),
  };
}

function nextPlanForLimit(
  resource: EntitlementResource,
  needed: number,
): PlanId {
  for (const plan of PRICING_PLANS) {
    if (resource === "seats" && needed <= plan.seats) return plan.id;
    if (resource === "wabas" && needed <= plan.whatsappNumbers) return plan.id;
    if (resource === "contacts" && needed <= plan.maxContacts) return plan.id;
    if (
      resource === "activeFlows" &&
      (plan.activeFlows === -1 || needed <= plan.activeFlows)
    ) {
      return plan.id;
    }
    if (resource === "webhooks" && plan.webhooks) return plan.id;
    if (resource === "mcp" && plan.mcp) return plan.id;
    if (resource === "byoAi" && plan.byoAi) return plan.id;
    if (resource === "paymentReminders" && plan.id !== "starter") return plan.id;
    if (resource === "broadcasts") return plan.id;
  }
  return "agency";
}

function isWriteBlockedByStatus(status: SubscriptionStatus): boolean {
  return status === "canceled" || status === "expired";
}

/**
 * Check whether `accountId` is entitled to consume `delta` units of `resource`.
 *
 * Gated strictly behind `ENFORCE_PLAN_LIMITS === 'true'` so instant rollback
 * is simply setting `ENFORCE_PLAN_LIMITS=false`.
 *
 * NEVER call this inside inbound Meta webhooks, inbox reads, or account export.
 */
export async function assertEntitlement(
  db: SupabaseClient,
  accountId: string,
  resource: EntitlementResource,
  delta = 1,
): Promise<void> {
  if (!isPlanEnforcementEnabled()) return;

  const sub = await loadAccountSubscription(db, accountId);
  const plan = PLAN_BY_ID[sub.plan_code];

  if (resource === "broadcasts" && isWriteBlockedByStatus(sub.status)) {
    throw new EntitlementError(
      402,
      `Subscription is ${sub.status}. Renew your plan to launch new broadcasts. Inbound messages, inbox reading, and data exports remain active.`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current: 1,
        limit: 0,
        recommendedPlan: sub.plan_code,
      },
    );
  }

  if (resource === "webhooks" && !plan.webhooks) {
    throw new EntitlementError(
      403,
      `Outgoing webhooks require the Growth plan or higher (current: ${plan.name}).`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current: 1,
        limit: 0,
        recommendedPlan: "growth",
      },
    );
  }

  if (resource === "mcp" && !plan.mcp) {
    throw new EntitlementError(
      403,
      `MCP server access requires the Business or Agency plan (current: ${plan.name}).`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current: 1,
        limit: 0,
        recommendedPlan: "business",
      },
    );
  }

  if (resource === "byoAi" && !plan.byoAi) {
    throw new EntitlementError(
      403,
      `Bring-Your-Own AI assistant requires the Growth plan or higher (current: ${plan.name}).`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current: 1,
        limit: 0,
        recommendedPlan: "growth",
      },
    );
  }

  if (resource === "paymentReminders" && plan.id === "starter") {
    throw new EntitlementError(
      403,
      `Payment reminders and Razorpay links require the Growth plan or higher (current: ${plan.name}).`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current: 1,
        limit: 0,
        recommendedPlan: "growth",
      },
    );
  }

  if (resource === "broadcasts") return;

  let current = 0;
  let limit = -1;

  if (resource === "seats") {
    const [members, invites] = await Promise.all([
      exactCount(db, "profiles", (q) => q.eq("account_id", accountId)),
      exactCount(db, "account_invitations", (q) =>
        q
          .eq("account_id", accountId)
          .is("accepted_at", null)
          .gt("expires_at", new Date().toISOString()),
      ),
    ]);
    current = members + invites;
    limit = plan.seats;
  } else if (resource === "wabas") {
    current = await exactCount(db, "whatsapp_config", (q) =>
      q.eq("account_id", accountId),
    );
    limit = plan.whatsappNumbers;
  } else if (resource === "contacts") {
    current = await exactCount(db, "contacts", (q) =>
      q.eq("account_id", accountId),
    );
    limit = plan.maxContacts;
  } else if (resource === "activeFlows") {
    current = await exactCount(db, "flows", (q) =>
      q.eq("account_id", accountId).eq("status", "active"),
    );
    limit = plan.activeFlows;
  }

  if (limit !== -1 && current + delta > limit) {
    const recommendedPlan = nextPlanForLimit(resource, current + delta);
    throw new EntitlementError(
      402,
      `Plan limit reached for ${resource} (${current}/${limit} on ${plan.name}). Upgrade to ${PLAN_BY_ID[recommendedPlan].name} to continue.`,
      {
        code: "PLAN_LIMIT_REACHED",
        resource,
        current,
        limit,
        recommendedPlan,
      },
    );
  }
}
