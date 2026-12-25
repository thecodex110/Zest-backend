import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export interface ZestLogoProps {
  /** Lockup layout: standalone mark, wordmark only, compact badge, or horizontal lockup. */
  variant?: "mark" | "wordmark" | "horizontal" | "compact";
  /** Surface tone: default yellow mark + charcoal ink, inverse for dark panels, or mono ink. */
  tone?: "default" | "mono" | "inverse";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const MARK_SIZE = {
  sm: "size-6",
  md: "size-7",
  lg: "size-9",
} as const;

const WORDMARK_SIZE = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-2xl",
} as const;

/**
 * Zest Conversation Relay emblem:
 * Two linked message planes connected by a directional Z-relay path
 * in Primary Yellow (#FFD426) and Charcoal (#17181A).
 */
export function ZestMark({
  className,
  tone = "default",
}: {
  className?: string;
  tone?: "default" | "mono" | "inverse";
}) {
  const containerStyle =
    tone === "mono"
      ? "bg-[#17181A] text-[#FFD426] border border-[#17181A]"
      : "bg-[#FFD426] text-[#17181A] border border-[#F2C313] shadow-[0_1px_2px_rgba(23,24,26,0.08)]";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[8px]",
        containerStyle,
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="size-[66%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="3.5"
          y="4.5"
          width="9"
          height="6.5"
          rx="1.75"
          fill="currentColor"
          fillOpacity={tone === "mono" ? 0.2 : 0.12}
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <rect
          x="11.5"
          y="13"
          width="9"
          height="6.5"
          rx="1.75"
          fill="currentColor"
          fillOpacity={tone === "mono" ? 0.2 : 0.12}
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M12.5 7.75H16.5L7.5 16.25H11.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function ZestLogo({
  variant = "horizontal",
  tone = "default",
  size = "md",
  className,
}: ZestLogoProps) {
  const textTone = tone === "inverse" ? "text-white" : "text-[#17181A] dark:text-[#F4F5F6]";

  if (variant === "mark") {
    return <ZestMark tone={tone} className={cn(MARK_SIZE[size], className)} />;
  }

  if (variant === "wordmark") {
    return (
      <span
        className={cn(
          "inline-flex items-baseline gap-1 font-display font-bold tracking-[-0.04em] select-none",
          WORDMARK_SIZE[size],
          textTone,
          className,
        )}
      >
        <span>{BRAND.name}</span>
        <span className="size-1.5 rounded-full bg-[#FFD426]" aria-hidden="true" />
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-2.5 py-1",
          tone === "inverse"
            ? "border-white/15 bg-white/10 text-white"
            : "border-[#DADCE0] bg-white text-[#17181A]",
          className,
        )}
      >
        <ZestMark tone={tone} className="size-5 rounded-[6px]" />
        <span className="font-display text-sm font-bold tracking-[-0.03em]">
          {BRAND.name}
        </span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <ZestMark tone={tone} className={MARK_SIZE[size]} />
      <span
        className={cn(
          "font-display font-bold tracking-[-0.04em]",
          WORDMARK_SIZE[size],
          textTone,
        )}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
