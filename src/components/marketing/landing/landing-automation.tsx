"use client";

import { motion } from "motion/react";
import { ArrowRight, Bell, CalendarClock, MessageCircle, UserCheck } from "lucide-react";

import { EASING, useReducedMotion } from "@/lib/motion";

const SEQUENCE = [
  {
    icon: MessageCircle,
    label: "When this happens",
    title: "A customer asks about a service.",
    detail: "Someone messages your WhatsApp number asking about pricing or availability.",
  },
  {
    icon: UserCheck,
    label: "Do this next",
    title: "Assign to the right person.",
    detail: "The chat lands with the team member who handles that service or area.",
  },
  {
    icon: CalendarClock,
    label: "Stay organized",
    title: "Prepare a follow-up.",
    detail: "Save the customer's details and schedule a timely next step.",
  },
  {
    icon: Bell,
    label: "Keep moving",
    title: "Remind your team.",
    detail: "Your team gets a clear alert if a customer is still waiting for an answer.",
  },
] as const;

export function LandingAutomationSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="automatic-tasks"
      className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="max-w-2xl">
        <span className="inline-flex items-center rounded-full bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
          Automatic tasks
        </span>
        <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
          Let Zest take care of the repetitive work.
        </h2>
        <p className="mt-4 text-base leading-relaxed text-[#62666D]">
          Set up simple “when this happens → do this next” steps in plain English. Important
          WhatsApp messaging rules remain protected quietly in the background.
        </p>
      </div>

      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {SEQUENCE.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.title}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.32, delay: idx * 0.08, ease: EASING.emphasizedOut }}
              className="relative flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#F4F5F6] text-[#17181A]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {idx < SEQUENCE.length - 1 ? (
                    <ArrowRight
                      className="hidden size-4 text-[#DADCE0] lg:block"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <p className="mt-4 text-[11px] font-semibold text-[#62666D]">{step.label}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#17181A]">{step.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#62666D]">{step.detail}</p>
              </div>
              <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-[#F4F5F6]">
                <div
                  className={idx === 1 ? "h-full w-full bg-[#FFD426]" : "h-full w-full bg-[#17181A]"}
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
