"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  MessageCircle,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { PlaybookPicker } from "@/components/playbooks/playbook-picker";
import { useAuth } from "@/hooks/use-auth";
import { BRAND } from "@/lib/brand";
import type { PlaybookSlug } from "@/lib/playbooks/definitions";
import { cn } from "@/lib/utils";

const INDUSTRIES: Array<{ label: string; slug: PlaybookSlug }> = [
  { label: "Real Estate Agency", slug: "real-estate-closer" },
  { label: "Coaching Institute", slug: "coaching-admissions" },
  { label: "Digital Marketing Agency", slug: "interior-b2b-closer" },
  { label: "Interior Design / High-Ticket B2B", slug: "interior-b2b-closer" },
  { label: "Other", slug: "real-estate-closer" },
];

const TEAM_SIZES = ["Just Me", "2–5", "6–15", "15+"] as const;

export default function OnboardingPage() {
  const { profile, account, accountStatus, canEditSettings, canManageMembers } = useAuth();
  const [industry, setIndustry] = useState(INDUSTRIES[0].label);
  const [teamSize, setTeamSize] = useState<(typeof TEAM_SIZES)[number]>("2–5");
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [sandboxActive, setSandboxActive] = useState(false);

  const matchedSlug =
    INDUSTRIES.find((i) => i.label === industry)?.slug ?? "real-estate-closer";

  async function handleLaunchSandbox() {
    setSeeding(true);
    try {
      const res = await fetch("/api/onboarding/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbookSlug: matchedSlug }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not launch sandbox");
        return;
      }
      setSandboxActive(true);
      toast.success(`Seeded ${data.contactsSeeded} sample leads & ${data.dealsSeeded} deals!`);
    } finally {
      setSeeding(false);
    }
  }

  async function handleClearSandbox() {
    setClearing(true);
    try {
      const res = await fetch("/api/onboarding/sandbox", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not clear sandbox data");
        return;
      }
      setSandboxActive(false);
      toast.success("Sandbox sample data wiped cleanly. You're ready to go live!");
    } finally {
      setClearing(false);
    }
  }

  const steps = [
    {
      id: "account",
      step: "01",
      title: "Verify account & workspace database",
      description:
        accountStatus === "ready"
          ? `Connected to ${account?.name ?? "your workspace"} cleanly.`
          : "Confirm your profile and workspace role are loaded cleanly.",
      done: accountStatus === "ready",
      href: "/settings",
      cta: "Review profile",
      icon: Database,
    },
    {
      id: "whatsapp",
      step: "02",
      title: "Connect Meta WhatsApp Cloud API",
      description: canEditSettings
        ? "Enter your Phone Number ID, WABA ID, and verify webhook health inside Settings."
        : "Ask an account Admin or Owner to configure the WhatsApp Business connection.",
      done: false,
      href: "/settings?tab=whatsapp",
      cta: "Configure WhatsApp",
      icon: MessageCircle,
    },
    {
      id: "team",
      step: "03",
      title: "Invite sales & support teammates",
      description: canManageMembers
        ? "Generate scoped invite links with Owner, Admin, Agent, or Viewer roles."
        : "Team invites are managed by workspace Admins and Owners.",
      done: false,
      href: "/settings?tab=members",
      cta: "Invite team",
      icon: Users,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <Badge variant="default" className="mb-3 gap-1.5">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            <span>Guided {BRAND.name} Workspace Setup</span>
          </Badge>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
            Experience full CRM pipelines, tags, and the Oct-2026 Cost Guard in under 15 minutes —
            even before Meta Business Verification finishes.
          </p>
        </div>

        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
        >
          <span>Skip to dashboard</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Step 1: ICP Qualification & Instant Sandbox */}
      <section className="rounded-2xl border border-border bg-surface p-6 space-y-5">
        <div>
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Step 1 · Tailor Your Workspace
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-foreground">
            Tell us about your team &amp; launch an instant sandbox
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground">Industry</p>
            <div className="flex flex-wrap gap-2">
              {INDUSTRIES.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setIndustry(item.label)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    industry === item.label
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-text-secondary hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground">Team Size</p>
            <div className="flex flex-wrap gap-2">
              {TEAM_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTeamSize(sz)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    teamSize === sz
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-text-secondary hover:text-foreground",
                  )}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        {teamSize === "Just Me" && (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs leading-relaxed text-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <p>
              Honest heads-up: Zest shines brightest for <strong>2+ sales/counselling reps</strong> or
              active broadcast &amp; API users. Solo businesses with light chat volume may find the
              free WhatsApp Business App simpler — you&apos;re still welcome to test our Cost Guard!
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            onClick={() => void handleLaunchSandbox()}
            disabled={seeding || clearing}
            className="gap-1.5"
          >
            {seeding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" aria-hidden="true" />
            )}
            <span>Launch Instant Sandbox (5 leads + 3 deals)</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => void handleClearSandbox()}
            disabled={clearing || seeding}
            className="gap-1.5"
          >
            {clearing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            <span>Clear Sandbox Data &amp; Go Live</span>
          </Button>
          <Link
            href="/demo"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <PlayCircle className="size-4" aria-hidden="true" />
            <span>Open public tour</span>
          </Link>
        </div>

        {sandboxActive && (
          <p className="text-xs font-medium text-status-good">
            Sandbox active — open Leads &amp; Pipeline or Contacts to explore your industry sample data!
          </p>
        )}
      </section>

      {/* Step 2: 1-Click Vertical Playbooks */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Step 2 · Install Your Industry Playbook
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-foreground">
            Pre-built pipeline stages, tags &amp; single-bubble quick replies
          </h2>
        </div>
        <PlaybookPicker />
      </section>

      {/* Remaining Go-Live Checklist */}
      <div className="space-y-3">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.id}
              className={cn(
                "flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center",
                s.done ? "border-status-good/30 bg-status-good/5" : "border-border bg-surface",
              )}
            >
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                    s.done ? "bg-status-good text-white" : "bg-primary-soft text-primary",
                  )}
                >
                  {s.done ? (
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                  ) : (
                    <Icon className="size-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">{s.step}</span>
                    <h2 className="text-sm font-semibold text-foreground">{s.title}</h2>
                  </div>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-text-secondary">
                    {s.description}
                  </p>
                </div>
              </div>

              <Link
                href={s.href}
                className={cn(
                  buttonVariants({ variant: s.done ? "outline" : "default", size: "sm" }),
                  "min-h-[40px] shrink-0 justify-center gap-1.5",
                )}
              >
                <span>{s.cta}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
