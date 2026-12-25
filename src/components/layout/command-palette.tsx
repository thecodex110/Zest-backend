"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Clock,
  CornerDownLeft,
  MessageSquarePlus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Sun,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";
import { ALL_NAV_ITEMS } from "@/lib/navigation";
import { fuzzyFilterItems } from "@/lib/command-palette/fuzzy";
import {
  readRecentPages,
  recordRecentPage,
} from "@/lib/command-palette/recent-pages";

interface CommandEntry {
  id: string;
  section: "recent" | "navigation" | "actions";
  label: string;
  keywords: string[];
  icon: LucideIcon;
  hint?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function CommandPalette({
  open,
  onOpenChange,
  sidebarCollapsed,
  onToggleSidebar,
}: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("CommandPalette");
  const tNav = useTranslations("Sidebar");
  const { mode, toggleMode } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentPaths, setRecentPaths] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Record current pathname to localStorage external store (no setState in effect).
  useEffect(() => {
    recordRecentPage(pathname);
  }, [pathname]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setQuery("");
        setActiveIndex(0);
        setRecentPaths(readRecentPages());
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  // Global keyboard shortcuts: Cmd/Ctrl+K always, "/" outside text inputs.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isModK =
        (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const isSlash =
        !open &&
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditableTarget(e.target);

      if (isModK) {
        e.preventDefault();
        handleOpenChange(!open);
      } else if (isSlash) {
        e.preventDefault();
        handleOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleOpenChange]);

  const runAndClose = useCallback(
    (fn: () => void) => {
      handleOpenChange(false);
      fn();
    },
    [handleOpenChange],
  );

  const navEntries = useMemo<CommandEntry[]>(() => {
    return ALL_NAV_ITEMS.map((item) => {
      const label = tNav(item.labelKey);
      return {
        id: `nav:${item.href}`,
        section: "navigation",
        label,
        keywords: [label, item.href.replace("/", "")],
        icon: item.icon,
        onSelect: () => router.push(item.href),
      };
    });
  }, [router, tNav]);

  const recentEntries = useMemo<CommandEntry[]>(() => {
    const out: CommandEntry[] = [];
    for (const path of recentPaths) {
      const matchedNav =
        ALL_NAV_ITEMS.find((item) => item.href === path) ??
        ALL_NAV_ITEMS.find((item) => path.startsWith(`${item.href}/`));
      if (!matchedNav) continue;
      const baseLabel = tNav(matchedNav.labelKey);
      const label = path === matchedNav.href ? baseLabel : `${baseLabel} · ${path}`;
      out.push({
        id: `recent:${path}`,
        section: "recent",
        label,
        keywords: [label, baseLabel, path],
        icon: Clock,
        hint: path,
        onSelect: () => router.push(path),
      });
    }
    return out;
  }, [recentPaths, router, tNav]);

  const actionEntries = useMemo<CommandEntry[]>(() => {
    return [
      {
        id: "action:new-conversation",
        section: "actions",
        label: t("actions.newConversation"),
        keywords: [t("actions.newConversation"), "chat", "message", "inbox"],
        icon: MessageSquarePlus,
        onSelect: () => router.push("/inbox?compose=1"),
      },
      {
        id: "action:new-contact",
        section: "actions",
        label: t("actions.newContact"),
        keywords: [t("actions.newContact"), "lead", "person", "contacts"],
        icon: UserPlus,
        onSelect: () => router.push("/contacts?new=1"),
      },
      {
        id: "action:new-broadcast",
        section: "actions",
        label: t("actions.newBroadcast"),
        keywords: [t("actions.newBroadcast"), "campaign", "bulk", "broadcasts"],
        icon: Radio,
        onSelect: () => router.push("/broadcasts/new"),
      },
      {
        id: "action:new-automation",
        section: "actions",
        label: t("actions.newAutomation"),
        keywords: [t("actions.newAutomation"), "rule", "trigger", "automations"],
        icon: Zap,
        onSelect: () => router.push("/automations/new"),
      },
      {
        id: "action:toggle-theme",
        section: "actions",
        label:
          mode === "dark"
            ? t("actions.switchLight")
            : t("actions.switchDark"),
        keywords: [
          t("actions.switchLight"),
          t("actions.switchDark"),
          "theme",
          "appearance",
          "mode",
        ],
        icon: mode === "dark" ? Sun : Moon,
        onSelect: () => toggleMode(),
      },
      {
        id: "action:toggle-sidebar",
        section: "actions",
        label: sidebarCollapsed
          ? t("actions.expandSidebar")
          : t("actions.collapseSidebar"),
        keywords: [
          t("actions.expandSidebar"),
          t("actions.collapseSidebar"),
          "rail",
          "navigation",
        ],
        icon: sidebarCollapsed ? PanelLeftOpen : PanelLeftClose,
        onSelect: () => onToggleSidebar(),
      },
    ];
  }, [mode, onToggleSidebar, router, sidebarCollapsed, t, toggleMode]);

  const sections = useMemo(() => {
    const recentFiltered = fuzzyFilterItems(recentEntries, query, (e) => [
      e.label,
      ...e.keywords,
    ]);
    const navFiltered = fuzzyFilterItems(navEntries, query, (e) => [
      e.label,
      ...e.keywords,
    ]);
    const actionsFiltered = fuzzyFilterItems(actionEntries, query, (e) => [
      e.label,
      ...e.keywords,
    ]);

    return [
      {
        key: "recent" as const,
        title: t("sections.recent"),
        items: recentFiltered,
      },
      {
        key: "navigation" as const,
        title: t("sections.navigation"),
        items: navFiltered,
      },
      {
        key: "actions" as const,
        title: t("sections.actions"),
        items: actionsFiltered,
      },
    ].filter((s) => s.items.length > 0);
  }, [actionEntries, navEntries, query, recentEntries, t]);

  const flatItems = useMemo(
    () => sections.flatMap((s) => s.items),
    [sections],
  );

  const clampedIndex =
    flatItems.length === 0 ? -1 : Math.min(activeIndex, flatItems.length - 1);
  const activeItemId =
    clampedIndex >= 0 ? flatItems[clampedIndex]?.id ?? null : null;

  useEffect(() => {
    if (!activeItemId) return;
    const node = itemRefs.current.get(activeItemId);
    node?.scrollIntoView({ block: "nearest" });
  }, [activeItemId]);

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!flatItems.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(flatItems.length - 1);
    } else if (e.key === "Enter") {
      const target = flatItems[clampedIndex];
      if (target) {
        e.preventDefault();
        runAndClose(target.onSelect);
      }
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={handleOpenChange}
      data-slot="dialog"
    >
      <DialogPrimitive.Portal data-slot="dialog-portal">
        <DialogPrimitive.Backdrop
          data-slot="dialog-overlay"
          className="fixed inset-0 isolate z-50 bg-foreground/20 supports-backdrop-filter:backdrop-blur-[2px] transition-opacity data-open:duration-150 data-closed:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none"
        />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          initialFocus={inputRef}
          className="fixed top-[12vh] left-1/2 z-50 flex w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-soft-2 outline-none transition-[transform,opacity] ease-[cubic-bezier(0.16,1,0.3,1)] data-open:duration-150 data-closed:duration-100 data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-ending-style:scale-[0.97] data-ending-style:opacity-0 motion-reduce:transition-none"
        >
          <DialogPrimitive.Title className="sr-only">
            {t("title")}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {t("description")}
          </DialogPrimitive.Description>

          {/* Search header */}
          <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
            <Search
              className="size-4 shrink-0 text-text-tertiary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              aria-activedescendant={
                activeItemId ? `cmd-item-${activeItemId}` : undefined
              }
              aria-controls="command-palette-list"
              role="combobox"
              aria-expanded={open}
              aria-autocomplete="list"
              className="h-7 w-full bg-transparent text-sm text-foreground placeholder:text-text-tertiary focus:outline-none"
            />
            <kbd className="hidden shrink-0 rounded-sm border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-text-tertiary sm:inline-block">
              Esc
            </kbd>
          </div>

          {/* Results list */}
          <div
            id="command-palette-list"
            role="listbox"
            className="max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain p-1.5"
          >
            {sections.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-foreground">
                  {t("emptyTitle")}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  {t("emptyHint")}
                </p>
              </div>
            ) : (
              sections.map((section) => (
                <div key={section.key} className="mb-1 last:mb-0">
                  <div className="sticky top-0 z-10 bg-popover/95 px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-text-tertiary uppercase backdrop-blur-xs">
                    {section.title}
                  </div>
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const flatIdx = flatItems.findIndex(
                        (x) => x.id === item.id,
                      );
                      const isActive = flatIdx === clampedIndex;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          id={`cmd-item-${item.id}`}
                          ref={(el) => {
                            if (el) itemRefs.current.set(item.id, el);
                            else itemRefs.current.delete(item.id);
                          }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => {
                            if (flatIdx >= 0) setActiveIndex(flatIdx);
                          }}
                          onClick={() => runAndClose(item.onSelect)}
                          className={cn(
                            "flex min-h-[44px] w-full items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors duration-75 md:min-h-[36px]",
                            isActive
                              ? "bg-primary-soft text-primary"
                              : "text-foreground hover:bg-surface-muted",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-4 shrink-0",
                              isActive ? "text-primary" : "text-text-secondary",
                            )}
                            strokeWidth={1.5}
                          />
                          <span className="flex-1 truncate font-medium">
                            {item.label}
                          </span>
                          {item.hint ? (
                            <span className="hidden truncate text-xs text-text-tertiary sm:inline">
                              {item.hint}
                            </span>
                          ) : null}
                          {isActive ? (
                            <CornerDownLeft
                              className="size-3.5 shrink-0 text-primary/80"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowRight
                              className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer keyboard hint */}
          <div className="hidden items-center justify-between border-t border-border bg-surface-muted/50 px-3.5 py-2 text-[11px] text-text-tertiary sm:flex">
            <span>{t("footerNav")}</span>
            <span>{t("footerRun")}</span>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
