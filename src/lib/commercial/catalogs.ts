export type IntegrationStatus = "available" | "beta" | "optional" | "planned";

export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  status: IntegrationStatus;
  summary: string;
}

export const INTEGRATIONS_CATALOG: readonly IntegrationItem[] = [
  {
    id: "meta-cloud-api",
    name: "WhatsApp Cloud API (Meta)",
    category: "Messaging Transport",
    status: "available",
    summary:
      "Direct connection using your own Phone Number ID, Business Account ID, and verified HMAC webhook signature.",
  },
  {
    id: "ai-providers",
    name: "OpenAI / Anthropic / Compatible APIs",
    category: "Optional AI Assistant",
    status: "optional",
    summary:
      "Connect your own provider key for suggested replies, knowledge-base lookups, and optional first-touch auto-replies.",
  },
  {
    id: "rest-webhooks",
    name: "REST API v1 & Outgoing Webhooks",
    category: "Developer Extensibility",
    status: "available",
    summary:
      "Create hashed API keys and signed webhooks to sync contacts, conversations, and broadcast triggers with your stack.",
  },
  {
    id: "csv-engine",
    name: "CSV Contact Import & Export",
    category: "Data Portability",
    status: "available",
    summary:
      "Map phone country codes, deduplicate existing contacts automatically, and export workspace records cleanly.",
  },
  {
    id: "visual-flows",
    name: "Interactive Flow Builder",
    category: "Conversation Branching",
    status: "beta",
    summary:
      "Node-based builder for WhatsApp reply buttons, list menus, delays, and branching conditions.",
  },
  {
    id: "commerce-connectors",
    name: "Shopify, WooCommerce & External CRMs",
    category: "Native Store Sync",
    status: "planned",
    summary:
      "One-click ecommerce storefronts are planned. Today you can bridge orders using outgoing webhooks and REST API v1.",
  },
] as const;

export interface SolutionVertical {
  slug: string;
  title: string;
  shortLabel: string;
  audience: string;
  headline: string;
  summary: string;
  painPoints: readonly string[];
  workflowSteps: readonly { step: string; detail: string }[];
  sampleEnquiry: {
    customerName: string;
    message: string;
    tag: string;
    pipelineStage: string;
    dealValueInr: string;
    followUpNote: string;
  };
}

export const SOLUTIONS_CATALOG: readonly SolutionVertical[] = [
  {
    slug: "real-estate",
    title: "Real Estate Agencies & Developers",
    shortLabel: "Real Estate",
    audience: "Property brokers, project sales teams & channel partners",
    headline: "Never lose a property enquiry after office hours.",
    summary:
      "Capture portal and Click-to-WhatsApp leads in one shared inbox, assign buyers to area specialists, and track every site visit through booking.",
    painPoints: [
      "Buyer numbers saved across individual brokers' personal phones with zero visibility when someone leaves.",
      "Delayed callbacks after property ads cause hot buyers to schedule visits with competing brokers.",
      "Site visit confirmations and brochure follow-ups managed manually on paper or spreadsheets.",
    ],
    workflowSteps: [
      {
        step: "Instant enquiry capture",
        detail: "Portal or ad enquiries arrive in Zest with source context, location tags, and budget notes.",
      },
      {
        step: "Territory assignment",
        detail: "Route the chat to the broker handling South Bengaluru or West Gurugram in one click.",
      },
      {
        step: "Site-visit pipeline tracking",
        detail: "Track New Enquiry → Shortlisted → Site Visit Scheduled → Token Closed in ₹ value columns.",
      },
    ],
    sampleEnquiry: {
      customerName: "Rohan Deshmukh",
      message: "Hi, saw your Whitefield 3BHK listing. Are Saturday morning site visits open?",
      tag: "Whitefield · 3BHK",
      pipelineStage: "Site Visit Scheduled",
      dealValueInr: "₹1,45,00,000",
      followUpNote: "Assign to Ananya · Send brochure + pin location before Friday 6 PM",
    },
  },
  {
    slug: "coaching",
    title: "Coaching Institutes & EdTech",
    shortLabel: "Coaching Institutes",
    audience: "Test-prep centres, skill academies, universities & counsellors",
    headline: "Turn admission enquiries into enrolled batches faster.",
    summary:
      "Keep academic counsellors aligned across incoming student questions, fee-structure templates, demo class scheduling, and batch conversion stages.",
    painPoints: [
      "Hundreds of exam-season WhatsApp messages piling up without clear counsellor ownership.",
      "Parents receiving inconsistent fee or batch-timing answers from different counsellors.",
      "Missed follow-ups after free demo classes or scholarship test registrations.",
    ],
    workflowSteps: [
      {
        step: "Structured student profile",
        detail: "Store target exam, preferred batch timing, and parent contact details as custom fields right beside the chat.",
      },
      {
        step: "Counsellor handoff",
        detail: "Assign incoming chats to batch counsellors and keep internal counselling notes private from parents.",
      },
      {
        step: "Compliant batch reminders",
        detail: "Send approved Meta templates for orientation schedules and fee deadlines once the 24h window closes.",
      },
    ],
    sampleEnquiry: {
      customerName: "Meera Krishnan",
      message: "Looking for evening foundation batch timings and hostel guidance for my daughter.",
      tag: "Foundation Batch",
      pipelineStage: "Demo Scheduled",
      dealValueInr: "₹68,000",
      followUpNote: "Internal note: Parent prefers weekend counselling call at 11 AM.",
    },
  },
  {
    slug: "agencies",
    title: "Digital Marketing & Performance Agencies",
    shortLabel: "Agencies",
    audience: "Lead-generation agencies, creative retainers & B2B service firms",
    headline: "Organize lead responses before ad spend goes cold.",
    summary:
      "Give account managers and client closers a shared workspace to qualify campaign leads rapidly, prove response speed, and automate first replies.",
    painPoints: [
      "Paid ad leads waiting hours on a shared mobile phone while campaign budgets keep burning.",
      "Zero structured pipeline view showing which ad leads actually turned into closed proposals.",
      "Manual lead export from Google/Meta sheets into separate messaging tools.",
    ],
    workflowSteps: [
      {
        step: "Automated interactive triage",
        detail: "Guide incoming enquiries with quick-reply buttons so prospects pick what they need right away.",
      },
      {
        step: "Connected lead tracking",
        detail: "Keep qualified client leads linked with external tools and update your team automatically.",
      },
      {
        step: "Deal attribution",
        detail: "Track retainer values across Proposal Sent, Negotiation, and Won stages with team attribution.",
      },
    ],
    sampleEnquiry: {
      customerName: "Vikram Malhotra",
      message: "Need WhatsApp lead qualification + Meta ads management for 3 clinic branches.",
      tag: "Retainer Lead",
      pipelineStage: "Proposal Sent",
      dealValueInr: "₹85,000",
      followUpNote: "Send case-study PDF and lock discovery call for Tuesday.",
    },
  },
  {
    slug: "ecommerce",
    title: "D2C & E-Commerce Brands",
    shortLabel: "E-Commerce",
    audience: "Direct-to-consumer brands, Shopify sellers & specialty retail",
    headline: "Resolve pre-purchase questions and reduce COD uncertainty.",
    summary:
      "Answer sizing, shade, and delivery questions inside one shared inbox, guide customers with Flows, and send Meta-approved utility alerts.",
    painPoints: [
      "High-intent shoppers abandoning carts when sizing or custom-order questions go unanswered.",
      "Support teams toggling across Instagram DMs, spreadsheets, and personal WhatsApp phones.",
      "Uncontrolled promotional blasts risking WhatsApp quality rating drops.",
    ],
    workflowSteps: [
      {
        step: "Fast support resolution",
        detail: "Reply in seconds with quick-reply snippets, product photos, and knowledge-backed AI draft suggestions.",
      },
      {
        step: "Tag-based opt-in segments",
        detail: "Group opted-in VIP buyers by product interest and send Meta-approved launch announcements cleanly.",
      },
      {
        step: "24h compliance built in",
        detail: "Agents see an unmistakable countdown before free-form messaging ends and approved template mode takes over.",
      },
    ],
    sampleEnquiry: {
      customerName: "Anjali Kapoor",
      message: "Do you have this linen kurta set in M with express shipping to Pune by Thursday?",
      tag: "VIP Buyer · Express",
      pipelineStage: "Custom Order",
      dealValueInr: "₹4,850",
      followUpNote: "Share stock photo from quick-replies + confirm Pune 48h dispatch.",
    },
  },
  {
    slug: "local-businesses",
    title: "Clinics, Salons, Travel & Local Services",
    shortLabel: "Local Businesses",
    audience: "Dental & wellness clinics, automobile dealers, travel desks & repair studios",
    headline: "Run your front desk cleanly from one WhatsApp number.",
    summary:
      "Replace missed phone calls and WhatsApp forward chains with tidy customer history, appointment follow-ups, and multi-staff collaboration.",
    painPoints: [
      "Reception staff sharing one physical handset that stays locked in a drawer after closing.",
      "Returning customers forced to repeat their address, vehicle model, or previous service history.",
      "Missed repeat-visit reminders that drive predictable monthly revenue.",
    ],
    workflowSteps: [
      {
        step: "Multi-staff shared login",
        detail: "Receptionists and specialists sign in securely from their own laptops or phones without passing one handset.",
      },
      {
        step: "Instant customer context",
        detail: "Every repeat booking opens alongside previous chats, custom preferences, and assigned staff.",
      },
      {
        step: "Scheduled service reminders",
        detail: "Schedule follow-up messages and approved template reminders for upcoming renewals or checkups.",
      },
    ],
    sampleEnquiry: {
      customerName: "Suresh Iyer",
      message: "Want to reschedule my Thursday 5 PM dental consultation to Saturday morning.",
      tag: "Returning Patient",
      pipelineStage: "Appointment Confirmed",
      dealValueInr: "₹2,500",
      followUpNote: "Confirmed Sat 10:30 AM slot · Tagged for 6-month recall.",
    },
  },
  {
    slug: "service-businesses",
    title: "Home Services, Consultants & B2B Teams",
    shortLabel: "Service Businesses",
    audience: "Interior studios, repair teams, legal/accounting firms & B2B consultants",
    headline: "Handle every quote request and follow-up without dropping the ball.",
    summary:
      "Keep project enquiries, site-call schedules, quotes, and repeat client follow-ups organized beside every WhatsApp conversation.",
    painPoints: [
      "Quote requests lost between phone calls, sticky notes, and personal chat threads.",
      "No single view showing which proposals are waiting for a callback this week.",
      "Clients repeating project details when another team member picks up the chat.",
    ],
    workflowSteps: [
      {
        step: "Capture requirements once",
        detail: "Save city, project type, and preferred call time directly beside the customer conversation.",
      },
      {
        step: "Assign clearly",
        detail: "Hand each new quote request to the right specialist with private notes the customer never sees.",
      },
      {
        step: "Follow up on schedule",
        detail: "Track Quote Sent → Discussion → Confirmed and receive reminders when a client goes quiet.",
      },
    ],
    sampleEnquiry: {
      customerName: "Karan Mehta",
      message: "Can your team share an estimate for a 2,200 sq ft office renovation in Noida?",
      tag: "Office Quote · Noida",
      pipelineStage: "Quote Sent",
      dealValueInr: "₹8,50,000",
      followUpNote: "Schedule walkthrough call for Wednesday 4 PM.",
    },
  },
] as const;

export function getSolutionBySlug(slug: string): SolutionVertical | undefined {
  return SOLUTIONS_CATALOG.find((item) => item.slug === slug);
}

export interface ComparisonRow {
  capability: string;
  zest: string;
  typicalResellers: string;
}

export const COMPARISON_DATE = "December 2026";

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    capability: "Meta Cloud API billing",
    zest: "Direct to Meta at official July 2025+ per-message rates (0% Zest markup)",
    typicalResellers: "Often bundled with per-message markups or wallet lock-ins",
  },
  {
    capability: "Starting monthly platform tier",
    zest: "₹499/month (Starter) · ₹999/month (Growth Hero)",
    typicalResellers: "Commonly starts at higher bundled SaaS tiers",
  },
  {
    capability: "Shared Inbox + Kanban CRM + Flows",
    zest: "Included together in one workspace",
    typicalResellers: "Often sold as separate CRM add-ons or integrations",
  },
  {
    capability: "AI Assistant & API Keys",
    zest: "Optional BYO OpenAI/Anthropic key — zero AI seat tax",
    typicalResellers: "Frequently gated behind higher enterprise plans",
  },
  {
    capability: "Source code & database ownership",
    zest: "Built cleanly on Next.js + Supabase Postgres (MIT core)",
    typicalResellers: "Closed proprietary data silos",
  },
] as const;
