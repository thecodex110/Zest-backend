import Link from "next/link";

import { ZestLogo } from "@/components/brand/zest-logo";
import { SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";

export function ZestFooter() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="border-t border-[#2A2C30] bg-[#17181A] text-white">
      <div className="mx-auto max-w-[1280px] px-4 pt-16 pb-10 sm:px-6 lg:px-8">
        <div className="grid gap-12 border-b border-white/10 pb-12 lg:grid-cols-[1.35fr_2fr]">
          <div className="max-w-xs space-y-4">
            <Link
              href="/"
              aria-label="Go to Zest homepage"
              className="inline-flex w-fit items-center rounded-md focus-visible:ring-2 focus-visible:ring-[#FFD426] focus-visible:outline-none"
            >
              <ZestLogo size="lg" tone="inverse" />
            </Link>
            <p className="text-sm leading-relaxed text-[#B8BCC4]">
              One simple workspace to manage WhatsApp messages, organize customers, track sales,
              and follow up automatically.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            <div className="space-y-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">Product</p>
              <ul className="space-y-2.5 text-[#B8BCC4]">
                <li>
                  <Link href="/#messages" className="hover:text-white">
                    Messages
                  </Link>
                </li>
                <li>
                  <Link href="/#customers" className="hover:text-white">
                    Customers
                  </Link>
                </li>
                <li>
                  <Link href="/#sales" className="hover:text-white">
                    Sales
                  </Link>
                </li>
                <li>
                  <Link href="/#automatic-tasks" className="hover:text-white">
                    Automatic tasks
                  </Link>
                </li>
                <li>
                  <Link href="/demo" className="hover:text-[#FFD426]">
                    Product tour
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">Solutions</p>
              <ul className="space-y-2.5 text-[#B8BCC4]">
                {SOLUTIONS_CATALOG.map((vertical) => (
                  <li key={vertical.slug}>
                    <Link href={`/solutions/${vertical.slug}`} className="hover:text-white">
                      {vertical.shortLabel}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">Compare</p>
              <ul className="space-y-2.5 text-[#B8BCC4]">
                <li>
                  <Link href="/compare" className="hover:text-white">
                    Compare all
                  </Link>
                </li>
                <li>
                  <Link href="/compare/wati" className="hover:text-white">
                    Zest vs WATI
                  </Link>
                </li>
                <li>
                  <Link href="/compare/interakt" className="hover:text-white">
                    Zest vs Interakt
                  </Link>
                </li>
                <li>
                  <Link href="/compare/aisensy" className="hover:text-white">
                    Zest vs AiSensy
                  </Link>
                </li>
                <li>
                  <Link href="/compare/gallabox" className="hover:text-white">
                    Zest vs Gallabox
                  </Link>
                </li>
                <li>
                  <Link href="/compare/respond-io" className="hover:text-white">
                    Zest vs Respond.io
                  </Link>
                </li>
                <li>
                  <Link href="/compare/kommo" className="hover:text-white">
                    Zest vs Kommo
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">Company</p>
              <ul className="space-y-2.5 text-[#B8BCC4]">
                <li>
                  <Link href="/pricing" className="hover:text-white">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/calculator" className="hover:text-white">
                    Savings calculator
                  </Link>
                </li>
                <li>
                  <Link href="/help" className="hover:text-white">
                    Help
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-white">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white">
                    Privacy policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white">
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-2 pt-6 text-xs text-[#9CA3AF] sm:flex-row sm:items-center">
          <p>© {year} Zest. Built on open-source software (MIT notice preserved in LICENSE).</p>
          <p>Connected directly to your official WhatsApp Business account.</p>
        </div>
      </div>
    </footer>
  );
}
