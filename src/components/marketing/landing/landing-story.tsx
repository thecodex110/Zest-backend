"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";

import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    step: "1",
    title: "A customer sends a message.",
    detail: "Rohan asks about a Saturday property walkthrough on your WhatsApp Business number.",
    status: "New enquiry",
    owner: "Waiting for team",
    bubble: "Hi, is Saturday 11 AM open for a walkthrough?",
  },
  {
    step: "2",
    title: "The right team member receives it.",
    detail: "Zest puts the chat in your shared inbox and assigns it to Ananya, who handles weekend visits.",
    status: "Assigned",
    owner: "Ananya Sharma",
    bubble: "Team note: Assigned to Ananya for East Bengaluru.",
  },
  {
    step: "3",
    title: "Customer information is organized.",
    detail: "Rohan's phone, area interest, and preferred day are saved right beside the conversation.",
    status: "Details saved",
    owner: "Ananya Sharma",
    bubble: "Saved: 3BHK · East Park · Prefers Saturday morning",
  },
  {
    step: "4",
    title: "The team tracks the sale.",
    detail: "The enquiry moves onto your sales board so managers can see what is active at a glance.",
    status: "Visit scheduled",
    owner: "Ananya Sharma",
    bubble: "Sales board updated: New enquiry → Visit scheduled",
  },
  {
    step: "5",
    title: "A follow-up is prepared.",
    detail: "A gentle reminder is scheduled so directions are shared on time before the visit.",
    status: "Reminder set",
    owner: "Ananya Sharma",
    bubble: "Reminder prepared: Send gate directions Friday 6 PM",
  },
  {
    step: "6",
    title: "The team can continue helping the customer.",
    detail: "Anyone on the team can pick up where Ananya left off with the full story visible.",
    status: "Ready anytime",
    owner: "Shared team view",
    bubble: "Full history stays together for every future message.",
  },
] as const;

export function LandingStory() {
  const reducedMotion = useReducedMotion();
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || reducedMotion) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % STEPS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [playing, inView, reducedMotion]);

  const active = STEPS[stepIdx];
  const progressPct = ((stepIdx + 1) / STEPS.length) * 100;

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-xs font-semibold text-[#62666D]">
            How it works
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            Follow one customer from first message to steady follow-up.
          </h2>
        </div>

        {/* Play / Pause / Replay controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause journey animation" : "Play journey animation"}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DADCE0] bg-white px-4 text-xs font-semibold text-[#17181A] hover:bg-[#E4E7EB]/60"
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            <span>{playing ? "Pause" : "Play"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStepIdx(0);
              setPlaying(true);
            }}
            aria-label="Replay journey from step 1"
            className="inline-flex size-10 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#17181A] hover:bg-[#E4E7EB]/60"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-[#E4E7EB]">
        <motion.div
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: EASING.emphasizedOut }}
          className="h-full rounded-full bg-[#FFD426]"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Step selector list */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {STEPS.map((s, idx) => {
            const isActive = idx === stepIdx;
            const isPast = idx < stepIdx;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  setStepIdx(idx);
                  setPlaying(false);
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                  isActive
                    ? "border-[#17181A] bg-white shadow-soft-1"
                    : "border-transparent bg-transparent hover:bg-white/70",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    isActive
                      ? "bg-[#FFD426] text-[#17181A]"
                      : isPast
                        ? "bg-[#17181A] text-white"
                        : "bg-[#E4E7EB] text-[#62666D]",
                  )}
                >
                  {isPast ? <Check className="size-3.5" /> : s.step}
                </span>
                <span
                  className={cn(
                    "text-sm font-semibold",
                    isActive ? "text-[#17181A]" : "text-[#62666D]",
                  )}
                >
                  {s.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Animated customer state card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.step}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASING.emphasizedOut }}
              className="space-y-5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#62666D]">Step {active.step} of 6</span>
                <span className="rounded-full bg-[#FFF5CC] px-3 py-1 font-semibold text-[#17181A]">
                  {active.status}
                </span>
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold text-[#17181A]">{active.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#62666D]">{active.detail}</p>
              </div>

              <div className="rounded-2xl border border-[#E4E7EB] bg-[#F4F5F6] p-4">
                <div className="flex items-center gap-2.5 border-b border-[#DADCE0] pb-3">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#17181A] text-xs font-bold text-white">
                    RK
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#17181A]">Rohan Kulkarni (Example)</p>
                    <p className="text-[11px] text-[#62666D]">Owner: {active.owner}</p>
                  </div>
                </div>
                <p className="mt-3 rounded-xl bg-white p-3 text-sm text-[#17181A] shadow-soft-1">
                  {active.bubble}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          <p className="mt-6 text-[11px] text-[#62666D]">
            Interactive preview using fictional customer data. No real messages are sent.
          </p>
        </div>
      </div>
    </section>
  );
}
