"use client";

import { useEffect, useState } from "react";
import { getElapsedMs } from "@/lib/timer";
import { useTimerStore } from "@/store/timer-store";

export function useLiveElapsed(): number {
  const status = useTimerStore((state) => state.status);
  const activeStartedAt = useTimerStore((state) => state.activeStartedAt);
  const accumulatedMs = useTimerStore((state) => state.accumulatedMs);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status !== "running") return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [status, activeStartedAt, accumulatedMs]);

  return getElapsedMs({ status, activeStartedAt, accumulatedMs }, now);
}
