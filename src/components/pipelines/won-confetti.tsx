"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/motion";

interface WonConfettiProps {
  /** Incrementing numeric token triggers a single burst under 900ms. */
  burstKey: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
}

const COLORS = ["#FFD426", "#FFD426", "#17181A", "#F2C313", "#FFF5CC", "#17181A"];
const DURATION_MS = 850;
const PARTICLE_COUNT = 36;

/**
 * Tasteful canvas confetti burst (< 900ms) fired once when a deal moves to Won.
 * Automatically disabled when `prefers-reduced-motion` is active and never blocks input.
 */
export function WonConfetti({ burstKey }: WonConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (burstKey <= 0 || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const originX = width * 0.55;
    const originY = height * 0.35;

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const angle = -Math.PI / 2 + ((i / PARTICLE_COUNT) - 0.5) * 1.9 + (Math.random() - 0.5) * 0.25;
      const speed = 260 + Math.random() * 280;
      return {
        x: originX + (Math.random() - 0.5) * 48,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 4,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        color: COLORS[i % COLORS.length],
      };
    });

    let rafId = 0;
    const start = performance.now();
    let prev = start;

    const frame = (now: number) => {
      const elapsed = now - start;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      ctx.clearRect(0, 0, width, height);
      const progress = Math.min(1, elapsed / DURATION_MS);
      const alpha = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35;

      for (const p of particles) {
        p.vy += 680 * dt;
        p.vx *= 1 - 0.9 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }

      if (elapsed < DURATION_MS) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, reducedMotion]);

  if (reducedMotion || burstKey <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
