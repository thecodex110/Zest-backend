"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface CostStatusPayload {
  billingMonth: string;
  deliveredServiceCount: number;
  ctwaFreeCount: number;
  freeRemaining: number;
  isPaidServiceMode: boolean;
}

/**
 * Live "This Month's Zest ROI & Savings" dashboard card (Module 7).
 */
export function RoiSavingsCard() {
  const [status, setStatus] = useState<CostStatusPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/whatsapp/cost-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setStatus(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-status-good" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            This Month&apos;s Zest Cost Guard ({status.billingMonth})
          </p>
          <Badge variant="outline">0% Meta Markup</Badge>
        </div>
        <p className="text-text-secondary tabular-nums">
          Free 1,000 service pool left: <strong>{status.freeRemaining.toLocaleString("en-IN")}</strong>{" "}
          · CTWA 72h free ad replies: <strong>{status.ctwaFreeCount.toLocaleString("en-IN")}</strong>{" "}
          · Delivered service replies: <strong>{status.deliveredServiceCount.toLocaleString("en-IN")}</strong>
        </p>
      </div>
      <Link
        href="/calculator"
        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
      >
        <span>Compare savings vs BSPs</span>
        <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
