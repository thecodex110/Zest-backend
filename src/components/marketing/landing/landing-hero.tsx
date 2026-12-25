"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, CalendarClock, CheckCircle2, MessageSquare, User } from "lucide-react";

import { useLandingSession } from "@/hooks/use-landing-session";
import { resolveLandingAuthCta } from "@/lib/landing/helpers";
import { EASING, useReducedMotion } from "@/lib/motion";

const DEMO_CHATS = [
  {
    name: "Rohan Kulkarni",
    topic: "Site visit enquiry · 3BHK",
    time: "2m ago",
    unread: true,
    assignee: "Ananya",
  },
  {
    name: "Meera Krishnan",
    topic: "Evening batch timings",
    time: "9m ago",
    unread: true,
    assignee: "Unassigned",
  },
  {
    name: "Suresh Iyer",
    topic: "Saturday 10:30 AM slot",
    time: "24m ago",
    unread: false,
    assignee: "Rahul",
  },
] as const;

const DEMO_SALES = [
  { label: "New enquiries", count: 8, width: "100%", bar: "bg-[#E4E7EB]" },
  { label: "Follow-up scheduled", count: 5, width: "68%", bar: "bg-[#FFD426]" },
  { label: "Completed this week", count: 3, width: "42%", bar: "bg-[#17181A]" },
] as const;

export function LandingHero() {
  const reducedMotion = useReducedMotion();
  const { isAuthenticated } = useLandingSession();
  const cta = resolveLandingAuthCta(isAuthenticated);

  return (
    <section className="relative overflow-hidden border-b border-[#DADCE0] bg-[linear-gradient(180deg,#FFFFFF_0%,#F4F5F6_100%)] pt-14 pb-16 sm:pt-20 sm:pb-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        {/* Centered editorial headline */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASING.emphasizedOut }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#DADCE0] bg-white px-3.5 py-1 text-xs font-medium text-[#62666D]">
            <span className="size-2 rounded-full bg-[#FFD426]" aria-hidden="true" />
            <span>Simple WhatsApp workspace for sales teams</span>
          </span>

          <h1 className="mt-6 font-display text-4xl font-bold tracking-[-0.045em] text-[#17181A] sm:text-6xl lg:text-[4.25rem]">
            More customers.{" "}
            <span className="inline-block rounded-xl bg-[#FFD426] px-3 py-0.5 text-[#17181A]">
              Less busywork.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#62666D] sm:text-lg">
            Manage WhatsApp messages, organize customers, track sales and follow up automatically
            — all from one simple workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={cta.primaryHref}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#FFD426] px-7 text-sm font-semibold text-[#17181A] transition-colors hover:bg-[#F2C313] focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              <span>{isAuthenticated ? "Open dashboard" : "Get started"}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-12 items-center rounded-full border border-[#DADCE0] bg-white px-7 text-sm font-semibold text-[#17181A] transition-colors hover:bg-[#E4E7EB]/60 focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              See how it works
            </a>
          </div>
        </motion.div>

        {/* Realistic fictional workspace preview */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12, ease: EASING.emphasizedOut }}
          className="mx-auto mt-14 max-w-[1120px] rounded-[24px] border border-[#DADCE0] bg-[#E4E7EB]/70 p-2 shadow-[0_28px_64px_-24px_rgba(23,24,26,0.18)] sm:p-3"
        >
          <div className="overflow-hidden rounded-[18px] border border-[#DADCE0] bg-white">
            {/* Clean browser-style top bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EB] bg-[#F4F5F6] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#DADCE0]" aria-hidden="true" />
                <span className="size-2.5 rounded-full bg-[#DADCE0]" aria-hidden="true" />
                <span className="size-2.5 rounded-full bg-[#DADCE0]" aria-hidden="true" />
                <span className="ml-2 text-xs font-semibold text-[#17181A]">Zest workspace</span>
              </div>
              <span className="rounded-full border border-[#DADCE0] bg-white px-3 py-0.5 text-[11px] font-medium text-[#62666D]">
                Example preview · Fictional data
              </span>
            </div>

            {/* 3-pane customer-outcome preview */}
            <div className="grid divide-y divide-[#E4E7EB] lg:grid-cols-[0.95fr_1.25fr_0.9fr] lg:divide-x lg:divide-y-0">
              {/* Left: Inbox queue */}
              <div className="p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                    <MessageSquare className="size-3.5" aria-hidden="true" />
                    <span>Needs a reply</span>
                  </span>
                  <span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[11px] font-semibold text-[#17181A]">
                    2 waiting
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {DEMO_CHATS.map((chat, idx) => (
                    <div
                      key={chat.name}
                      className={
                        idx === 0
                          ? "rounded-xl border border-[#F2C313] bg-[#FFF5CC]/60 p-3"
                          : "rounded-xl border border-[#E4E7EB] bg-[#F4F5F6]/60 p-3"
                      }
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#17181A]">{chat.name}</span>
                        <span className="text-[11px] text-[#62666D]">{chat.time}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#62666D]">{chat.topic}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="text-[#62666D]">Owner: {chat.assignee}</span>
                        {chat.unread ? (
                          <span className="size-2 rounded-full bg-[#FFD426]" aria-hidden="true" />
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Center: Active chat conversation */}
              <div className="flex flex-col justify-between bg-[#F4F5F6]/45 p-4 sm:p-5">
                <div>
                  <div className="flex items-center justify-between border-b border-[#E4E7EB] pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 items-center justify-center rounded-full bg-[#17181A] text-xs font-semibold text-white">
                        RK
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#17181A]">Rohan Kulkarni</p>
                        <p className="text-[11px] text-[#62666D]">Assigned to Ananya Sharma</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                      Reply open
                    </span>
                  </div>

                  <div className="mt-4 space-y-3 text-xs leading-relaxed">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#DADCE0] bg-white px-3.5 py-2.5 text-[#17181A]">
                      Hi, is Saturday 11 AM available for a 3BHK walkthrough at East Park?
                    </div>
                    <div className="rounded-xl border border-[#F2C313]/60 bg-[#FFF5CC] px-3 py-2 text-[#17181A]">
                      <span className="font-semibold">Team note:</span> Ananya handles weekend
                      visits for this area.
                    </div>
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#17181A] px-3.5 py-2.5 text-white">
                      Hi Rohan! Yes, Saturday 11 AM is open. Should I reserve that slot for you?
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-[#DADCE0] bg-white px-3 py-2 text-xs text-[#62666D]">
                  <span>Draft reply ready for review…</span>
                  <span className="rounded-full bg-[#FFD426] px-3 py-1 text-[11px] font-semibold text-[#17181A]">
                    Send
                  </span>
                </div>
              </div>

              {/* Right: Customer details + follow-up + sales */}
              <div className="space-y-4 p-4 sm:p-5">
                <div className="rounded-xl border border-[#E4E7EB] bg-[#F4F5F6]/50 p-3.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                    <User className="size-3.5" aria-hidden="true" />
                    <span>Customer details</span>
                  </p>
                  <p className="mt-2 text-xs font-semibold text-[#17181A]">Rohan Kulkarni</p>
                  <p className="text-[11px] text-[#62666D]">East Park · 3BHK · Weekend visit</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[10px] font-semibold text-[#17181A]">
                      Visit requested
                    </span>
                    <span className="rounded-full bg-[#E4E7EB] px-2 py-0.5 text-[10px] font-semibold text-[#17181A]">
                      Bengaluru
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E4E7EB] bg-white p-3.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    <span>Upcoming follow-up</span>
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#62666D]">
                    <CheckCircle2 className="size-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
                    <span>Send gate directions · Fri 6 PM</span>
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#17181A]">Sales progress</p>
                  {DEMO_SALES.map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#62666D]">{row.label}</span>
                        <span className="font-semibold text-[#17181A] tabular-nums">{row.count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#F4F5F6]">
                        <div className={`h-full rounded-full ${row.bar}`} style={{ width: row.width }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
