"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useSpring,
} from "motion/react";

import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * 60fps HTML5 canvas dot-matrix grid for Hero & Closing CTA backdrops.
 * Dots shift smoothly from subtle Light Grey (#CBD5E1) into Sky Blue (#FFD426)
 * and Signal Yellow (#FFD426) ripples near the pointer.
 */
export function DotMatrixCanvas({
  className,
  intensity = "normal",
}: {
  className?: string;
  intensity?: "normal" | "subtle";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let inView = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const pointer = { x: -9999, y: -9999, targetX: -9999, targetY: -9999, active: false };
    let energy = 0;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const gap = isMobile ? 34 : 26;
      const cols = Math.ceil(width / gap) + 1;
      const rows = Math.ceil(height / gap) + 1;
      const offsetX = (width - (cols - 1) * gap) * 0.5;
      const offsetY = (height - (rows - 1) * gap) * 0.5;

      // Smooth pointer tracking
      pointer.x += (pointer.targetX - pointer.x) * 0.14;
      pointer.y += (pointer.targetY - pointer.y) * 0.14;
      const targetEnergy = pointer.active ? 1 : 0;
      energy += (targetEnergy - energy) * 0.08;

      // Ambient drifting wave center so canvas stays gently alive even before pointer hover
      const ambientX = width * (0.68 + Math.cos(timeSec * 0.35) * 0.12);
      const ambientY = height * (0.42 + Math.sin(timeSec * 0.45) * 0.12);
      const radiusLimit = intensity === "subtle" ? 175 : 215;

      for (let r = 0; r < rows; r++) {
        const y = offsetY + r * gap;
        for (let c = 0; c < cols; c++) {
          const x = offsetX + c * gap;

          const distPointer = pointer.active || energy > 0.04
            ? Math.hypot(x - pointer.x, y - pointer.y)
            : 9999;
          const distAmbient = reducedMotion
            ? 9999
            : Math.hypot(x - ambientX, y - ambientY);

          const pProx = Math.max(0, 1 - distPointer / radiusLimit) * energy;
          const aProx = reducedMotion
            ? 0
            : Math.max(0, 1 - distAmbient / 220) * (intensity === "subtle" ? 0.25 : 0.35);

          const combined = Math.min(1, Math.max(pProx, aProx * 0.55));
          const radius = 1.15 + combined * 1.65;

          if (pProx > 0.48) {
            // Core cursor ripple: Signal Yellow #FFD426 with Light Blue transition
            ctx.fillStyle = `rgba(250, 204, 21, ${(0.38 + pProx * 0.58).toFixed(3)})`;
          } else if (combined > 0.08) {
            // Outer ripple & ambient wave: Sky Blue #FFD426
            ctx.fillStyle = `rgba(56, 189, 248, ${(0.22 + combined * 0.56).toFixed(3)})`;
          } else {
            // Baseline Swiss light-grey dot
            ctx.fillStyle = "rgba(138, 148, 166, 0.28)";
          }

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      if (!inView || reducedMotion) return;
      drawFrame(now * 0.001);
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        pointer.targetX = e.clientX - rect.left;
        pointer.targetY = e.clientY - rect.top;
        if (!pointer.active) {
          pointer.x = pointer.targetX;
          pointer.y = pointer.targetY;
          pointer.active = true;
        }
      } else {
        pointer.active = false;
      }
    };

    const ro = new ResizeObserver(() => {
      syncSize();
      if (reducedMotion) drawFrame(0);
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView && !reducedMotion && rafId === 0) {
          rafId = window.requestAnimationFrame(tick);
        } else if (!inView && rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.01 },
    );
    io.observe(canvas);

    syncSize();
    if (reducedMotion) {
      drawFrame(0);
    } else {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [intensity, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
    />
  );
}

/**
 * Tactile magnetic pull container for primary & secondary CTAs.
 * Smoothly pulls up to 5px toward pointer on fine-pointer desktop and scales cleanly on tap.
 */
export function MagneticWrap({
  children,
  className,
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.35 });
  const y = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.35 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = Math.max(-6, Math.min(6, (e.clientX - (rect.left + rect.width / 2)) * strength));
    const dy = Math.max(-5, Math.min(5, (e.clientY - (rect.top + rect.height / 2)) * strength));
    rawX.set(dx);
    rawY.set(dy);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={reducedMotion ? undefined : { x, y }}
      whileTap={reducedMotion ? undefined : { scale: 0.97 }}
      className={cn("inline-flex", className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * Interactive Bento/feature card with cursor-tracking radial Yellow/Sky-Blue
 * spotlight along the hairline border and subtle elevated surface glow.
 */
export function SpotlightCard({
  children,
  className,
  accent = "mixed",
}: {
  children: ReactNode;
  className?: string;
  accent?: "yellow" | "blue" | "mixed";
}) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const glowGradient =
    accent === "yellow"
      ? `radial-gradient(260px circle at ${coords.x}px ${coords.y}px, rgba(250, 204, 21, 0.22), transparent 72%)`
      : accent === "blue"
        ? `radial-gradient(260px circle at ${coords.x}px ${coords.y}px, rgba(56, 189, 248, 0.2), transparent 72%)`
        : `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, rgba(250, 204, 21, 0.18), rgba(56, 189, 248, 0.12) 45%, transparent 74%)`;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={cn(
        "group relative overflow-hidden rounded-[18px] border border-[#DADCE0] bg-white transition-colors duration-200 hover:border-[#CBD3DF] shadow-[0_1px_2px_rgba(14,17,22,0.03)]",
        className,
      )}
    >
      {!reducedMotion ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 transition-opacity duration-200",
            coords.active ? "opacity-100" : "opacity-0",
          )}
          style={{ background: glowGradient }}
        />
      ) : null}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Masked line-by-line headline reveal (y: 40 -> 0, opacity: 0 -> 1, 80ms stagger).
 */
export function MaskedLineReveal({
  lines,
  className,
  highlightIndices = [],
}: {
  lines: readonly string[];
  className?: string;
  highlightIndices?: readonly number[];
}) {
  const reducedMotion = useReducedMotion();

  return (
    <span className={cn("inline-flex flex-col", className)}>
      {lines.map((line, i) => {
        const isHighlighted = highlightIndices.includes(i);
        return (
          <span key={line} className="overflow-hidden pb-1">
            <motion.span
              className={cn(
                "block",
                isHighlighted &&
                  "relative inline-block rounded-[10px] bg-[#FFF5CC] px-2.5 py-0.5 text-[#17181A] ring-1 ring-[#F2C313]",
              )}
              initial={reducedMotion ? false : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={
                reducedMotion
                  ? { duration: 0.01 }
                  : {
                      duration: 0.56,
                      delay: 0.08 * i,
                      ease: EASING.emphasizedOut,
                    }
              }
            >
              {line}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Viewport-triggered tabular number count-up helper for real metrics & prices.
 */
export function AnimatedMetricValue({
  value,
  prefix = "",
  suffix = "",
  locale = "en-IN",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reducedMotion || !inView) return;
    const controls = animate(0, value, {
      duration: 0.72,
      ease: EASING.emphasizedOut,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, reducedMotion, value]);

  const rendered = reducedMotion || !inView ? value : display;

  return (
    <span ref={ref} className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {rendered.toLocaleString(locale)}
      {suffix}
    </span>
  );
}
