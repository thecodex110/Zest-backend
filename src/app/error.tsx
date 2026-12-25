"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";

import { ZestLogo } from "@/components/brand/zest-logo";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F6] px-4 text-center text-[#17181A]">
      <Link href="/" className="mb-8 inline-flex">
        <ZestLogo size="md" />
      </Link>
      <h1 className="font-display text-3xl font-bold tracking-[-0.03em]">
        Something didn&apos;t load properly.
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#62666D]">
        Please try again in a moment. Your customer messages and saved details are safe.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          <span>Try again</span>
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full border border-[#DADCE0] bg-white px-6 text-sm font-semibold text-[#17181A] hover:bg-[#E4E7EB]/60"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
