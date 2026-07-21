import { describe, expect, it } from "vitest";
import { formatDuration, formatStopwatch, getElapsedMs, getRemainingMs } from "@/lib/timer";

describe("timer helpers", () => {
  it("calculates running elapsed time", () => {
    expect(getElapsedMs({ status: "running", activeStartedAt: 1_000, accumulatedMs: 5_000 }, 4_000)).toBe(8_000);
  });

  it("returns accumulated time while paused", () => {
    expect(getElapsedMs({ status: "paused", activeStartedAt: null, accumulatedMs: 12_000 }, 99_000)).toBe(12_000);
  });

  it("calculates countdown time remaining", () => {
    expect(getRemainingMs(
      { status: "running", activeStartedAt: 1_000, accumulatedMs: 60_000 },
      600,
      31_000,
    )).toBe(510_000);
  });

  it("never returns a negative countdown", () => {
    expect(getRemainingMs(
      { status: "running", activeStartedAt: 1_000, accumulatedMs: 599_000 },
      600,
      5_000,
    )).toBe(0);
  });

  it("formats stopwatch output", () => {
    expect(formatStopwatch(8_142_000)).toBe("02 : 15 : 42");
  });

  it("formats compact durations", () => {
    expect(formatDuration(8_100, true)).toBe("2h 15m");
  });
});
