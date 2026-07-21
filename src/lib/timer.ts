export interface TimerSnapshot {
  status: "idle" | "running" | "paused";
  activeStartedAt: number | null;
  accumulatedMs: number;
}

export function getElapsedMs(timer: TimerSnapshot, now = Date.now()): number {
  if (timer.status !== "running" || timer.activeStartedAt === null) {
    return Math.max(0, timer.accumulatedMs);
  }

  return Math.max(0, timer.accumulatedMs + (now - timer.activeStartedAt));
}

export function getRemainingMs(
  timer: TimerSnapshot,
  targetSeconds: number,
  now = Date.now(),
): number {
  const targetMs = Math.max(0, targetSeconds) * 1000;
  return Math.max(0, targetMs - getElapsedMs(timer, now));
}

export function formatStopwatch(totalMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, totalMs) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(" : ");
}

export function formatDuration(totalSeconds: number, compact = false): string {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  if (compact) {
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return `${seconds}s`;
  }

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hr${hours === 1 ? "" : "s"}`);
  if (minutes > 0) parts.push(`${minutes} min`);
  if (hours === 0 && minutes === 0) parts.push(`${seconds} sec`);
  return parts.join(" ");
}
