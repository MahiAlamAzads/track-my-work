import { describe, expect, it } from "vitest";
import { calculateFocusStats } from "@/lib/stats";
import type { WorkSessionRecord } from "@/types/domain";

function session(startedAt: string, durationSeconds: number): WorkSessionRecord {
  return {
    id: crypto.randomUUID(),
    projectId: "p1",
    projectNameSnapshot: "Project",
    projectColorSnapshot: "#000000",
    startedAt,
    endedAt: startedAt,
    durationSeconds,
    notes: null,
    clientUpdatedAt: startedAt,
    deletedAt: null,
    createdAt: startedAt,
    updatedAt: startedAt,
    syncStatus: "synced",
  };
}

describe("focus stats", () => {
  it("calculates totals and consecutive-day streak", () => {
    const now = new Date(2026, 6, 21, 18, 0, 0);
    const sessions = [
      session(new Date(2026, 6, 21, 9).toISOString(), 3600),
      session(new Date(2026, 6, 20, 9).toISOString(), 1800),
      session(new Date(2026, 6, 19, 9).toISOString(), 900),
    ];
    const stats = calculateFocusStats(sessions, now);
    expect(stats.todaySeconds).toBe(3600);
    expect(stats.weekSeconds).toBe(5400);
    expect(stats.totalSessions).toBe(3);
    expect(stats.currentStreak).toBe(3);
  });
});
