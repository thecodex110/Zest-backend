import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { PricingClient } from "@/components/marketing/pricing-client";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Transparent WhatsApp CRM workspace plans starting at ₹499/month with zero Meta message markups.",
  alternates: { canonical: "/pricing" },
  robots: { index: true, follow: true },
};

export default function PricingPage() {
  return (
    <MarketingShell>
      <PricingClient />
    </MarketingShell>
  );
}
