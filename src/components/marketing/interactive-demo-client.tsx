"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCheck,
  Inbox,
  Kanban,
  Lock,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { EASING, SPRING, getStaggerDelay, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type SandboxTab = "inbox" | "pipeline" | "automations" | "overview";

interface SandboxMessage {
  id: string;
  sender: "customer" | "agent" | "note";
  text: string;
  time: string;
}

interface SandboxThread {
  id: string;
  contactName: string;
  phone: string;
  businessType: string;
  assignee: string;
  tags: string[];
  windowStatus: string;
  messages: SandboxMessage[];
}

interface SandboxDeal {
  id: string;
  title: string;
  contact: string;
  valueInr: number;
  owner: string;
  stage: "New Enquiry" | "Qualified" | "Follow-up" | "Negotiation" | "Converted";
}

interface SandboxRule {
  id: string;
  name: string;
  trigger: string;
  action: string;
  active: boolean;
  runs: number;
}

const INITIAL_THREADS: SandboxThread[] = [
  {
    id: "rohan",
    contactName: "Rohan Deshmukh",
    phone: "+91 98XXX XX119",
    businessType: "Real Estate Lead",
    assignee: "Ananya",
    tags: ["Whitefield", "3BHK"],
    windowStatus: "22h 40m left",
    messages: [
      {
        id: "m1",
        sender: "customer",
        text: "Hi, is the 3BHK east-facing sample flat open for viewing on Saturday?",
        time: "10:12 AM",
      },
      {
        id: "m2",
        sender: "note",
        text: "Internal note: Client prefers 11 AM slot with parking tour.",
        time: "10:14 AM",
      },
    ],
  },
  {
    id: "meera",
    contactName: "Meera Krishnan",
    phone: "+91 98XXX XX842",
    businessType: "Coaching Parent",
    assignee: "Vikram",
    tags: ["NEET 2027", "Evening Batch"],
    windowStatus: "18h 15m left",
    messages: [
      {
        id: "m3",
        sender: "customer",
        text: "Could you share the evening batch fee schedule and hostel facility note?",
        time: "09:40 AM",
      },
    ],
  },
  {
    id: "kiran",
    contactName: "Kiran Furniture Mart",
    phone: "+91 99XXX XX774",
    businessType: "B2B Retail Order",
    assignee: "Priya",
    tags: ["Hyderabad", "Bulk Quote"],
    windowStatus: "Expired (Template mode)",
    messages: [
      {
        id: "m4",
        sender: "customer",
        text: "Following up on our 50-chair bulk invoice.",
        time: "Yesterday",
      },
    ],
  },
];

const PIPELINE_STAGES: SandboxDeal["stage"][] = [
  "New Enquiry",
  "Qualified",
  "Follow-up",
  "Negotiation",
  "Converted",
];

const INITIAL_DEALS: SandboxDeal[] = [
  {
    id: "d1",
    title: "Whitefield 3BHK Flat",
    contact: "Rohan Deshmukh",
    valueInr: 1_45_00_000,
    owner: "Ananya",
    stage: "Qualified",
  },
  {
    id: "d2",
    title: "NEET Foundation Batch",
    contact: "Meera Krishnan",
    valueInr: 68_000,
    owner: "Vikram",
    stage: "Follow-up",
  },
  {
    id: "d3",
    title: "50 Office Chairs Quote",
    contact: "Kiran Furniture Mart",
    valueInr: 3_25_000,
    owner: "Priya",
    stage: "Negotiation",
  },
  {
    id: "d4",
    title: "Clinic Monthly Retainer",
    contact: "SmileCraft Dental",
    valueInr: 85_000,
    owner: "Ananya",
    stage: "New Enquiry",
  },
];

const INITIAL_RULES: SandboxRule[] = [
  {
    id: "r1",
    name: "Auto-assign property leads to Ananya",
    trigger: "Incoming message contains “3BHK” or “site visit”",
    action: "Assign owner Ananya + apply Whitefield tag",
    active: true,
    runs: 14,
  },
  {
    id: "r2",
    name: "Batch demo reminder template",
    trigger: "2 hours before scheduled demo tag",
    action: "Queue approved utility template demo_reminder_v2",
    active: true,
    runs: 9,
  },
  {
    id: "r3",
    name: "Evening off-hours acknowledgement",
    trigger: "Inbound enquiry outside 9 AM – 7 PM IST",
    action: "Send polite next-morning callback timing reply",
    active: false,
    runs: 0,
  },
];

export function InteractiveDemoClient() {
  const [tab, setTab] = useState<SandboxTab>("inbox");
  const [threads, setThreads] = useState<SandboxThread[]>(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>(INITIAL_THREADS[0].id);
  const [draftReply, setDraftReply] = useState("");
  const [replyMode, setReplyMode] = useState<"agent" | "note">("agent");
  const [deals, setDeals] = useState<SandboxDeal[]>(INITIAL_DEALS);
  const [rules, setRules] = useState<SandboxRule[]>(INITIAL_RULES);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId],
  );

  const resetDemo = () => {
    setThreads(INITIAL_THREADS);
    setActiveThreadId(INITIAL_THREADS[0].id);
    setDraftReply("");
    setReplyMode("agent");
    setDeals(INITIAL_DEALS);
    setRules(INITIAL_RULES);
  };

  const handleSendSimulated = () => {
    const trimmed = draftReply.trim();
    if (!trimmed) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: [
                ...t.messages,
                {
                  id: `sim-${Date.now()}`,
                  sender: replyMode,
                  text: trimmed,
                  time: "Just now",
                },
              ],
            }
          : t,
      ),
    );
    setDraftReply("");
  };

  const changeAssignee = (nextAssignee: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, assignee: nextAssignee } : t)),
    );
  };

  const shiftDealStage = (dealId: string, delta: -1 | 1) => {
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;
        const idx = PIPELINE_STAGES.indexOf(d.stage);
        const nextIdx = Math.max(0, Math.min(PIPELINE_STAGES.length - 1, idx + delta));
        return { ...d, stage: PIPELINE_STAGES[nextIdx] };
      }),
    );
  };

  const toggleRule = (ruleId: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, active: !r.active } : r)),
    );
  };

  const simulateRuleTrigger = (ruleId: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId && r.active ? { ...r, runs: r.runs + 1 } : r)),
    );
  };

  const reducedMotion = useReducedMotion();
  const pipelineTotal = deals.reduce((sum, d) => sum + d.valueInr, 0);
  const convertedTotal = deals
    .filter((d) => d.stage === "Converted")
    .reduce((sum, d) => sum + d.valueInr, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Sandbox Safety & Tour Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/25 bg-primary-soft/50 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                Zest Product Tour
              </h1>
              <Badge variant="outline">Workspace Preview</Badge>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-text-secondary">
              Explore inbox routing, pipeline updates, and follow-up rules directly in your
              browser without connecting a phone number first.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={resetDemo} className="gap-1.5">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
          <Link href="/signup" className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
            <span>Get started</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Demo Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Interactive demo views"
        className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {(
          [
            { id: "inbox", label: "Shared Inbox", icon: Inbox },
            { id: "pipeline", label: "Sales Pipeline", icon: Kanban },
            { id: "automations", label: "Automations", icon: Zap },
            { id: "overview", label: "Sample Analytics", icon: BarChart3 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "relative inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none",
                active
                  ? "border-primary text-primary-foreground"
                  : "border-border bg-surface text-text-secondary hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId={reducedMotion ? undefined : "demo-tab-pill"}
                  transition={SPRING.snappy}
                  className="absolute inset-0 rounded-[7px] bg-primary"
                />
              ) : null}
              <Icon className="relative z-10 size-3.5" aria-hidden="true" />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Sandbox View */}
      <div className="mt-6">
        <AnimatePresence mode="wait">
          {tab === "inbox" ? (
            <motion.div
              key="demo-inbox"
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
              className="grid overflow-hidden rounded-2xl border border-border bg-surface shadow-soft-1 lg:grid-cols-[260px_1fr_250px]"
            >
            {/* Thread List */}
            <div className="divide-y divide-border border-b border-border lg:border-r lg:border-b-0">
              {threads.map((t) => {
                const selected = t.id === activeThread.id;
                const lastMsg = t.messages[t.messages.length - 1];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={cn(
                      "w-full p-4 text-left transition-colors",
                      selected ? "bg-primary-soft/65" : "hover:bg-surface-muted/60",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {t.contactName}
                      </span>
                      <span className="text-[11px] text-text-tertiary">{t.assignee}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-text-secondary">{lastMsg?.text}</p>
                    <span className="mt-2 inline-block rounded bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-text-secondary">
                      {t.businessType}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Conversation Panel */}
            <div className="flex min-h-[440px] flex-col justify-between bg-background/40">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{activeThread.contactName}</p>
                  <p className="font-mono text-xs text-text-tertiary">{activeThread.phone}</p>
                </div>
                <Badge
                  variant={activeThread.windowStatus.includes("Expired") ? "warning" : "success"}
                >
                  {activeThread.windowStatus}
                </Badge>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {activeThread.messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: EASING.emphasizedOut }}
                    className={cn(
                      "max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm",
                      msg.sender === "customer"
                        ? "bg-surface-muted text-foreground"
                        : msg.sender === "note"
                          ? "border border-warning/35 bg-warning/10 text-foreground"
                          : "ml-auto bg-primary-soft text-foreground",
                    )}
                  >
                    {msg.sender === "note" ? (
                      <p className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-status-warning">
                        <Lock className="size-3" aria-hidden="true" />
                        <span>Private team note</span>
                      </p>
                    ) : null}
                    <p className="text-xs leading-relaxed sm:text-sm">{msg.text}</p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-text-tertiary">
                      <span>{msg.time}</span>
                      {msg.sender === "agent" ? (
                        <CheckCheck className="size-3 text-status-good" aria-hidden="true" />
                      ) : null}
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="border-t border-border bg-surface p-3.5">
                <div className="mb-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReplyMode("agent")}
                    className={cn(
                      "rounded px-2.5 py-1 text-xs font-medium",
                      replyMode === "agent"
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-muted text-text-secondary",
                    )}
                  >
                    Simulate reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyMode("note")}
                    className={cn(
                      "rounded px-2.5 py-1 text-xs font-medium",
                      replyMode === "note"
                        ? "bg-warning text-white"
                        : "bg-surface-muted text-text-secondary",
                    )}
                  >
                    Internal note
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSendSimulated();
                    }}
                    placeholder={
                      replyMode === "note"
                        ? "Add private note visible only to team..."
                        : "Write a reply..."
                    }
                    className="h-10 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
                  />
                  <Button type="button" onClick={handleSendSimulated} className="h-10 gap-1.5 px-4">
                    <Send className="size-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Right Contact Details */}
            <div className="border-t border-border bg-surface p-4 lg:border-t-0 lg:border-l">
              <p className="text-xs font-semibold tracking-wider text-text-tertiary uppercase">
                Contact &amp; Assignment
              </p>

              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label htmlFor="demo-assignee" className="block font-medium text-text-secondary">
                    Assigned salesperson
                  </label>
                  <select
                    id="demo-assignee"
                    value={activeThread.assignee}
                    onChange={(e) => changeAssignee(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                  >
                    <option value="Ananya">Ananya</option>
                    <option value="Vikram">Vikram</option>
                    <option value="Priya">Priya</option>
                    <option value="Unassigned">Unassigned</option>
                  </select>
                </div>

                <div>
                  <p className="font-medium text-text-secondary">Tags</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {activeThread.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-background p-3 text-[11px] text-text-secondary">
                  <ShieldAlert className="mb-1 size-3.5 text-primary" aria-hidden="true" />
                  Changes stay inside this browser session so you can test team workflows safely.
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {tab === "pipeline" ? (
          <motion.div
            key="demo-pipeline"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
            className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5"
          >
            {PIPELINE_STAGES.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage === stage);
              const stageValue = stageDeals.reduce((sum, d) => sum + d.valueInr, 0);

              return (
                <div
                  key={stage}
                  className={cn(
                    "flex min-w-[220px] flex-col rounded-xl border p-3.5",
                    stage === "Converted"
                      ? "border-status-good/30 bg-status-good/5"
                      : "border-border bg-surface",
                  )}
                >
                  <div className="border-b border-border pb-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span>{stage}</span>
                      <span className="tabular-nums">{stageDeals.length}</span>
                    </div>
                    <p className="mt-1 font-mono text-xs font-semibold text-primary tabular-nums">
                      <NumberTicker
                        value={stageValue}
                        duration={0.45}
                        format={(n) => `₹${Math.round(n).toLocaleString("en-IN")}`}
                      />
                    </p>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {stageDeals.map((deal) => (
                      <motion.div
                        key={deal.id}
                        layoutId={reducedMotion ? undefined : `demo-deal-${deal.id}`}
                        transition={SPRING.snappy}
                        className="rounded-lg border border-border bg-background p-3 shadow-soft-1"
                      >
                        <p className="text-xs font-semibold text-foreground">{deal.title}</p>
                        <p className="mt-0.5 text-[11px] text-text-secondary">{deal.contact}</p>
                        <p className="mt-2 font-mono text-xs font-semibold text-foreground tabular-nums">
                          ₹{deal.valueInr.toLocaleString("en-IN")}
                        </p>
                        <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={deal.stage === PIPELINE_STAGES[0]}
                            onClick={() => shiftDealStage(deal.id, -1)}
                            aria-label={`Move ${deal.title} to previous stage`}
                          >
                            <ArrowLeft className="size-3.5" aria-hidden="true" />
                          </Button>
                          <span className="text-[10px] text-text-tertiary">{deal.owner}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={deal.stage === PIPELINE_STAGES[PIPELINE_STAGES.length - 1]}
                            onClick={() => shiftDealStage(deal.id, 1)}
                            aria-label={`Move ${deal.title} to next stage`}
                          >
                            <ArrowRight className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              );
            })}
          </motion.div>
        ) : null}

        {tab === "automations" ? (
          <motion.div
            key="demo-automations"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
            className="grid gap-4 md:grid-cols-3"
          >
            {rules.map((rule, ruleIdx) => (
              <motion.div
                key={rule.id}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: getStaggerDelay(ruleIdx, reducedMotion) }}
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={rule.active ? "success" : "outline"}>
                      {rule.active ? "Active" : "Paused"}
                    </Badge>
                    <span className="font-mono text-xs text-text-secondary tabular-nums">
                      <NumberTicker value={rule.runs} duration={0.35} /> runs
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-foreground">{rule.name}</h2>
                  <p className="mt-2 text-xs text-text-secondary">
                    <span className="font-medium text-foreground">When:</span> {rule.trigger}
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    <span className="font-medium text-foreground">Then:</span> {rule.action}
                  </p>
                </div>

                <div className="mt-5 flex gap-2 border-t border-border pt-4">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toggleRule(rule.id)}
                    className="flex-1 text-xs"
                  >
                    {rule.active ? "Pause rule" : "Enable rule"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!rule.active}
                    onClick={() => simulateRuleTrigger(rule.id)}
                    className="flex-1 text-xs"
                  >
                    Run rule
                  </Button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        ) : null}

        {tab === "overview" ? (
          <motion.div
            key="demo-overview"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              {
                label: "Sample Contacts",
                value: <NumberTicker value={threads.length} fromZero duration={0.5} />,
                note: "Fictional workspace records",
              },
              {
                label: "Active Pipeline Value",
                value: (
                  <NumberTicker
                    value={pipelineTotal}
                    fromZero
                    duration={0.6}
                    format={(n) => `₹${Math.round(n).toLocaleString("en-IN")}`}
                  />
                ),
                note: "Updates live as you move cards",
              },
              {
                label: "Converted Customer Value",
                value: (
                  <NumberTicker
                    value={convertedTotal}
                    fromZero
                    duration={0.6}
                    format={(n) => `₹${Math.round(n).toLocaleString("en-IN")}`}
                  />
                ),
                note: "Deals moved to Converted",
              },
              {
                label: "Active Automations",
                value: (
                  <>
                    <NumberTicker value={rules.filter((r) => r.active).length} duration={0.4} />
                    {` / ${rules.length}`}
                  </>
                ),
                note: "Toggleable inside Automations tab",
              },
            ].map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: getStaggerDelay(idx, reducedMotion) }}
                className="rounded-2xl border border-border bg-surface p-5"
              >
                <p className="text-xs font-medium text-text-secondary">{kpi.label}</p>
                <p className="mt-2 font-display text-2xl font-semibold text-foreground tabular-nums">
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-text-tertiary">{kpi.note}</p>
              </motion.div>
            ))}
          </motion.div>
        ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
