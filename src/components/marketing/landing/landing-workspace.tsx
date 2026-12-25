"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Kanban,
  Megaphone,
  MessageSquare,
  Pause,
  Play,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TABS = [
  {
    id: "messages",
    label: "Messages",
    icon: MessageSquare,
    benefit: "Reply together without sharing one phone.",
    lines: [
      { label: "Rohan Kulkarni", meta: "Waiting · 2m ago", note: "Asked for Saturday visit slot" },
      { label: "Meera Krishnan", meta: "Assigned · Ananya", note: "Confirmed evening batch timings" },
      { label: "Karan Mehta", meta: "Replied · 18m ago", note: "Quote shared for office renovation" },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    benefit: "See every detail and past chat on one screen.",
    lines: [
      { label: "Contact details", meta: "Phone & city", note: "Saved automatically beside chat" },
      { label: "Tags & notes", meta: "Private to team", note: "Prefers weekend morning calls" },
      { label: "Past conversations", meta: "Full history", note: "Always ready for repeat enquiries" },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    icon: Kanban,
    benefit: "Know which enquiries are moving forward today.",
    lines: [
      { label: "New enquiries", meta: "8 open", note: "Sorted clearly by owner and date" },
      { label: "Follow-up due", meta: "5 active", note: "Highlight quiet buyers early" },
      { label: "Completed", meta: "3 this week", note: "Track totals without spreadsheets" },
    ],
  },
  {
    id: "tasks",
    label: "Automatic tasks",
    icon: Zap,
    benefit: "Handle routine handoffs and reminders automatically.",
    lines: [
      { label: "When a chat arrives", meta: "Instant", note: "Add the right tag and owner" },
      { label: "If nobody replies", meta: "30 min", note: "Remind the team clearly" },
      { label: "Before an appointment", meta: "1 day prior", note: "Prepare follow-up message" },
    ],
  },
  {
    id: "campaigns",
    label: "Campaigns",
    icon: Megaphone,
    benefit: "Message opted-in customers with clear cost estimates.",
    lines: [
      { label: "Audience", meta: "Opted-in only", note: "Choose groups by interest tag" },
      { label: "Approved template", meta: "Checked", note: "Warnings before high-cost wording" },
      { label: "Estimated cost", meta: "Shown first", note: "Direct Meta rates + 18% GST" },
    ],
  },
  {
    id: "assistant",
    label: "AI assistant",
    icon: Sparkles,
    benefit: "Prepare helpful drafts your team reviews first.",
    lines: [
      { label: "Suggested reply", meta: "Optional", note: "Uses your own approved FAQ notes" },
      { label: "Human review", meta: "Always on", note: "Edit or approve before sending" },
      { label: "Your AI account", meta: "Zero markup", note: "Turn off anytime with one switch" },
    ],
  },
] as const;

export function LandingWorkspace() {
  const reducedMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !inView || reducedMotion) return;
    const id = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % TABS.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [paused, inView, reducedMotion]);

  const active = TABS[activeIdx];

  return (
    <section
      id="tour"
      ref={ref}
      className="border-y border-[#DADCE0] bg-[#17181A] py-20 text-white sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#FFD426]">
              Interactive tour
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] sm:text-5xl">
              See what your day looks like with Zest.
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume automatic tour rotation" : "Pause automatic tour rotation"}
            className="inline-flex h-10 w-fit items-center gap-1.5 rounded-full border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/10"
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            <span>{paused ? "Resume rotation" : "Pause rotation"}</span>
          </button>
        </div>

        {/* Manual tabs */}
        <div
          role="tablist"
          aria-label="Product tour views"
          className="mt-10 flex flex-wrap gap-2"
        >
          {TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = idx === activeIdx;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setActiveIdx(idx);
                  setPaused(true);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors",
                  selected
                    ? "bg-[#FFD426] text-[#17181A]"
                    : "border border-white/15 bg-white/5 text-[#E4E7EB] hover:bg-white/10",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Clean single-view panel — zero nested scrollbars */}
        <div className="mt-6 rounded-2xl border border-white/15 bg-white p-6 text-[#17181A] sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              role="tabpanel"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASING.emphasizedOut }}
            >
              <p className="text-xs font-semibold text-[#62666D]">{active.label}</p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#17181A] sm:text-3xl">
                {active.benefit}
              </h3>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {active.lines.map((line) => (
                  <div
                    key={line.label}
                    className="rounded-xl border border-[#DADCE0] bg-[#F4F5F6] p-4"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#17181A]">{line.label}</span>
                      <span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[10px] font-semibold text-[#17181A]">
                        {line.meta}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#62666D]">{line.note}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
