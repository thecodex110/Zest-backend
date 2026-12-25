"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  Headphones,
  Info,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { SettingsPanelHead } from "@/components/settings/settings-panel-head";
import { useAuth } from "@/hooks/use-auth";
import {
  BILLING_TRANSPARENCY,
  CONCIERGE_SETUP_ADDON,
  PLAN_DEFAULTS,
  PRICING_PLANS,
  formatInr,
  getPlanPriceInr,
  type PlanId,
} from "@/lib/commercial/plans";
import type { AccountUsageSnapshot } from "@/lib/commercial/entitlements";
import { cn } from "@/lib/utils";

function UsageBar({
  label,
  current,
  limit,
}: {
  label: string;
  current: number;
  limit: number;
}) {
  const unlimited = limit === -1;
  const pct = unlimited ? 12 : Math.min(100, Math.round((current / Math.max(1, limit)) * 100));
  const nearCap = !unlimited && pct >= 85;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="font-mono text-text-secondary tabular-nums">
          {current.toLocaleString("en-IN")} / {unlimited ? "Unlimited" : limit.toLocaleString("en-IN")}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            nearCap ? "bg-warning" : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function BillingPanel() {
  const { accountRole } = useAuth();
  const isOwner = accountRole === "owner";
  const isAdmin = accountRole === "owner" || accountRole === "admin";

  const [snapshot, setSnapshot] = useState<AccountUsageSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [cycle, setCycle] = useState<"monthly" | "annual">("annual");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AccountUsageSnapshot;
        setSnapshot(data);
        setCycle(data.subscription.billing_cycle);
      }
    } catch {
      // Fail softly so Settings stays usable offline or pre-migration.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleCheckout(planCode: PlanId) {
    setBusyAction(`checkout:${planCode}`);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, billingCycle: cycle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to start checkout");
        return;
      }
      if (data.shortUrl) {
        window.open(data.shortUrl, "_blank", "noopener,noreferrer");
      } else {
        toast.success(`Subscription initialized (${data.subscriptionId}).`);
      }
      await loadStatus();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleBookSetupAddon() {
    setBusyAction("addon:setup");
    try {
      const res = await fetch("/api/billing/setup-addon", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to create setup add-on order");
        return;
      }
      toast.success(`Guided Setup order created (${data.orderId}). Complete payment via Razorpay Checkout.`);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancelSubscription() {
    setBusyAction("cancel");
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to cancel subscription");
        return;
      }
      toast.success(data.message ?? "Subscription renewal canceled.");
      await loadStatus();
    } finally {
      setBusyAction(null);
    }
  }

  const sub = snapshot?.subscription;
  const activePlan = snapshot?.plan ?? PRICING_PLANS[1];
  const trialDaysLeft =
    sub?.status === "trialing" && sub.trial_ends_at
      ? Math.max(0, Math.ceil((Date.parse(sub.trial_ends_at) - Date.now()) / 86_400_000))
      : null;

  return (
    <section className="max-w-4xl space-y-6">
      <SettingsPanelHead
        title="Plan & billing"
        description="Manage your Zest INR plan, live usage limits, guided onboarding add-on, 1-click cancellation, and full data export."
      />

      {sub?.status === "past_due" ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-4 text-xs leading-relaxed text-foreground"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <p className="font-semibold">Payment past due — update billing to prevent outbound pause</p>
            <p className="mt-1 text-text-secondary">
              Inbound WhatsApp messages, historical inbox reading, and 1-click data export remain 100% active.
            </p>
          </div>
        </div>
      ) : trialDaysLeft !== null ? (
        <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary-soft/50 p-4 text-xs leading-relaxed text-foreground">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {trialDaysLeft} day{trialDaysLeft === 1 ? "" : "s"} left in your {PLAN_DEFAULTS.trialDays}-day free trial ({activePlan.name} tier)
            </p>
            <p className="mt-1 text-text-secondary">{BILLING_TRANSPARENCY.billingStatus}</p>
          </div>
        </div>
      ) : sub?.cancel_at_period_end ? (
        <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-xs leading-relaxed text-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Renewal is canceled at the end of your current billing period. Your workspace data, inbound webhooks, and exports remain accessible.
          </p>
        </div>
      ) : null}

      {/* Live Usage Bars */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Current Plan: {activePlan.name}
            </p>
            <p className="text-xs text-text-secondary">{activePlan.supportLabel}</p>
          </div>
          <Badge variant="outline" className="capitalize">
            {loading ? "Loading…" : sub?.status ?? "trialing"}
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <UsageBar
            label="Team seats (incl. pending invites)"
            current={snapshot?.usage.seats ?? 1}
            limit={activePlan.seats}
          />
          <UsageBar
            label="WhatsApp numbers (WABAs)"
            current={snapshot?.usage.wabas ?? 0}
            limit={activePlan.whatsappNumbers}
          />
          <UsageBar
            label="Stored contacts"
            current={snapshot?.usage.contacts ?? 0}
            limit={activePlan.maxContacts}
          />
          <UsageBar
            label="Active Flows"
            current={snapshot?.usage.activeFlows ?? 0}
            limit={activePlan.activeFlows}
          />
        </div>
      </div>

      {/* Billing Cycle Toggle + Tier Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">Upgrade or switch plan</p>
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs">
            {(["monthly", "annual"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setCycle(option)}
                className={cn(
                  "rounded-md px-3 py-1.5 font-medium transition-colors",
                  cycle === option
                    ? "bg-primary text-primary-foreground"
                    : "text-text-secondary hover:text-foreground",
                )}
              >
                {option === "annual"
                  ? `Annual (-${PLAN_DEFAULTS.annualDiscountPct}%)`
                  : "Monthly"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {PRICING_PLANS.map((plan) => {
            const isCurrent = plan.id === activePlan.id;
            const price = getPlanPriceInr(plan, cycle);
            return (
              <div
                key={plan.id}
                className={cn(
                  "flex flex-col justify-between rounded-xl border bg-surface p-4",
                  plan.highlighted ? "border-primary/50" : "border-border",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-semibold text-foreground">
                      {plan.name}
                    </p>
                    <Badge variant={plan.highlighted ? "default" : "outline"} className="tabular-nums">
                      {formatInr(price)}/mo
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">{plan.tagline}</p>
                  <ul className="mt-3 space-y-1 text-xs text-text-secondary">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-status-good" aria-hidden="true" />
                      <span>
                        {plan.seats} seats · {plan.whatsappNumbers} WABA{plan.whatsappNumbers > 1 ? "s" : ""} ·{" "}
                        {plan.maxContacts.toLocaleString("en-IN")} contacts
                      </span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-status-good" aria-hidden="true" />
                      <span>
                        {plan.activeFlows === -1 ? "Unlimited" : plan.activeFlows} active flows ·{" "}
                        {plan.webhooks ? "Webhooks" : "No webhooks"} · {plan.mcp ? "MCP" : "No MCP"}
                      </span>
                    </li>
                  </ul>
                </div>

                {isAdmin ? (
                  <Button
                    size="sm"
                    variant={isCurrent ? "outline" : plan.highlighted ? "default" : "outline"}
                    disabled={busyAction !== null}
                    onClick={() => void handleCheckout(plan.id)}
                    className="mt-4 w-full"
                  >
                    {busyAction === `checkout:${plan.id}` ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : isCurrent ? (
                      `Renew ${plan.name}`
                    ) : (
                      `Choose ${plan.name}`
                    )}
                  </Button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Support Burnout Gating: Concierge Setup Card */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Headphones className="size-4 text-primary" aria-hidden="true" />
              <span>Need help with Meta setup or switching from another BSP?</span>
            </p>
            {sub?.concierge_setup_unlocked ? (
              <p className="text-xs text-text-secondary">
                1:1 Guided Meta Setup &amp; Zest Switch Concierge is unlocked for your workspace.
              </p>
            ) : (
              <p className="text-xs text-text-secondary">
                Starter &amp; monthly workspaces include full self-serve video walkthroughs and preflight checklists. Add 1:1 guided onboarding for{" "}
                <strong>{formatInr(CONCIERGE_SETUP_ADDON.amountInr)} + GST</strong> — or unlock it{" "}
                <strong>FREE</strong> by switching to Annual Growth, Business, or Agency.
              </p>
            )}
          </div>

          {sub?.concierge_setup_unlocked ? (
            <Link
              href="/settings/switch"
              className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>Open 1:1 Setup Guide</span>
            </Link>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/help"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Self-serve guides
              </Link>
              {isAdmin ? (
                <Button
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => void handleBookSetupAddon()}
                >
                  {busyAction === "addon:setup" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : null}
                  <span>Book {formatInr(CONCIERGE_SETUP_ADDON.amountInr)} Guided Setup</span>
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Zero-Lock-In Exit Controls */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <CreditCard className="size-4 text-primary" aria-hidden="true" />
          <span>Zero-Markup Billing &amp; Zero Lock-In Controls</span>
        </p>
        <p className="text-xs leading-relaxed text-text-secondary">{BILLING_TRANSPARENCY.metaCharges}</p>
        <p className="text-xs leading-relaxed text-text-secondary">{BILLING_TRANSPARENCY.taxesAndCancellation}</p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAdmin ? (
            <a
              href="/api/account/export?format=bundle"
              download
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Export All Data</span>
            </a>
          ) : null}
          {isAdmin ? (
            <a
              href="/api/account/export?format=contacts-csv"
              download
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
            >
              <span>Contacts CSV</span>
            </a>
          ) : null}
          {isOwner && sub?.razorpay_subscription_id && !sub.cancel_at_period_end ? (
            <Button
              variant="outline"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => void handleCancelSubscription()}
              className="gap-1.5 border-danger/30 text-danger hover:bg-danger/10"
            >
              {busyAction === "cancel" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <XCircle className="size-3.5" aria-hidden="true" />
              )}
              <span>Cancel Subscription</span>
            </Button>
          ) : null}
          <Link href="/calculator" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}>
            <span>TCO savings calculator</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
