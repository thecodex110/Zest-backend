import {
  Bell,
  Bot,
  Compass,
  GitBranch,
  LayoutDashboard,
  MessageSquare,
  Radio,
  Settings,
  Users,
  Workflow,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type NavLabelKey =
  | "dashboard"
  | "onboarding"
  | "inbox"
  | "notifications"
  | "contacts"
  | "pipelines"
  | "broadcasts"
  | "automations"
  | "flows"
  | "aiAgents"
  | "settings";

export type NavGroupKey =
  | "groupOverview"
  | "groupCrm"
  | "groupMessaging"
  | "groupWorkspace";

export interface NavItem {
  href: string;
  labelKey: NavLabelKey;
  icon: LucideIcon;
  beta?: boolean;
}

export interface NavGroup {
  key: NavGroupKey;
  items: readonly NavItem[];
}

export const SIDEBAR_COLLAPSED_STORAGE_KEY = "zest.sidebar.collapsed";
export const LEGACY_SIDEBAR_COLLAPSED_STORAGE_KEY = "wacrm.sidebar.collapsed";

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "groupOverview",
    items: [
      { href: "/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
    ],
  },
  {
    key: "groupCrm",
    items: [
      { href: "/inbox", labelKey: "inbox", icon: MessageSquare },
      { href: "/contacts", labelKey: "contacts", icon: Users },
      { href: "/pipelines", labelKey: "pipelines", icon: GitBranch },
    ],
  },
  {
    key: "groupMessaging",
    items: [
      { href: "/broadcasts", labelKey: "broadcasts", icon: Radio },
      { href: "/automations", labelKey: "automations", icon: Zap },
      { href: "/flows", labelKey: "flows", icon: Workflow, beta: true },
      { href: "/agents", labelKey: "aiAgents", icon: Bot },
    ],
  },
  {
    key: "groupWorkspace",
    items: [
      { href: "/onboarding", labelKey: "onboarding", icon: Compass },
      { href: "/notifications", labelKey: "notifications", icon: Bell },
    ],
  },
] as const;

export const BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { href: "/settings", labelKey: "settings", icon: Settings },
] as const;

export const ALL_NAV_ITEMS: readonly NavItem[] = [
  ...NAV_GROUPS.flatMap((g) => g.items),
  ...BOTTOM_NAV_ITEMS,
];

export function isNavItemActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  return href !== "/dashboard" && pathname.startsWith(`${href}/`);
}

export function getPageTitleKey(pathname: string): NavLabelKey {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact.labelKey;
  const prefix = ALL_NAV_ITEMS.find((item) =>
    pathname.startsWith(`${item.href}/`),
  );
  return prefix ? prefix.labelKey : "dashboard";
}
