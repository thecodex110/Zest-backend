"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Multi-seat habit loop banner (Module 4).
 * Quietly nudges Owners/Admins to invite remaining included seats.
 */
export function TeamInviteBanner() {
  const [seats, setSeats] = useState<{ used: number; limit: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const used = Number(data.usage?.seats ?? 1);
        const limit = Number(data.plan?.seats ?? 5);
        if (Number.isFinite(used) && Number.isFinite(limit) && limit > used) {
          setSeats({ used, limit });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!seats) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-soft/35 px-4 py-3 text-xs">
      <div className="flex items-center gap-2.5 text-foreground">
        <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong>Invite Your Sales Team</strong> — {seats.used} of {seats.limit} included seats
          used ({seats.limit - seats.used} available at ₹0 extra).
        </span>
      </div>
      <Link
        href="/settings?tab=members"
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
      >
        <span>Invite teammates</span>
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
