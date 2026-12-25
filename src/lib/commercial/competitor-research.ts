/**
 * Evidence-based competitor research dossiers for Zest comparison pages.
 *
 * Rules:
 * - Never invent prices, ratings, testimonials, or missing features.
 * - Use explicit honest statuses: Available | Limited | Add-on | Not available | Not verified.
 * - Always record official source URL, country/currency context, and verification date.
 * - Audit Zest's own entries honestly (do not auto-grant checkmarks for missing/planned features).
 */

export type FeatureAvailability =
  | "Available"
  | "Limited"
  | "Add-on"
  | "Not available"
  | "Not verified";

export type CompareSlug =
  | "wati"
  | "interakt"
  | "aisensy"
  | "gallabox"
  | "respond-io"
  | "kommo";

export interface ComparisonDimension {
  label: string;
  zestStatus: FeatureAvailability;
  zestDetail: string;
  competitorStatus: FeatureAvailability;
  competitorDetail: string;
}

export interface CompetitorDossier {
  slug: CompareSlug;
  name: string;
  tagline: string;
  regionContext: string;
  planCompared: string;
  zestPlanCompared: string;
  publishedStartingPrice: string;
  messagingChargesNote: string;
  sourceUrl: string;
  sourceLabel: string;
  lastVerified: string;
  summary: string;
  caveat: string;
  dimensions: readonly ComparisonDimension[];
}

export const RESEARCH_VERIFIED_DATE = "December 24, 2026";

export const COMPETITOR_DOSSIERS: readonly CompetitorDossier[] = [
  {
    slug: "wati",
    name: "WATI",
    tagline: "Compare team seat limits, plan jumps, and messaging charges.",
    regionContext: "India (INR, excluding 18% GST)",
    planCompared: "Growth (₹2,999/mo, 3 seats max) & Pro (₹6,499/mo, 5 seats)",
    zestPlanCompared: "Starter (₹499/mo, 2 seats) & Growth (₹999/mo, 5 seats)",
    publishedStartingPrice: "₹2,999/month (Growth, 3 users); ₹6,499/month (Pro, 5 users)",
    messagingChargesNote:
      "WhatsApp messages billed separately on WATI rate cards above standard Meta rates (exact rates vary by tier and market).",
    sourceUrl: "https://www.wati.io/pricing/",
    sourceLabel: "wati.io/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "WATI is widely used for WhatsApp broadcasts and team support. Its entry Growth plan caps teams at 3 seats with no option to buy extra individual seats—teams of 4–5 must step up to Pro at ₹6,499/mo (extra seats ₹1,299/mo).",
    caveat:
      "Pricing and limits reflect published India plans verified on December 24, 2026. Check wati.io/pricing for current promotions or regional rates.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "₹999/mo (Growth, 5 seats) · ₹799/mo equiv. billed annually, excl. 18% GST",
        competitorStatus: "Available",
        competitorDetail: "₹2,999/mo (Growth, 3 seats) · ₹6,499/mo (Pro, 5 seats), excl. 18% GST",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup (1,000 free replies/mo/number)",
        competitorStatus: "Limited",
        competitorDetail: "Separate WATI rate card; published India rates carry markup above base Meta rates",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "Included on all plans with assignment and private team notes",
        competitorStatus: "Available",
        competitorDetail: "Included on Growth, Pro, and Business",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "Contacts, tags, custom fields, and chat history together",
        competitorStatus: "Available",
        competitorDetail: "Contact list with attributes and conversation history",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Built-in visual deal boards linked directly to chats",
        competitorStatus: "Not verified",
        competitorDetail: "Full visual deal-stage pipeline not verified on entry Growth tier",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Follow-up reminders, visual flows, and automatic tasks",
        competitorStatus: "Limited",
        competitorDetail: "Growth includes 1,000 automation triggers/mo; Pro includes 2,000/mo",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Approved template broadcasts with pre-send cost estimates",
        competitorStatus: "Limited",
        competitorDetail: "Growth caps broadcasts at 15,000/mo; Pro/Business offer unlimited",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional bring-your-own AI provider key on Growth+ (usage billed by provider)",
        competitorStatus: "Limited",
        competitorDetail: "1 AI agent on Growth, 2 on Pro (usage limits apply)",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Starter 2 · Growth 5 · Business 15 · Agency 25",
        competitorStatus: "Limited",
        competitorDetail: "Growth capped at 3 (no extra seats); Pro 5 (+₹1,299/extra seat)",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Self-serve Meta Cloud API setup; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Hosted onboarding included through WATI",
      },
      {
        label: "Storefront integrations",
        zestStatus: "Not available",
        zestDetail: "One-click Shopify/WooCommerce connectors are planned (custom connections supported on Growth+)",
        competitorStatus: "Available",
        competitorDetail: "Published native app marketplace including Shopify integrations",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Starter is self-serve docs; Growth+ adds IST email/priority support",
        competitorStatus: "Available",
        competitorDetail: "Tiered live chat/email support included",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export; customer owns Meta WhatsApp number directly",
        competitorStatus: "Not verified",
        competitorDetail: "Full export & number transfer terms vary by account setup; verify before subscribing",
      },
    ],
  },
  {
    slug: "interakt",
    name: "Interakt",
    tagline: "Compare quarterly billing requirements, channels, and per-message rates.",
    regionContext: "India (INR, excluding 18% GST)",
    planCompared: "Starter (₹3,499/qtr for 1 channel) & Growth (₹2,799/mo)",
    zestPlanCompared: "Starter (₹499/mo) & Growth (₹999/mo)",
    publishedStartingPrice: "₹3,499/quarter (Starter, WhatsApp or IG) · ₹2,799/month (Growth)",
    messagingChargesNote:
      "Published India template rates on Starter/Growth/Advanced sit above raw Meta base rates (e.g., Marketing ₹0.949–₹0.970, Utility ₹0.140–₹0.160).",
    sourceUrl: "https://www.interakt.shop/pricing/",
    sourceLabel: "interakt.shop/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "Interakt bundles WhatsApp and Instagram channels on Growth and Advanced plans. For WhatsApp on Starter, billing is quarterly (₹3,499/qtr) or yearly (₹11,999/yr); the ₹999/mo monthly Starter option is Instagram-only.",
    caveat:
      "Published India rates verified on December 24, 2026. Check interakt.shop/pricing for current plan updates.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "₹499/mo (Starter) · ₹999/mo (Growth), monthly or annual, excl. 18% GST",
        competitorStatus: "Available",
        competitorDetail: "₹3,499/qtr (Starter, 1 channel) · ₹2,799/mo (Growth), excl. 18% GST",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup",
        competitorStatus: "Limited",
        competitorDetail: "Published India rates carry markup above base Meta rates",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "Included on all plans",
        competitorStatus: "Available",
        competitorDetail: "Included on Starter, Growth, and Advanced",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "Customer details, tags, custom fields, and history",
        competitorStatus: "Available",
        competitorDetail: "Contact management and chat labels",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Visual deal boards included",
        competitorStatus: "Not verified",
        competitorDetail: "Dedicated multi-stage deal pipeline not verified on entry Starter plan",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Follow-ups, reminders, and automatic tasks",
        competitorStatus: "Limited",
        competitorDetail: "Starter covers greeting/away replies; branching flows require Advanced",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Approved template campaigns with cost estimates",
        competitorStatus: "Available",
        competitorDetail: "WhatsApp campaigns supported across WhatsApp-enabled plans",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional BYO AI provider key on Growth+",
        competitorStatus: "Not verified",
        competitorDetail: "AI draft/agent availability varies by tier; verify on vendor pricing page",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Starter 2 · Growth 5 · Business 15 · Agency 25",
        competitorStatus: "Not verified",
        competitorDetail: "Exact seat caps by tier vary; confirm on interakt.shop/pricing",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Direct Meta account connection; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Guided BSP onboarding available",
      },
      {
        label: "Instagram inbox",
        zestStatus: "Not available",
        zestDetail: "Focused on WhatsApp Cloud API today",
        competitorStatus: "Available",
        competitorDetail: "Instagram DM inbox supported (bundled on Growth/Advanced)",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Self-serve docs on Starter; email/priority IST support on Growth+",
        competitorStatus: "Available",
        competitorDetail: "Plan-based support channels available",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export; customer owns Meta number",
        competitorStatus: "Not verified",
        competitorDetail: "Credit-line delinking required when migrating off BSP; verify terms",
      },
    ],
  },
  {
    slug: "aisensy",
    name: "AiSensy",
    tagline: "Compare base plans vs chatbot add-ons and per-message markups.",
    regionContext: "India (INR, excluding GST)",
    planCompared: "Basic (₹1,500/mo) & Pro (₹3,200/mo) + Chatbot add-on (₹2,500/mo)",
    zestPlanCompared: "Growth (₹999/mo, 5 seats, 15 flows included)",
    publishedStartingPrice: "₹1,500/month (Basic) · Chatbot Flows add-on +₹2,500/month",
    messagingChargesNote:
      "Published India rates (~₹1.09 Marketing, ~₹0.145 Utility/Auth) sit above raw Meta base rates.",
    sourceUrl: "https://aisensy.com/pricing",
    sourceLabel: "aisensy.com/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "AiSensy offers a low entry Basic plan for broadcasts with 5 agent seats, plus optional add-ons for visual chatbot flows (+₹2,500/mo) and AI agents (+₹1,350/mo) that add up quickly for teams needing automation.",
    caveat:
      "Pricing and add-on rates verified on December 24, 2026. Check aisensy.com/pricing for current updates.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "₹999/mo (Growth, 5 seats, 15 flows included), excl. 18% GST",
        competitorStatus: "Available",
        competitorDetail: "₹1,500/mo (Basic) · ₹3,200/mo (Pro) · ₹9,100/mo (Premium), excl. GST",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup",
        competitorStatus: "Limited",
        competitorDetail: "Published India rates carry markup above base Meta rates",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "Included on all plans",
        competitorStatus: "Available",
        competitorDetail: "Included (1 Owner + 5 agents on Basic/Pro)",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "Contacts, tags, custom fields, and history",
        competitorStatus: "Available",
        competitorDetail: "Audience attributes, tags, and segmentation",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Built-in visual deal boards",
        competitorStatus: "Not verified",
        competitorDetail: "Dedicated Kanban sales deal pipeline not verified on Basic/Pro",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Included in base plans (3 Starter, 15 Growth, Unlimited Business/Agency)",
        competitorStatus: "Add-on",
        competitorDetail: "Drag-and-drop Chatbot Flows billed separately at ₹2,500/mo",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Approved template campaigns with cost estimates",
        competitorStatus: "Available",
        competitorDetail: "Broadcasts included on paid plans (scheduling/click tracking on Pro+)",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional BYO AI key on Growth+ (direct provider usage)",
        competitorStatus: "Add-on",
        competitorDetail: "AI Chat Agent billed as separate add-on (₹1,350/mo for 1,000 AI msgs)",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Starter 2 · Growth 5 · Business 15 · Agency 25",
        competitorStatus: "Available",
        competitorDetail: "Basic/Pro: 1 Owner + 5 agents (+₹750/mo per extra seat)",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Direct Meta setup; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Guided onboarding available via AiSensy",
      },
      {
        label: "Storefront integrations",
        zestStatus: "Not available",
        zestDetail: "Native Shopify/WooCommerce one-click connectors planned",
        competitorStatus: "Available",
        competitorDetail: "Shopify & WooCommerce integrations listed on paid plans",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Starter self-serve; Growth+ IST email/priority support",
        competitorStatus: "Available",
        competitorDetail: "Support included (priority on Premium+)",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export; customer owns Meta number",
        competitorStatus: "Not verified",
        competitorDetail: "Export and migration procedures vary; confirm before subscribing",
      },
    ],
  },
  {
    slug: "gallabox",
    name: "Gallabox",
    tagline: "Compare quarterly commitment floors, seat caps, and prepaid wallets.",
    regionContext: "India (INR, excluding 18% GST)",
    planCompared: "Basic (₹2,999/mo billed quarterly, 3 users) & Essential (₹6,999/mo quarterly, 6 users)",
    zestPlanCompared: "Starter (₹499/mo) & Growth (₹999/mo, 5 seats)",
    publishedStartingPrice: "₹8,997/quarter (Basic, 3 users hard cap; no monthly billing)",
    messagingChargesNote:
      "Prepaid wallet required; published India rates (~₹0.9926 Marketing, ~₹0.1323 Utility/Auth) include markup above Meta base rates.",
    sourceUrl: "https://gallabox.com/pricing",
    sourceLabel: "gallabox.com/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "Gallabox targets teams willing to commit quarterly or annually, bundling AI credits inside each tier. Entry Basic strictly caps teams at 3 seats; moving to 4–6 seats requires Essential at ₹20,997/quarter.",
    caveat:
      "Published India plans verified on December 24, 2026. Check gallabox.com/pricing for updates.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "₹999/mo (Growth, 5 seats) monthly or annual, excl. 18% GST",
        competitorStatus: "Limited",
        competitorDetail: "Quarterly/annual only: ₹2,999/mo equiv. (Basic) · ₹6,999/mo equiv. (Essential)",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup",
        competitorStatus: "Limited",
        competitorDetail: "Prepaid wallet with markup above base Meta India rates",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "Included on all plans",
        competitorStatus: "Available",
        competitorDetail: "Included across paid tiers",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "Contacts, tags, custom fields, and history",
        competitorStatus: "Available",
        competitorDetail: "Contact management and chat labels",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Built-in visual deal boards",
        competitorStatus: "Not verified",
        competitorDetail: "Full visual deal-stage pipeline not verified on entry Basic plan",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Follow-ups, reminders, and visual flows",
        competitorStatus: "Available",
        competitorDetail: "No-code WhatsApp flows included",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Approved template campaigns with cost estimator",
        competitorStatus: "Available",
        competitorDetail: "Template broadcasts included",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional BYO AI provider key on Growth+",
        competitorStatus: "Limited",
        competitorDetail: "Fixed monthly AI credits (500 Basic, 2,000 Essential); extra packs paid",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Starter 2 · Growth 5 · Business 15 · Agency 25",
        competitorStatus: "Limited",
        competitorDetail: "Basic 3 users hard cap; Essential 6 (+₹1,200/extra user)",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Direct Meta setup; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Guided onboarding provided by Gallabox",
      },
      {
        label: "Storefront integrations",
        zestStatus: "Not available",
        zestDetail: "Native Shopify/WooCommerce one-click connectors planned",
        competitorStatus: "Available",
        competitorDetail: "Native ecommerce and CRM connectors listed",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Self-serve docs on Starter; IST email/priority on Growth+",
        competitorStatus: "Available",
        competitorDetail: "Tiered customer support included",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export; direct Meta ownership",
        competitorStatus: "Not verified",
        competitorDetail: "Confirm export & migration requirements with Gallabox",
      },
    ],
  },
  {
    slug: "respond-io",
    name: "Respond.io",
    tagline: "Compare USD omnichannel pricing & active-contact metering vs WhatsApp-first INR pricing.",
    regionContext: "Global (USD, before local taxes)",
    planCompared: "Starter ($79/mo annual, $99/mo monthly) & Growth ($159/mo annual, $199/mo monthly)",
    zestPlanCompared: "Growth (₹999/mo) & Business (₹1,999/mo)",
    publishedStartingPrice: "$79/month annual ($99/month monthly, 5 users)",
    messagingChargesNote:
      "WhatsApp/Meta fees are billed separately on top of Respond.io's subscription.",
    sourceUrl: "https://respond.io/pricing",
    sourceLabel: "respond.io/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "Respond.io is a strong fit for global omnichannel teams messaging across WhatsApp, Instagram, TikTok, email, and voice. For India-focused WhatsApp sales teams, USD subscriptions plus Monthly Active Contact (MAC) metering cost significantly more than Zest.",
    caveat:
      "USD pricing verified on December 24, 2026. Check respond.io/pricing for current active-contact tier pricing.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "INR plans: ₹499–₹3,999/mo (flat workspace fee, excl. 18% GST)",
        competitorStatus: "Available",
        competitorDetail: "USD plans: $79–$279/mo billed annually ($99–$349/mo monthly)",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup",
        competitorStatus: "Available",
        competitorDetail: "Meta charges billed separately (no platform fee waiver beyond Meta rules)",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "WhatsApp Cloud API shared team inbox",
        competitorStatus: "Available",
        competitorDetail: "Multi-channel inbox (WhatsApp, IG, Messenger, email, etc.)",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "Stored contacts capped generously by tier (2K–100K)",
        competitorStatus: "Limited",
        competitorDetail: "Metered by Monthly Active Contacts (starts at 1,000 MACs on Growth+)",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Built-in visual sales deal boards",
        competitorStatus: "Not verified",
        competitorDetail: "Lifecycle tracking included; full CRM deal boards vary by external CRM integration",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Included on all plans",
        competitorStatus: "Limited",
        competitorDetail: "Full workflow builder requires Growth ($159/mo annual) or higher",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Included on all plans",
        competitorStatus: "Limited",
        competitorDetail: "Broadcasts require Growth ($159/mo annual) or higher",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional BYO AI key on Growth+",
        competitorStatus: "Limited",
        competitorDetail: "Basic prompts on Starter; AI Agents require Growth+ (credit limits apply)",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Starter 2 · Growth 5 · Business 15 · Agency 25",
        competitorStatus: "Available",
        competitorDetail: "Starter 5 · Growth 10 · Advanced 10 (extra seats paid)",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Direct Meta setup; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Self-serve and guided onboarding options",
      },
      {
        label: "Omnichannel & mobile apps",
        zestStatus: "Not available",
        zestDetail: "Web-first WhatsApp workspace (no native mobile app today)",
        competitorStatus: "Available",
        competitorDetail: "Multiple messaging channels plus iOS/Android mobile apps",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Self-serve on Starter; IST email/priority on Growth+",
        competitorStatus: "Available",
        competitorDetail: "24/5–24/7 support depending on tier",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export",
        competitorStatus: "Not verified",
        competitorDetail: "Verify full data export and migration terms before subscribing",
      },
    ],
  },
  {
    slug: "kommo",
    name: "Kommo",
    tagline: "Compare per-user USD billing (6-month minimum) vs flat INR workspace pricing.",
    regionContext: "Global (USD, minimum 6-month billing)",
    planCompared: "Base ($25/user/mo) & Advanced ($35/user/mo)",
    zestPlanCompared: "Starter (₹499/mo, 2 seats) & Growth (₹999/mo, 5 seats)",
    publishedStartingPrice: "$25/user/month (6-month minimum upfront)",
    messagingChargesNote:
      "WhatsApp messaging charges are billed separately by Meta / connected messaging provider.",
    sourceUrl: "https://www.kommo.com/pricing/",
    sourceLabel: "kommo.com/pricing",
    lastVerified: RESEARCH_VERIFIED_DATE,
    summary:
      "Kommo is a mature multi-channel messenger CRM with strong sales pipelines and Instagram/WhatsApp integrations. Pricing is per user in USD with a minimum 6-month commitment, which scales rapidly for teams of 5–15 reps.",
    caveat:
      "USD per-user pricing verified on December 24, 2026. Check kommo.com/pricing for current promotions and regional terms.",
    dimensions: [
      {
        label: "Subscription price",
        zestStatus: "Available",
        zestDetail: "Flat workspace pricing: ₹999/mo for 5 users (₹799/mo equiv. annual)",
        competitorStatus: "Limited",
        competitorDetail: "Per-user USD: $25/user/mo (Base) = $125/mo for 5 users (6-mo min)",
      },
      {
        label: "Additional messaging charges",
        zestStatus: "Available",
        zestDetail: "Direct Meta billing with 0% Zest markup",
        competitorStatus: "Available",
        competitorDetail: "External WhatsApp provider / Meta fees billed separately",
      },
      {
        label: "Shared team inbox",
        zestStatus: "Available",
        zestDetail: "WhatsApp shared inbox",
        competitorStatus: "Available",
        competitorDetail: "Unified inbox across WhatsApp, Instagram, and messenger channels",
      },
      {
        label: "Customer management",
        zestStatus: "Available",
        zestDetail: "2,000–100,000 contacts by workspace plan",
        competitorStatus: "Available",
        competitorDetail: "2,500 active leads/user (Base) · 5,000/user (Advanced)",
      },
      {
        label: "Sales tracking",
        zestStatus: "Available",
        zestDetail: "Visual deal boards included",
        competitorStatus: "Available",
        competitorDetail: "Full visual sales pipelines included on Base+",
      },
      {
        label: "Automatic follow-ups",
        zestStatus: "Available",
        zestDetail: "Follow-ups, reminders, and visual flows",
        competitorStatus: "Limited",
        competitorDetail: "Pipeline automation and no-code bots require Advanced ($35/user/mo)",
      },
      {
        label: "Campaign management",
        zestStatus: "Available",
        zestDetail: "Approved template campaigns included",
        competitorStatus: "Limited",
        competitorDetail: "Broadcasting requires Advanced ($35/user/mo) or higher",
      },
      {
        label: "AI assistance",
        zestStatus: "Add-on",
        zestDetail: "Optional BYO AI key on Growth+",
        competitorStatus: "Limited",
        competitorDetail: "750 AI credits/user/mo on Base; 1,250 on Advanced",
      },
      {
        label: "Team member limits",
        zestStatus: "Available",
        zestDetail: "Flat packs: 2 / 5 / 15 / 25 seats",
        competitorStatus: "Available",
        competitorDetail: "Scales per seat ($25–$45/user/month)",
      },
      {
        label: "Setup requirements",
        zestStatus: "Limited",
        zestDetail: "Direct Meta setup; optional ₹2,499 guided setup",
        competitorStatus: "Available",
        competitorDetail: "Self-serve or partner setup available",
      },
      {
        label: "Omnichannel & calendar",
        zestStatus: "Not available",
        zestDetail: "WhatsApp-focused web CRM today (no built-in Instagram DM / calendar sync)",
        competitorStatus: "Available",
        competitorDetail: "Instagram DM, multiple messengers, and built-in calendar",
      },
      {
        label: "Customer support",
        zestStatus: "Limited",
        zestDetail: "Self-serve docs on Starter; IST email/priority on Growth+",
        competitorStatus: "Available",
        competitorDetail: "Support included across tiers",
      },
      {
        label: "Data export and portability",
        zestStatus: "Available",
        zestDetail: "1-click cancel & CSV/JSON export",
        competitorStatus: "Not verified",
        competitorDetail: "Confirm export & contract cancellation terms before purchasing",
      },
    ],
  },
] as const;

export function getCompetitorDossierBySlug(slug: string): CompetitorDossier | undefined {
  return COMPETITOR_DOSSIERS.find((d) => d.slug === slug);
}
