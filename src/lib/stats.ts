import type { WorkSessionRecord } from "@/types/domain";

export interface FocusStats {
  todaySeconds: number;
  weekSeconds: number;
  totalSessions: number;
  currentStreak: number;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const result = startOfDay(date);
  result.setDate(result.getDate() + mondayOffset);
  return result;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function calculateFocusStats(
  sessions: WorkSessionRecord[],
  now = new Date(),
): FocusStats {
  const activeSessions = sessions.filter((session) => !session.deletedAt);
  const todayStart = startOfDay(now).getTime();
  const weekStart = startOfWeek(now).getTime();

  let todaySeconds = 0;
  let weekSeconds = 0;
  const activeDays = new Set<string>();

  for (const session of activeSessions) {
    const startedAt = new Date(session.startedAt);
    const startedMs = startedAt.getTime();
    if (startedMs >= todayStart) todaySeconds += session.durationSeconds;
    if (startedMs >= weekStart) weekSeconds += session.durationSeconds;
    activeDays.add(dayKey(startedAt));
  }

  const cursor = startOfDay(now);
  if (!activeDays.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let currentStreak = 0;
  while (activeDays.has(dayKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    todaySeconds,
    weekSeconds,
    totalSessions: activeSessions.length,
    currentStreak,
  };
}
