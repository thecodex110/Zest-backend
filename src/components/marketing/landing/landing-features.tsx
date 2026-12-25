"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Check,
  Clock,
  Kanban,
  Megaphone,
  MessageSquare,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const PROBLEMS = [
  {
    problem: "Customer messages get missed.",
    fix: "Every chat lands in one shared team inbox so nothing sits unread on a single phone.",
  },
  {
    problem: "Important details are scattered across phones and spreadsheets.",
    fix: "Customer details, notes, and past messages stay saved side by side.",
  },
  {
    problem: "Follow-ups are forgotten.",
    fix: "Reminders and automatic tasks surface conversations that need attention today.",
  },
  {
    problem: "Team members don't know who should reply.",
    fix: "Assign each chat to one clear owner and share private notes before replying.",
  },
  {
    problem: "Business owners struggle to track sales.",
    fix: "Move enquiries through clear stages from new question to completed sale.",
  },
] as const;

export function LandingFeaturesGrid() {
  const reducedMotion = useReducedMotion();
  const [selectedProblem, setSelectedProblem] = useState(0);
  const [draftInserted, setDraftInserted] = useState(false);
  const [activeStage, setActiveStage] = useState<"New" | "Follow-up" | "Done">("Follow-up");

  return (
    <>
      {/* Problem Section */}
      <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-semibold text-[#62666D]">The everyday reality</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
              Running your business shouldn&apos;t mean managing everything manually.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#62666D]">
              Click any familiar problem to see how Zest keeps your team organized without changing
              how your customers message you.
            </p>
          </div>

          <div className="divide-y divide-[#DADCE0] overflow-hidden rounded-2xl border border-[#DADCE0] bg-white">
            {PROBLEMS.map((item, idx) => {
              const active = selectedProblem === idx;
              return (
                <button
                  key={item.problem}
                  type="button"
                  onClick={() => setSelectedProblem(idx)}
                  className={cn(
                    "flex w-full items-start gap-4 px-5 py-5 text-left transition-colors sm:px-6",
                    active ? "bg-[#FFF5CC]/65" : "hover:bg-[#F4F5F6]",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      active
                        ? "bg-[#FFD426] text-[#17181A]"
                        : "bg-[#E4E7EB] text-[#62666D]",
                    )}
                  >
                    {active ? <Check className="size-3.5" /> : idx + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#17181A] sm:text-base">
                      {item.problem}
                    </p>
                    {active ? (
                      <motion.p
                        initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
                        className="text-sm leading-relaxed text-[#62666D]"
                      >
                        {item.fix}
                      </motion.p>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Outcome-focused Bento / Editorial Features */}
      <section className="border-y border-[#DADCE0] bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
              Built for daily work
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
              Everything your team needs to reply clearly and close smoothly.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-12">
            {/* 1. Messages (wide) */}
            <article
              id="messages"
              className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-[#F4F5F6] p-6 sm:p-8 lg:col-span-7"
            >
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#FFD426] text-[#17181A]">
                  <MessageSquare className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold text-[#17181A]">
                  All your messages. One place.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#62666D]">
                  Manage customer conversations without switching between multiple phones. Assign
                  each chat, keep private notes, and spot waiting replies right away.
                </p>
              </div>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DADCE0] bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#17181A]">
                    <span>Priya Nair</span>
                    <span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[10px]">Open</span>
                  </div>
                  <p className="mt-1 text-[#62666D]">“Can we shift our demo to tomorrow?”</p>
                </div>
                <div className="rounded-xl border border-[#DADCE0] bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#17181A]">
                    <span>Arjun Rao</span>
                    <span className="rounded-full bg-[#E4E7EB] px-2 py-0.5 text-[10px]">Assigned</span>
                  </div>
                  <p className="mt-1 text-[#62666D]">Private note: Asked for brochure PDF</p>
                </div>
              </div>
            </article>

            {/* 2. Customers */}
            <article
              id="customers"
              className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-[#17181A] p-6 text-white sm:p-8 lg:col-span-5"
            >
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white/10 text-[#FFD426]">
                  <Users className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold">Know every customer.</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B8BCC4]">
                  Keep customer information and previous conversations together so nobody has to
                  repeat themselves.
                </p>
              </div>
              <div className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4 text-xs">
                <p className="font-semibold text-white">Rohan Kulkarni · Example</p>
                <p className="mt-1 text-[#B8BCC4]">Interested in 3BHK · Prefers Saturday morning</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#FFD426] px-2 py-0.5 text-[10px] font-bold text-[#17181A]">
                    Site visit
                  </span>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">Returning</span>
                </div>
              </div>
            </article>

            {/* 3. Sales (interactive stage switch) */}
            <article
              id="sales"
              className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8 lg:col-span-5"
            >
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#E4E7EB] text-[#17181A]">
                  <Kanban className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold text-[#17181A]">
                  Stay on top of every sale.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#62666D]">
                  See which customers are interested, who needs a follow-up and which sales are
                  complete.
                </p>
              </div>
              <div className="mt-6 space-y-3">
                <div className="flex gap-1.5 rounded-full bg-[#F4F5F6] p-1">
                  {(["New", "Follow-up", "Done"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setActiveStage(st)}
                      className={cn(
                        "flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors",
                        activeStage === st
                          ? "bg-[#FFD426] text-[#17181A]"
                          : "text-[#62666D] hover:text-[#17181A]",
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl border border-[#E4E7EB] bg-[#F4F5F6] p-3 text-xs text-[#17181A]">
                  <strong>Crestline Walkthrough</strong> — moved to{" "}
                  <span className="font-semibold underline">{activeStage}</span>
                </div>
              </div>
            </article>

            {/* 4. Never forget a follow-up */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-[#FFF5CC]/65 p-6 sm:p-8 lg:col-span-7">
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#17181A] text-[#FFD426]">
                  <Clock className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold text-[#17181A]">
                  Never forget a follow-up.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#62666D]">
                  Prepare reminders and automate repetitive tasks so quiet enquiries are flagged
                  before customers move on.
                </p>
              </div>
              <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-xl border border-[#F2C313] bg-white p-3.5 text-xs">
                  <AlertCircle className="size-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span className="text-[#17181A]">Waiting for reply over 30 min</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#F2C313] bg-white p-3.5 text-xs">
                  <Zap className="size-4 shrink-0 text-[#17181A]" aria-hidden="true" />
                  <span className="text-[#17181A]">Follow-up reminder ready for Fri 6 PM</span>
                </div>
              </div>
            </article>

            {/* 5. Campaigns */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-[#F4F5F6] p-6 sm:p-8 lg:col-span-6">
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white text-[#17181A] ring-1 ring-[#DADCE0]">
                  <Megaphone className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold text-[#17181A]">
                  Reach more customers.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#62666D]">
                  Send relevant updates to customers who have agreed to receive them, with an
                  estimated WhatsApp cost shown before you send.
                </p>
              </div>
              <div className="mt-5 rounded-xl border border-[#DADCE0] bg-white p-3.5 text-xs text-[#62666D]">
                <span className="font-semibold text-[#17181A]">Weekend batch reminder</span> · Only
                opted-in customers selected · Cost preview ready
              </div>
            </article>

            {/* 6. AI assistant */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8 lg:col-span-6">
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#FFD426] text-[#17181A]">
                  <Sparkles className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl font-bold text-[#17181A]">
                  Get help with replies.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#62666D]">
                  Use optional AI assistance to prepare helpful responses that your team can review
                  and edit before sending.
                </p>
              </div>
              <div className="mt-5 space-y-2 rounded-xl border border-[#DADCE0] bg-[#F4F5F6] p-3.5 text-xs">
                <p className="text-[#17181A]">
                  “Hi Meera, the evening batch starts Monday at 6 PM. Would you like the schedule?”
                </p>
                <button
                  type="button"
                  onClick={() => setDraftInserted((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#17181A] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2B2D31]"
                >
                  {draftInserted ? (
                    <>
                      <Check className="size-3 text-[#FFD426]" />
                      <span>Added to reply box (demo)</span>
                    </>
                  ) : (
                    <span>Use suggested draft</span>
                  )}
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}
