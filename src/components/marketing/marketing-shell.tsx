import type { ReactNode } from "react";
import { LenisProvider } from "@/components/marketing/lenis-provider";
import { ZestFooter } from "@/components/marketing/zest-footer";
import { ZestGlobalBackground } from "@/components/marketing/zest-global-background";
import { ZestNavbar } from "@/components/marketing/zest-navbar";

export function MarketingShell({
  children,
  heroOverlay = false,
}: {
  children: ReactNode;
  heroOverlay?: boolean;
}) {
  return (
    <LenisProvider>
      <div className="zest-marketing relative isolate min-h-screen bg-[#F4F5F6] text-[#17181A] selection:bg-[#FFF5CC] selection:text-[#17181A]">
        <ZestGlobalBackground />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#FFD426] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#17181A] focus:ring-2 focus:ring-[#17181A]"
        >
          Skip to main content
        </a>
        <ZestNavbar heroOverlay={heroOverlay} />
        <main id="main-content" className="relative z-10">
          {children}
        </main>
        <div className="relative z-10">
          <ZestFooter />
        </div>
      </div>
    </LenisProvider>
  );
}
