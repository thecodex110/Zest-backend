/**
 * Single dated source of truth for competitor WhatsApp CRM pricing benchmarks.
 * Rates verified Dec 18, 2026 against published vendor pricing pages.
 */

export const BENCHMARK_VERIFIED_DATE = "2026-12-18";

export const OCT2026_INDIA_META_RATES = {
  marketingInr: 0.8631,
  utilityInr: 0.115,
  authInr: 0.115,
  serviceInr: 0.115,
  freeServicePerNumber: 1_000,
  gstRate: 0.18,
} as const;

export type CompetitorSlug =
  | "wati"
  | "aisensy"
  | "interakt"
  | "richautomate"
  | "alsoule";

export interface CompetitorBenchmark {
  slug: CompetitorSlug;
  name: string;
  tagline: string;
  publishedSummary: string;
  markupNote: string;
  marketingRateInr: number;
  utilityRateInr: number;
  serviceRateInr: number;
  flatPerMessageFeeInr: number;
  /** Returns monthly software base fee (excl. GST) for given seats, WABAs, and bot toggle. */
  platformFeeInr: (input: { seats: number; wabas: number; chatbot: boolean }) => number;
  highlights: readonly { capability: string; competitor: string; zest: string }[];
  caveat: string;
}

export const COMPETITOR_BENCHMARKS: readonly CompetitorBenchmark[] = [
  {
    slug: "wati",
    name: "WATI",
    tagline: "High seat-wall jumps & +20–30% Meta message markups",
    publishedSummary: "Growth ₹2,999 (3 seats max) → Pro ₹6,499 at 4+ seats (+₹1,299/extra seat)",
    markupNote: "Mkt ₹1.0357 (+20%) · Util/Auth ₹0.1495 (+30%) · Svc ₹0.1380 (+20%)",
    marketingRateInr: 1.0357,
    utilityRateInr: 0.1495,
    serviceRateInr: 0.138,
    flatPerMessageFeeInr: 0,
    platformFeeInr: ({ seats, wabas }) => {
      const base =
        seats <= 3 ? 2_999 : 6_499 + Math.max(0, seats - 5) * 1_299;
      return base * Math.max(1, wabas);
    },
    highlights: [
      { capability: "Meta message markup", competitor: "+20% to +30% markup on India messages", zest: "0% markup (direct Meta Cloud API)" },
      { capability: "4–5 team seats cost", competitor: "₹6,499/mo Pro jump past 3 seats", zest: "₹999/mo Growth (5 seats included)" },
      { capability: "Post-Oct 2026 Cost Guard", competitor: "No free-1K exhaustion nudge", zest: "4-state live meter + bubble condenser" },
      { capability: "Data & WABA exit", competitor: "Contract/BSP migration friction", zest: "1-click cancel + full CSV/JSON export" },
    ],
    caveat: "Rates verified 2026-12-18 from published WATI India tiers; confirm current pricing on wati.io.",
  },
  {
    slug: "aisensy",
    name: "AiSensy",
    tagline: "Chatbot add-on & webhook gating + ~26% markup",
    publishedSummary: "Basic ₹1,500 (5 seats), Pro ₹3,200, Premium ₹9,100 (webhooks), Bot +₹2,500/mo",
    markupNote: "Mkt ₹1.09 (+26.3%) · Util/Auth/Svc ₹0.145 (+26.1%)",
    marketingRateInr: 1.09,
    utilityRateInr: 0.145,
    serviceRateInr: 0.145,
    flatPerMessageFeeInr: 0,
    platformFeeInr: ({ seats, wabas, chatbot }) => {
      const tier = seats <= 5 ? 1_500 : seats <= 10 ? 3_200 : 9_100;
      const botAddon = chatbot ? 2_500 : 0;
      return (tier + botAddon) * Math.max(1, wabas);
    },
    highlights: [
      { capability: "Meta message markup", competitor: "~26% markup (₹1.09 Mkt / ₹0.145 Util)", zest: "0% markup (₹0.8631 Mkt / ₹0.115 Util)" },
      { capability: "Flow/Chatbot builder", competitor: "+₹2,500/mo add-on", zest: "Included (3 starter / 15 growth / unlimited biz)" },
      { capability: "Signed webhooks & API", competitor: "Often gated on higher tiers", zest: "Included starting at Growth ₹999/mo" },
      { capability: "Sales Pipeline Kanban", competitor: "Campaign-first focus", zest: "Built-in deals, SLA alerts & playbooks" },
    ],
    caveat: "Rates verified 2026-12-18 from published AiSensy tiers; confirm current pricing on aisensy.com.",
  },
  {
    slug: "interakt",
    name: "Interakt",
    tagline: "Quarterly commitments & +10–39% message markups",
    publishedSummary: "Starter ~₹1,166/mo (₹3,499/qtr), Growth ₹2,799/mo, Advanced ₹3,799/mo",
    markupNote: "Mkt ₹0.970–₹0.949 (+10–12.4%) · Util ₹0.160–₹0.140 (+21.7–39.1%)",
    marketingRateInr: 0.96,
    utilityRateInr: 0.15,
    serviceRateInr: 0.14,
    flatPerMessageFeeInr: 0,
    platformFeeInr: ({ seats, wabas }) => {
      const tier = seats <= 2 ? 1_166 : seats <= 5 ? 2_799 : 3_799;
      return tier * Math.max(1, wabas);
    },
    highlights: [
      { capability: "Meta message markup", competitor: "+10–12.4% Mkt · +21.7–39.1% Util", zest: "0% markup across all categories" },
      { capability: "Growth team tier (5 seats)", competitor: "₹2,799/mo + message markups", zest: "₹999/mo + 0% markup" },
      { capability: "Template category guard", competitor: "Standard submission UI", zest: "Pre-submit 7.5x promo-word warning" },
      { capability: "Credit-line lock-in", competitor: "Requires delink steps on exit", zest: "Direct customer-owned Meta WABA" },
    ],
    caveat: "Rates verified 2026-12-18 from published Interakt tiers; confirm current pricing on interakt.shop.",
  },
  {
    slug: "richautomate",
    name: "RichAutomate",
    tagline: "Flat ₹0.10/msg fee = +87% effective markup on India Utility/Service",
    publishedSummary: "Pro ₹899/mo · White-label ₹1,199/mo + ₹0.10 flat per-message fee",
    markupNote: "+₹0.10/msg flat fee adds ~87% effective markup on ₹0.115 India utility/service",
    marketingRateInr: 0.8631,
    utilityRateInr: 0.115,
    serviceRateInr: 0.115,
    flatPerMessageFeeInr: 0.1,
    platformFeeInr: ({ wabas }) => 899 * Math.max(1, wabas),
    highlights: [
      { capability: "Per-message hidden fee", competitor: "+₹0.10/msg flat fee (+87% on Util/Svc!)", zest: "₹0.00 flat fee — 0% markup" },
      { capability: "Break-even crossover", competitor: "More expensive past ~5,000 utility msgs/mo", zest: "Flat software fee at any volume" },
      { capability: "CRM Pipelines & SLA alerts", competitor: "Automation-centric", zest: "Built-in deals, SLA alerts & ROI receipts" },
      { capability: "Reliability", competitor: "Varies by deployment", zest: "Durable async queue + DLQ retry" },
    ],
    caveat: "Rates verified 2026-12-18; flat ₹0.10/msg surcharge illustrated on India Oct-2026 Meta base rates.",
  },
  {
    slug: "alsoule",
    name: "Alsoule",
    tagline: "0% markup peer — compare CRM depth, Cost Guard & price",
    publishedSummary: "₹1,999/mo flat platform fee with 0% Meta markup",
    markupNote: "0% markup on Meta rates",
    marketingRateInr: 0.8631,
    utilityRateInr: 0.115,
    serviceRateInr: 0.115,
    flatPerMessageFeeInr: 0,
    platformFeeInr: ({ wabas }) => 1_999 * Math.max(1, wabas),
    highlights: [
      { capability: "Monthly software fee", competitor: "₹1,999/mo", zest: "₹999/mo Growth (save ₹12,000/yr)" },
      { capability: "Meta message markup", competitor: "0% markup", zest: "0% markup" },
      { capability: "Oct-2026 Cost Guard", competitor: "Not bundled", zest: "4-state meter + bubble condenser + error translator" },
      { capability: "Agency referral program", competitor: "Standard", zest: "20% recurring commission ledger" },
    ],
    caveat: "Rates verified 2026-12-18; verify current vendor terms directly.",
  },
] as const;

export function getCompetitorBySlug(slug: string): CompetitorBenchmark | undefined {
  return COMPETITOR_BENCHMARKS.find((c) => c.slug === slug);
}
