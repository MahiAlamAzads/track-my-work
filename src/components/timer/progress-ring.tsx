"use client";

import { cn } from "@/lib/utils";

interface ProgressRingProps {
  elapsedMs: number;
  running: boolean;
  targetMs?: number;
}

export function ProgressRing({ elapsedMs, running, targetMs }: ProgressRingProps) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const progress = targetMs && targetMs > 0
    ? Math.min(1, elapsedMs / targetMs)
    : (elapsedMs % 60_000) / 60_000;
  const offset = circumference * (1 - progress);

  return (
    <div className="relative grid size-32 place-items-center sm:size-36" aria-hidden="true">
      <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 104 104">
        <circle cx="52" cy="52" r={radius} fill="none" stroke="currentColor" strokeWidth="3" className="text-muted" />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("text-primary transition-[stroke-dashoffset] duration-300", running && "drop-shadow-[0_0_6px_rgba(91,124,250,0.45)]")}
        />
      </svg>
      <div className={cn("size-3 rounded-full bg-muted-foreground/30", running && "animate-pulse bg-primary")} />
    </div>
  );
}
