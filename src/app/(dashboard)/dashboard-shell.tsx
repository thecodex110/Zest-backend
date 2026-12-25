"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { AuthProvider, useAuth } from "@/hooks/use-auth";
import {
  LEGACY_SIDEBAR_COLLAPSED_STORAGE_KEY,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
} from "@/lib/navigation";
import { readWithLegacyMigration } from "@/lib/storage/legacy-key";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { CommandPalette } from "@/components/layout/command-palette";
import { PageTransition } from "@/components/layout/page-transition";
import { AccountAccessAlert } from "@/components/layout/account-access-alert";
import { PresenceHeartbeat } from "@/components/presence/presence-heartbeat";
import { BrowserNotificationsListener } from "@/components/notifications/browser-notifications-listener";

const TABLET_RAIL_MEDIA_QUERY = "(min-width: 768px) and (max-width: 1100px)";

function subscribeTabletBand(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(TABLET_RAIL_MEDIA_QUERY);
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getTabletBandSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(TABLET_RAIL_MEDIA_QUERY).matches;
}

const sidebarStorageListeners = new Set<() => void>();

function subscribeSidebarStorage(onStoreChange: () => void): () => void {
  sidebarStorageListeners.add(onStoreChange);
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === SIDEBAR_COLLAPSED_STORAGE_KEY ||
      e.key === LEGACY_SIDEBAR_COLLAPSED_STORAGE_KEY
    ) {
      onStoreChange();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    sidebarStorageListeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSidebarStorageSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    readWithLegacyMigration(
      window.localStorage,
      SIDEBAR_COLLAPSED_STORAGE_KEY,
      LEGACY_SIDEBAR_COLLAPSED_STORAGE_KEY,
    ) === "true"
  );
}

function writeSidebarStorage(next: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
  } catch {
    // Ignore private browsing / quota errors.
  }
  sidebarStorageListeners.forEach((listener) => listener());
}

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("DashboardShell");
  const isUiPreview = process.env.NEXT_PUBLIC_UI_PREVIEW === "true";

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [tabletOverride, setTabletOverride] = useState<boolean | null>(null);

  const isTabletBand = useSyncExternalStore(
    subscribeTabletBand,
    getTabletBandSnapshot,
    () => false,
  );
  const storedCollapsed = useSyncExternalStore(
    subscribeSidebarStorage,
    getSidebarStorageSnapshot,
    () => false,
  );

  const collapsed = isTabletBand ? (tabletOverride ?? true) : storedCollapsed;

  const closeMobileDrawer = useCallback(() => setMobileDrawerOpen(false), []);

  const handleToggleCollapse = useCallback(() => {
    if (isTabletBand) {
      setTabletOverride((prev) => !(prev ?? true));
      return;
    }
    writeSidebarStorage(!storedCollapsed);
  }, [isTabletBand, storedCollapsed]);

  // Close mobile drawer when navigating to another route.
  useEffect(() => {
    // External navigation transition closes open mobile overlay cleanly.
    const id = window.requestAnimationFrame(() => {
      setMobileDrawerOpen(false);
      setIsScrolled(false);
    });
    return () => window.cancelAnimationFrame(id);
  }, [pathname]);

  useEffect(() => {
    if (!isUiPreview && !loading && !user) {
      router.push("/login");
    }
  }, [isUiPreview, user, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent motion-reduce:animate-none" />
          <p className="text-sm text-text-secondary">{t("loading")}</p>
        </div>
      </div>
    );
  }

  if (!isUiPreview && !user) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <PresenceHeartbeat />
      <BrowserNotificationsListener />

      <Sidebar
        open={mobileDrawerOpen}
        onClose={closeMobileDrawer}
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          onOpenSidebar={() => setMobileDrawerOpen(true)}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          isScrolled={isScrolled}
        />

        <main
          onScroll={(e) => {
            const next = e.currentTarget.scrollTop > 4;
            setIsScrolled((prev) => (prev === next ? prev : next));
          }}
          className="flex-1 overflow-y-auto p-4 sm:p-6"
        >
          <AccountAccessAlert />
          <PageTransition>{children}</PageTransition>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        sidebarCollapsed={collapsed}
        onToggleSidebar={handleToggleCollapse}
      />
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <DashboardShellInner>{children}</DashboardShellInner>
    </AuthProvider>
  );
}
