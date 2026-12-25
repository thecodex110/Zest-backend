"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  Bell,
  LogOut,
  Menu,
  Search,
  Settings as SettingsIcon,
  User,
} from "lucide-react";

import { useAuth } from "@/hooks/use-auth";
import { useUnreadNotifications } from "@/hooks/use-unread-notifications";
import { WabaSwitcher } from "@/components/layout/waba-switcher";
import { getPageTitleKey } from "@/lib/navigation";
import { cn } from "@/lib/utils";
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
import { ModeToggle } from "@/components/layout/mode-toggle";

const noopSubscribe = () => () => {};
function getShortcutHintSnapshot(): string {
  if (typeof navigator === "undefined") return "Ctrl K";
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } })
      .userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/i.test(platform) ? "⌘K" : "Ctrl K";
}

interface HeaderProps {
  /** Controlled on mobile (<768px) to open the navigation Sheet. */
  onOpenSidebar?: () => void;
  /** Opens the global Command Palette. */
  onOpenCommandPalette?: () => void;
  /** True once the main content scroll container has scrolled past 4px. */
  isScrolled?: boolean;
}

export function Header({
  onOpenSidebar,
  onOpenCommandPalette,
  isScrolled = false,
}: HeaderProps) {
  const t = useTranslations("Header");
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const unreadNotifications = useUnreadNotifications();
  const titleKey = getPageTitleKey(pathname);
  const shortcutHint = useSyncExternalStore(
    noopSubscribe,
    getShortcutHintSnapshot,
    () => "Ctrl K",
  );

  const initial =
    profile?.full_name?.charAt(0)?.toUpperCase() ??
    profile?.email?.charAt(0)?.toUpperCase() ??
    "U";

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-3 transition-colors duration-150 md:px-6",
        isScrolled
          ? "bg-background/85 supports-backdrop-filter:backdrop-blur-md"
          : "bg-background",
      )}
    >
      {/* Left: mobile menu button (<768px) + page title */}
      <div className="flex min-w-0 items-center gap-1.5 md:gap-2">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label={t("openMenu")}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:hidden"
        >
          <Menu className="size-5" strokeWidth={1.5} />
        </button>
        <h1 className="truncate text-[0.9375rem] font-semibold tracking-[-0.02em] text-foreground sm:text-base">
          {t(titleKey)}
        </h1>
        <WabaSwitcher />
      </div>

      {/* Center/Right: search trigger button */}
      <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2 md:justify-center">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label={t("openSearch")}
          className="inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-sm border border-border bg-surface px-2.5 text-[0.8125rem] text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none sm:h-8 sm:w-56 sm:justify-between md:w-72"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search
              className="size-4 shrink-0 text-text-tertiary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="hidden truncate sm:inline">
              {t("searchPlaceholder")}
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded-[4px] border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-text-tertiary sm:inline-block">
            {shortcutHint}
          </kbd>
        </button>
      </div>

      {/* Right: notifications bell, mode toggle, avatar menu */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <Link
          href="/notifications"
          aria-label={
            unreadNotifications > 0
              ? t("unreadNotifications", { count: unreadNotifications })
              : t("notifications")
          }
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-sm text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:h-8 md:w-8"
        >
          <Bell className="size-4" strokeWidth={1.5} />
          {unreadNotifications > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-2.5 right-2.5 size-2 rounded-full bg-primary ring-2 ring-background md:top-1.5 md:right-1.5"
            />
          ) : null}
        </Link>

        <ModeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex h-11 items-center gap-2 rounded-sm px-1.5 py-1 transition-colors duration-150 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none data-popup-open:bg-surface-muted md:h-8 md:px-1.5"
            aria-label={t("openAccountMenu")}
          >
            <Avatar className="size-7">
              {profile?.avatar_url ? (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={profile.full_name ?? t("defaultAvatar")}
                />
              ) : null}
              <AvatarFallback className="bg-primary-soft text-xs font-medium text-primary">
                {initial}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-28 truncate text-[0.8125rem] font-medium text-foreground lg:inline">
              {profile?.full_name ?? t("defaultUser")}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={6}
            className="min-w-56 border border-border bg-popover text-popover-foreground shadow-soft-2"
          >
            <div className="px-2.5 py-1.5">
              <p className="truncate text-sm font-medium text-foreground">
                {profile?.full_name ?? t("defaultUser")}
              </p>
              <p className="truncate text-xs text-text-secondary">
                {profile?.email ?? ""}
              </p>
            </div>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem
              render={
                <Link
                  href="/settings?tab=profile"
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
                  className="text-popover-foreground focus:bg-surface-muted focus:text-foreground"
                />
              }
            >
              <SettingsIcon className="size-4" strokeWidth={1.5} />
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
    </header>
  );
}
