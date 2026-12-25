import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ZestLogo } from "@/components/brand/zest-logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F6] px-4 text-center text-[#17181A]">
      <Link href="/" className="mb-8 inline-flex">
        <ZestLogo size="md" />
      </Link>
      <p className="rounded-full bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
        Page not found
      </p>
      <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em]">
        We couldn&apos;t find that page.
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#62666D]">
        The link may have moved or no longer exists. Head back home to continue.
      </p>
      <Link
        href="/"
        className="mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>Return to homepage</span>
      </Link>
    </div>
  );
}
