"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGroup, motion } from "motion/react";
import { useTranslations } from "next-intl";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Crown,
  Gauge,
  GitBranch,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Settings,
  Shield,
  User,
  UserCog,
  Users,
  UsersRound,
  Workflow,
  X,
  Zap,
} from "lucide-react";

import { ZestLogo } from "@/components/brand/zest-logo";

import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useTotalUnread } from "@/hooks/use-total-unread";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { isNavItemActive } from "@/lib/navigation";
import type { AccountRole } from "@/lib/auth/roles";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const ROLE_CHIP: Record<
  AccountRole,
  { icon: typeof Crown; labelKey: string; className: string }
> = {
  owner: {
    icon: Crown,
    labelKey: "roleOwner",
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  admin: {
    icon: Shield,
    labelKey: "roleAdmin",
    className: "border-primary/30 bg-primary-soft text-primary",
  },
  agent: {
    icon: UserCog,
    labelKey: "roleAgent",
    className: "border-border bg-surface-muted text-foreground",
  },
  viewer: {
    icon: User,
    labelKey: "roleViewer",
    className: "border-border bg-surface text-text-secondary",
  },
};

interface SidebarProps {
  /** Mobile Sheet drawer open state (<768px). */
  open?: boolean;
  onClose?: () => void;
  /** Desktop/tablet collapsed rail state (>=768px). */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  open = false,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const t = useTranslations("Sidebar");
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { profile, profileLoading, account, accountRole, signOut } = useAuth();
  const totalUnread = useTotalUnread();
  const [devOpen, setDevOpen] = useState(false);

  const primaryLinks: Array<{
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    badgeHref?: string;
  }> = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/inbox", label: "Messages", icon: MessageSquare, badgeHref: "/inbox" },
    { href: "/contacts", label: "Customers", icon: Users },
    { href: "/pipelines", label: "Sales", icon: GitBranch },
    { href: "/playbooks", label: "Follow-ups", icon: Layers },
    { href: "/broadcasts", label: "Campaigns", icon: Radio },
    { href: "/agents", label: "AI assistant", icon: Bot },
    { href: "/settings?tab=whatsapp", label: "Cost tracker", icon: Gauge },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const powerLinks: Array<{
    href: string;
    label: string;
    icon: typeof KeyRound;
  }> = [
    { href: "/automations", label: "Automatic tasks", icon: Zap },
    { href: "/flows", label: "Flow builder", icon: Workflow },
    { href: "/settings/switch", label: "Move contacts", icon: Shield },
    { href: "/settings/referrals", label: "Referrals (20%)", icon: UsersRound },
    { href: "/settings?tab=api", label: "Advanced connections", icon: KeyRound },
  ];

  const renderSimpleLink = (
    item: { href: string; label: string; icon: typeof LayoutDashboard; badgeHref?: string },
    isRail: boolean,
    isMobile: boolean,
    pillLayoutId: string,
  ) => {
    const cleanHref = item.href.split("?")[0];
    const isActive =
      item.href.includes("?")
        ? false
        : isNavItemActive(pathname, cleanHref);
    const Icon = item.icon;
    const linkEl = (
      <Link
        href={item.href}
        onClick={isMobile ? onClose : undefined}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group relative flex items-center rounded-sm text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none",
          isMobile ? "min-h-[44px] gap-3 px-3 py-2" : "h-8",
          isRail && !isMobile ? "justify-center px-0" : "gap-2.5 px-2.5",
          isActive
            ? "text-primary"
            : "text-text-secondary hover:bg-surface-muted hover:text-foreground",
        )}
      >
        {isActive ? (
          <motion.span
            layoutId={reducedMotion ? undefined : pillLayoutId}
            transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
            aria-hidden="true"
            className="absolute inset-0 rounded-sm bg-primary-soft"
          />
        ) : null}
        <span
          className={cn(
            "relative z-10 flex shrink-0 items-center justify-center",
            isRail && !isMobile ? "size-8" : "size-4",
          )}
        >
          <Icon className="size-4" strokeWidth={1.5} />
        </span>
        {!isRail || isMobile ? (
          <span className="relative z-10 flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <span className="truncate">{item.label}</span>
            {item.badgeHref === "/inbox" && totalUnread > 0 ? (
              <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            ) : null}
          </span>
        ) : null}
      </Link>
    );
    if (isRail && !isMobile) {
      return (
        <Tooltip>
          <TooltipTrigger render={linkEl} />
          <TooltipContent side="right" sideOffset={8}>
            {item.label}
          </TooltipContent>
        </Tooltip>
      );
    }
    return linkEl;
  };

  const showAccountStrip =
    !profileLoading &&
    !!account?.name &&
    account.name !== profile?.full_name;

  const userInitial =
    profile?.full_name?.charAt(0)?.toUpperCase() ??
    profile?.email?.charAt(0)?.toUpperCase() ??
    "U";

  const renderSidebarInner = (isRail: boolean, isMobile: boolean) => {
    const pillId = isMobile ? "sidebar-mobile-active-pill" : "sidebar-active-pill";
    const collapseLabel = collapsed ? t("expandSidebar") : t("collapseSidebar");

    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        {/* Brand row */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-sidebar-border",
            isRail && !isMobile ? "justify-center px-2" : "justify-between px-3.5",
          )}
        >
          <Link
            href="/"
            aria-label={t("goHomeAria")}
            title={t("goHomeAria")}
            onClick={isMobile ? onClose : undefined}
            className="flex min-w-0 items-center rounded-sm transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
          >
            <ZestLogo
              variant={isRail && !isMobile ? "mark" : "compact"}
              size="md"
            />
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("closeMenu")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <X className="size-5" strokeWidth={1.5} />
            </button>
          ) : null}
        </div>

        {/* Navigation landmark */}
        <nav
          aria-label={t("primaryNav")}
          className="flex-1 overflow-x-hidden overflow-y-auto px-2 py-3"
        >
          <LayoutGroup id={isMobile ? "mobile-nav-group" : "desktop-nav-group"}>
            <ul className="flex flex-col gap-0.5">
              {primaryLinks.map((item) => (
                <li key={item.href}>
                  {renderSimpleLink(item, isRail, isMobile, pillId)}
                </li>
              ))}
            </ul>

            <div className="my-3 border-t border-sidebar-border" />

            {!isRail || isMobile ? (
              <div>
                <button
                  type="button"
                  onClick={() => setDevOpen((v) => !v)}
                  aria-expanded={devOpen}
                  className="flex h-8 w-full items-center justify-between rounded-sm px-2.5 text-[11px] font-semibold tracking-wider text-text-tertiary uppercase transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <span>Advanced settings</span>
                  {devOpen ? (
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  )}
                </button>
                {devOpen && (
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {powerLinks.map((item) => (
                      <li key={item.href}>
                        {renderSimpleLink(item, false, isMobile, pillId)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {powerLinks.slice(0, 2).map((item) => (
                  <li key={item.href}>
                    {renderSimpleLink(item, true, false, pillId)}
                  </li>
                ))}
              </ul>
            )}
          </LayoutGroup>
        </nav>

        {/* Bottom controls: desktop collapse toggle + account menu */}
        <div className="shrink-0 border-t border-sidebar-border p-2">
          {!isMobile && onToggleCollapse ? (
            <div className="mb-1.5">
              {isRail ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={onToggleCollapse}
                        aria-expanded={!collapsed}
                        aria-label={collapseLabel}
                        className="flex h-8 w-full items-center justify-center rounded-sm text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
                      >
                        <PanelLeftOpen className="size-4" strokeWidth={1.5} />
                      </button>
                    }
                  />
                  <TooltipContent side="right" sideOffset={8}>
                    {collapseLabel}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-expanded={!collapsed}
                  aria-label={collapseLabel}
                  className="flex h-8 w-full items-center gap-2.5 rounded-sm px-2.5 text-[0.8125rem] font-medium whitespace-nowrap text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
                >
                  <PanelLeftClose className="size-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{collapseLabel}</span>
                </button>
              )}
            </div>
          ) : null}

          {(!isRail || isMobile) && showAccountStrip && account?.name ? (
            <div className="mb-2 flex items-center gap-2 px-2.5 text-xs text-text-secondary">
              <UsersRound className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span className="truncate" title={account.name}>
                {account.name}
              </span>
              {accountRole
                ? (() => {
                    const meta = ROLE_CHIP[accountRole];
                    const RoleIcon = meta.icon;
                    return (
                      <span
                        className={cn(
                          "ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium tracking-wider uppercase",
                          meta.className,
                        )}
                      >
                        <RoleIcon className="size-3" strokeWidth={1.5} />
                        {t(meta.labelKey)}
                      </span>
                    );
                  })()
                : null}
            </div>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={profile?.full_name ?? t("defaultUser")}
              className={cn(
                "flex w-full items-center rounded-sm text-left transition-colors duration-150 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none data-popup-open:bg-surface-muted",
                isMobile ? "min-h-[44px] gap-2.5 px-2.5 py-1.5" : "h-10",
                isRail && !isMobile ? "justify-center px-0" : "gap-2.5 px-2",
              )}
            >
              <Avatar className="size-7 shrink-0">
                {profile?.avatar_url ? (
                  <AvatarImage
                    src={profile.avatar_url}
                    alt={profile.full_name ?? t("defaultAvatar")}
                  />
                ) : null}
                <AvatarFallback className="bg-primary-soft text-xs font-medium text-primary">
                  {userInitial}
                </AvatarFallback>
              </Avatar>
              {!isRail || isMobile ? (
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="truncate text-[0.8125rem] font-medium text-foreground">
                    {profile?.full_name ?? t("defaultUser")}
                  </p>
                  <p className="truncate text-[11px] text-text-tertiary">
                    {profile?.email ?? ""}
                  </p>
                </div>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              side={isRail && !isMobile ? "right" : "top"}
              sideOffset={8}
              className="min-w-56 border border-border bg-popover text-popover-foreground shadow-soft-2"
            >
              <DropdownMenuItem
                render={
                  <Link
                    href="/settings?tab=profile"
                    onClick={onClose}
                    className="text-popover-foreground focus:bg-surface-muted focus:text-foreground"
                  />
                }
              >
                <User className="size-4" strokeWidth={1.5} />
                {t("menuProfile")}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={
                  <Link
                    href="/settings?tab=whatsapp"
                    onClick={onClose}
                    className="text-popover-foreground focus:bg-surface-muted focus:text-foreground"
                  />
                }
              >
                <Settings className="size-4" strokeWidth={1.5} />
                {t("menuSettings")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={signOut}
                className="text-popover-foreground focus:bg-surface-muted focus:text-foreground"
              >
                <LogOut className="size-4" strokeWidth={1.5} />
                {t("menuSignOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile (<768px): Sheet drawer sliding from the left */}
      <Sheet open={open} onOpenChange={(next) => !next && onClose?.()}>
        <SheetContent
          side="left"
          showCloseButton={false}
          aria-label={t("primaryNav")}
          className="w-[260px] max-w-[85vw] gap-0 p-0 md:hidden"
        >
          {renderSidebarInner(false, true)}
        </SheetContent>
      </Sheet>

      {/* Desktop / tablet (>=768px): collapsible rail (240px <-> 64px) */}
      <TooltipProvider delay={150}>
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 64 : 240 }}
          transition={reducedMotion ? { duration: 0 } : SPRING.soft}
          aria-label={t("primaryNav")}
          className="hidden h-full shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar md:flex"
        >
          {renderSidebarInner(collapsed, false)}
        </motion.aside>
      </TooltipProvider>
    </>
  );
}
