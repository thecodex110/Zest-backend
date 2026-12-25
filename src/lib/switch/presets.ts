import { parseInternationalPhone } from "@/lib/whatsapp/phone-utils";

export type SwitchPlatform =
  | "wati"
  | "interakt"
  | "aisensy"
  | "wa_business_app"
  | "generic_csv";

export interface SwitchPreset {
  id: SwitchPlatform;
  label: string;
  description: string;
  columnMap: {
    phone: readonly string[];
    name: readonly string[];
    email: readonly string[];
    company: readonly string[];
    tags: readonly string[];
  };
  preflightChecklist: readonly string[];
}

export const SWITCH_PRESETS: readonly SwitchPreset[] = [
  {
    id: "wati",
    label: "WATI",
    description: "Migrate contacts, tags, and custom attributes exported from WATI.",
    columnMap: {
      phone: ["Phone", "WhatsApp Number", "phone", "mobile"],
      name: ["Name", "Full Name", "Contact Name", "name"],
      email: ["Email", "email"],
      company: ["Company", "Business", "company"],
      tags: ["Tags", "Segment", "tags"],
    },
    preflightChecklist: [
      "Disable 2-step verification (2FA) on your phone number in WATI/Meta before migration.",
      "Confirm you hold Admin access in your own Meta Business Manager portfolio.",
      "Disclosure: Historical chat threads inside WATI cannot auto-transfer via WhatsApp Cloud API — export your WATI archive separately.",
    ],
  },
  {
    id: "interakt",
    label: "Interakt",
    description: "Move away from quarterly lock-ins & message markups to direct Meta billing.",
    columnMap: {
      phone: ["Phone Number", "Full Phone Number", "phone"],
      name: ["User Name", "Name", "name"],
      email: ["Email", "email"],
      company: ["Company", "Organization", "company"],
      tags: ["Traits", "Tags", "tags"],
    },
    preflightChecklist: [
      "Request Interakt credit-line delink so your WABA can attach directly to your own Meta payment method.",
      "Disable 2FA PIN briefly during number migration.",
      "Disclosure: Old chat history cannot auto-import via Meta Cloud API; contacts, tags, and approved templates sync cleanly.",
    ],
  },
  {
    id: "aisensy",
    label: "AiSensy",
    description: "Bring your audience & approved templates from AiSensy with 0% markup.",
    columnMap: {
      phone: ["Mobile Number", "WhatsApp Number", "phone"],
      name: ["User Name", "Name", "name"],
      email: ["Email", "email"],
      company: ["Company", "company"],
      tags: ["Tags", "Attributes", "tags"],
    },
    preflightChecklist: [
      "Confirm WABA ownership inside your Business Manager before connecting Zest.",
      "Reconcile active templates after connecting to catch any Utility promo-word warnings.",
      "Disclosure: Historical campaign chat logs stay in AiSensy; export them as CSV before canceling.",
    ],
  },
  {
    id: "wa_business_app",
    label: "WhatsApp Business App",
    description: "Upgrade from single-phone app to shared team inbox on Cloud API.",
    columnMap: {
      phone: ["Phone", "Mobile", "phone", "Phone 1 - Value"],
      name: ["Name", "Given Name", "name"],
      email: ["Email", "E-mail 1 - Value", "email"],
      company: ["Organization Name", "Company", "company"],
      tags: ["Labels", "Tags", "tags"],
    },
    preflightChecklist: [
      "Export contacts from Google Contacts / phonebook as CSV with country codes.",
      "Back up your app chat history locally — Cloud API migration starts fresh threads.",
      "Verify your business legal details inside Meta Business Suite for higher messaging tiers.",
    ],
  },
  {
    id: "generic_csv",
    label: "Generic CSV",
    description: "Upload any spreadsheet with phone numbers and optional name, email, company, tags.",
    columnMap: {
      phone: ["phone", "mobile", "whatsapp", "number"],
      name: ["name", "full_name", "contact"],
      email: ["email", "email_address"],
      company: ["company", "organization", "business"],
      tags: ["tags", "labels", "segments"],
    },
    preflightChecklist: [
      "Ensure numbers include country code (e.g. +919820000101); default India +91 fallback applies if 10-digit.",
      "Confirm DPDP Rules 2025 opt-in consent before importing contacts for broadcasts.",
    ],
  },
] as const;

export function getSwitchPreset(platform: SwitchPlatform): SwitchPreset {
  return SWITCH_PRESETS.find((p) => p.id === platform) ?? SWITCH_PRESETS[SWITCH_PRESETS.length - 1];
}

export function normalizeSwitchPhone(raw: string, defaultCountry = "+91"): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "").trim();
  if (!cleaned) return null;
  const candidate = cleaned.startsWith("+")
    ? cleaned
    : /^\d{10}$/.test(cleaned)
      ? `${defaultCountry}${cleaned}`
      : `+${cleaned}`;
  return parseInternationalPhone(candidate);
}

export function buildFailedRowsCsv(
  failed: Array<{ phone: string; name?: string; reason: string }>,
): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return [
    ["phone", "name", "reason"].map(esc).join(","),
    ...failed.map((r) => [r.phone, r.name ?? "", r.reason].map(esc).join(",")),
  ].join("\n");
}
