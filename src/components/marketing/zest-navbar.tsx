"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  ChevronDown,
  GraduationCap,
  Inbox,
  Kanban,
  Megaphone,
  Menu,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Zap,
} from "lucide-react";

import { ZestLogo } from "@/components/brand/zest-logo";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLandingSession } from "@/hooks/use-landing-session";
import { SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";
import { resolveLandingAuthCta } from "@/lib/landing/helpers";
import { DURATION, EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type DropdownKey = "product" | "solutions" | "resources" | null;

const PRODUCT_ITEMS = [
  {
    href: "/#messages",
    title: "Messages",
    desc: "Manage every customer chat from one shared team inbox.",
    icon: Inbox,
  },
  {
    href: "/#customers",
    title: "Customers",
    desc: "Keep customer details, notes, and chat history together.",
    icon: Users,
  },
  {
    href: "/#sales",
    title: "Sales",
    desc: "Track enquiries, active opportunities, and closed sales.",
    icon: Kanban,
  },
  {
    href: "/#automatic-tasks",
    title: "Automatic tasks",
    desc: "Prepare follow-ups and reduce repetitive daily steps.",
    icon: Zap,
  },
] as const;

const RESOURCE_ITEMS = [
  {
    href: "/demo",
    title: "Interactive tour",
    desc: "Walk through messages, customers, and sales in minutes.",
    icon: PlayCircle,
  },
  {
    href: "/calculator",
    title: "Savings calculator",
    desc: "Compare your expected monthly WhatsApp spending.",
    icon: Calculator,
  },
  {
    href: "/help",
    title: "Help & setup",
    desc: "Plain-English guides for connecting your WhatsApp number.",
    icon: BookOpen,
  },
  {
    href: "/about",
    title: "About Zest",
    desc: "Why we built a simpler WhatsApp workspace for growing teams.",
    icon: Sparkles,
  },
] as const;

const SOLUTION_ICONS: Record<string, typeof Building2> = {
  "real-estate": Building2,
  coaching: GraduationCap,
  agencies: Megaphone,
  ecommerce: ShoppingBag,
  "local-businesses": Store,
  "service-businesses": Briefcase,
};

export function ZestNavbar({ heroOverlay = false }: { heroOverlay?: boolean }) {
  const reducedMotion = useReducedMotion();
  const { isAuthenticated } = useLandingSession();
  const authCta = resolveLandingAuthCta(isAuthenticated);

  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  const toggleMenu = (key: Exclude<DropdownKey, null>) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-colors duration-200",
        scrolled || !heroOverlay
          ? "border-[#DADCE0] bg-white/95 backdrop-blur-md"
          : "border-transparent bg-white/80 backdrop-blur-sm",
      )}
    >
      <div
        ref={navRef}
        className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      >
        <div className="flex items-center gap-8">
          <Link
            href="/"
            aria-label="Go to Zest homepage"
            onClick={() => setOpenMenu(null)}
            className="inline-flex min-h-[44px] items-center rounded-md focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none md:min-h-0"
          >
            <ZestLogo size="md" />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {/* Product dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "product"}
                aria-haspopup="true"
                onClick={() => toggleMenu("product")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none",
                  openMenu === "product"
                    ? "bg-[#E4E7EB] text-[#17181A]"
                    : "text-[#17181A] hover:bg-[#F4F5F6]",
                )}
              >
                <span>Product</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-[#62666D] transition-transform duration-150",
                    openMenu === "product" && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {openMenu === "product" ? (
                  <motion.div
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    transition={{ duration: DURATION.fast, ease: EASING.emphasizedOut }}
                    className="absolute top-full left-0 mt-2 w-[420px] rounded-2xl border border-[#DADCE0] bg-white p-2 shadow-[0_20px_44px_-16px_rgba(23,24,26,0.14)]"
                  >
                    {PRODUCT_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-[#F4F5F6]"
                        >
                          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF5CC] text-[#17181A]">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold text-[#17181A]">
                              {item.title}
                            </span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-[#62666D]">
                              {item.desc}
                            </span>
                          </span>
                        </Link>
                      );
                    })}
                    <Link
                      href="/demo"
                      onClick={() => setOpenMenu(null)}
                      className="mt-1 flex items-center justify-between rounded-xl border-t border-[#E4E7EB] px-3 py-2.5 text-xs font-semibold text-[#17181A] transition-colors hover:bg-[#F4F5F6]"
                    >
                      <span>See the full product tour</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Solutions dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "solutions"}
                aria-haspopup="true"
                onClick={() => toggleMenu("solutions")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none",
                  openMenu === "solutions"
                    ? "bg-[#E4E7EB] text-[#17181A]"
                    : "text-[#17181A] hover:bg-[#F4F5F6]",
                )}
              >
                <span>Solutions</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-[#62666D] transition-transform duration-150",
                    openMenu === "solutions" && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {openMenu === "solutions" ? (
                  <motion.div
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    transition={{ duration: DURATION.fast, ease: EASING.emphasizedOut }}
                    className="absolute top-full left-0 mt-2 w-[500px] rounded-2xl border border-[#DADCE0] bg-white p-2 shadow-[0_20px_44px_-16px_rgba(23,24,26,0.14)]"
                  >
                    <div className="grid grid-cols-2 gap-1">
                      {SOLUTIONS_CATALOG.map((vertical) => {
                        const Icon = SOLUTION_ICONS[vertical.slug] ?? Building2;
                        return (
                          <Link
                            key={vertical.slug}
                            href={`/solutions/${vertical.slug}`}
                            onClick={() => setOpenMenu(null)}
                            className="flex items-start gap-2.5 rounded-xl p-3 transition-colors hover:bg-[#F4F5F6]"
                          >
                            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#E4E7EB] text-[#17181A]">
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            <span>
                              <span className="block text-sm font-semibold text-[#17181A]">
                                {vertical.shortLabel}
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-[#62666D]">
                                {vertical.audience}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                    <Link
                      href="/solutions"
                      onClick={() => setOpenMenu(null)}
                      className="mt-1 flex items-center justify-between rounded-xl border-t border-[#E4E7EB] px-3 py-2.5 text-xs font-semibold text-[#17181A] transition-colors hover:bg-[#F4F5F6]"
                    >
                      <span>View all industry solutions</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <Link
              href="/compare"
              onClick={() => setOpenMenu(null)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#17181A] transition-colors hover:bg-[#F4F5F6] focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              Compare
            </Link>

            <Link
              href="/pricing"
              onClick={() => setOpenMenu(null)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#17181A] transition-colors hover:bg-[#F4F5F6] focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              Pricing
            </Link>

            {/* Resources dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                aria-haspopup="true"
                onClick={() => toggleMenu("resources")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none",
                  openMenu === "resources"
                    ? "bg-[#E4E7EB] text-[#17181A]"
                    : "text-[#17181A] hover:bg-[#F4F5F6]",
                )}
              >
                <span>Resources</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-[#62666D] transition-transform duration-150",
                    openMenu === "resources" && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {openMenu === "resources" ? (
                  <motion.div
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    transition={{ duration: DURATION.fast, ease: EASING.emphasizedOut }}
                    className="absolute top-full right-0 mt-2 w-[360px] rounded-2xl border border-[#DADCE0] bg-white p-2 shadow-[0_20px_44px_-16px_rgba(23,24,26,0.14)]"
                  >
                    {RESOURCE_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-[#F4F5F6]"
                        >
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#E4E7EB] text-[#17181A]">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold text-[#17181A]">
                              {item.title}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#62666D]">
                              {item.desc}
                            </span>
                          </span>
                        </Link>
                      );
                    })}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </nav>
        </div>

        {/* Right actions — no Inbox button for signed-out visitors */}
        <div className="hidden items-center gap-2 lg:flex">
          {!isAuthenticated ? (
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#17181A] transition-colors hover:bg-[#F4F5F6] focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              Sign in
            </Link>
          ) : null}
          <Link
            href={authCta.primaryHref}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FFD426] px-5 text-sm font-semibold text-[#17181A] transition-colors hover:bg-[#F2C313] focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
          >
            <span>{isAuthenticated ? "Open dashboard" : "Get started"}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="inline-flex size-11 items-center justify-center rounded-lg border border-[#DADCE0] bg-white text-[#17181A] lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile navigation sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-[300px] border-l border-[#DADCE0] bg-white p-0">
          <SheetHeader className="border-b border-[#E4E7EB] px-5 py-4 text-left">
            <SheetTitle>
              <Link href="/" onClick={() => setMobileOpen(false)}>
                <ZestLogo size="md" />
              </Link>
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-5 overflow-y-auto px-5 py-5 text-sm">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold tracking-wider text-[#62666D] uppercase">
                Product
              </p>
              {PRODUCT_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
                >
                  {item.title}
                </Link>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-[#E4E7EB] pt-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#62666D] uppercase">
                Solutions
              </p>
              {SOLUTIONS_CATALOG.map((vertical) => (
                <Link
                  key={vertical.slug}
                  href={`/solutions/${vertical.slug}`}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
                >
                  {vertical.shortLabel}
                </Link>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-[#E4E7EB] pt-4">
              <Link
                href="/compare"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
              >
                Compare
              </Link>
              <Link
                href="/pricing"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
              >
                Pricing
              </Link>
              <Link
                href="/help"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
              >
                Help &amp; setup
              </Link>
              <Link
                href="/calculator"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-2.5 py-2 font-medium text-[#17181A] hover:bg-[#F4F5F6]"
              >
                Savings calculator
              </Link>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#E4E7EB] pt-4">
              {!isAuthenticated ? (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-full border border-[#DADCE0] bg-white font-semibold text-[#17181A]"
                >
                  Sign in
                </Link>
              ) : null}
              <Link
                href={authCta.primaryHref}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#FFD426] font-semibold text-[#17181A] hover:bg-[#F2C313]"
              >
                <span>{isAuthenticated ? "Open dashboard" : "Get started"}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
