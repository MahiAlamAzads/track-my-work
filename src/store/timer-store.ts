"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { getElapsedMs } from "@/lib/timer";

export type TimerStatus = "idle" | "running" | "paused";
export type TimerMode = "stopwatch" | "countdown";
export type PendingSessionSaveMode = "review" | "automatic";

export interface ProjectSnapshot {
  name: string;
  color: string;
}

export interface PendingSession {
  id: string;
  projectId: string;
  projectNameSnapshot: string;
  projectColorSnapshot: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  notes: string;
  saveMode: PendingSessionSaveMode;
}

interface TimerStore {
  status: TimerStatus;
  mode: TimerMode;
  countdownSeconds: number;
  sessionGoal: string;
  selectedProjectId: string | null;
  sessionStartedAt: number | null;
  activeStartedAt: number | null;
  accumulatedMs: number;
  pendingSession: PendingSession | null;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  selectProject: (projectId: string | null) => void;
  setMode: (mode: TimerMode) => void;
  setCountdownSeconds: (seconds: number) => void;
  setSessionGoal: (goal: string) => void;
  start: () => boolean;
  pause: () => void;
  resume: () => boolean;
  stop: (project: ProjectSnapshot) => PendingSession | null;
  finishCountdown: (project: ProjectSnapshot) => PendingSession | null;
  cancelStop: () => void;
  updatePendingNotes: (notes: string) => void;
  setPendingSaveMode: (saveMode: PendingSessionSaveMode) => void;
  completeSession: () => void;
  reset: () => void;
}

const DEFAULT_COUNTDOWN_SECONDS = 10 * 60;
const MIN_COUNTDOWN_SECONDS = 60;
const MAX_COUNTDOWN_SECONDS = 24 * 60 * 60;

let timerStorageOwnerId: string | null = null;
let suppressTimerStorageWrites = false;

const scopedTimerStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined" || !timerStorageOwnerId) return null;
    return window.localStorage.getItem(`${name}:${timerStorageOwnerId}`);
  },
  setItem: (name, value) => {
    if (typeof window === "undefined" || !timerStorageOwnerId || suppressTimerStorageWrites) return;
    window.localStorage.setItem(`${name}:${timerStorageOwnerId}`, value);
  },
  removeItem: (name) => {
    if (typeof window === "undefined" || !timerStorageOwnerId) return;
    window.localStorage.removeItem(`${name}:${timerStorageOwnerId}`);
  },
};

const initialActiveTimerState = {
  status: "idle" as TimerStatus,
  sessionStartedAt: null,
  activeStartedAt: null,
  accumulatedMs: 0,
  pendingSession: null,
};

function normalizeCountdownSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_COUNTDOWN_SECONDS;
  return Math.min(MAX_COUNTDOWN_SECONDS, Math.max(MIN_COUNTDOWN_SECONDS, Math.round(seconds)));
}

function createPendingSession(
  state: Pick<
    TimerStore,
    | "selectedProjectId"
    | "sessionStartedAt"
    | "sessionGoal"
    | "pendingSession"
  >,
  project: ProjectSnapshot,
  endedAt: number,
  durationSeconds: number,
  saveMode: PendingSessionSaveMode,
): PendingSession | null {
  if (!state.selectedProjectId || state.sessionStartedAt === null) return null;

  return {
    id: state.pendingSession?.id ?? crypto.randomUUID(),
    projectId: state.selectedProjectId,
    projectNameSnapshot: project.name,
    projectColorSnapshot: project.color,
    startedAt: new Date(state.sessionStartedAt).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
    durationSeconds,
    notes: state.pendingSession?.notes ?? state.sessionGoal.trim(),
    saveMode,
  };
}

export const useTimerStore = create<TimerStore>()(
  persist(
    (set, get) => ({
      ...initialActiveTimerState,
      mode: "stopwatch",
      countdownSeconds: DEFAULT_COUNTDOWN_SECONDS,
      sessionGoal: "",
      selectedProjectId: null,
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      selectProject: (projectId) => {
        if (get().status !== "idle") return;
        set({ selectedProjectId: projectId });
      },
      setMode: (mode) => {
        if (get().status !== "idle" || get().pendingSession) return;
        set({ mode });
      },
      setCountdownSeconds: (seconds) => {
        if (get().status !== "idle" || get().pendingSession) return;
        set({ countdownSeconds: normalizeCountdownSeconds(seconds) });
      },
      setSessionGoal: (goal) => {
        if (get().status !== "idle" || get().pendingSession) return;
        set({ sessionGoal: goal.slice(0, 160) });
      },
      start: () => {
        const state = get();
        if (!state.selectedProjectId || state.status !== "idle" || state.pendingSession) {
          return false;
        }
        if (state.mode === "countdown") {
          if (!state.sessionGoal.trim()) return false;
          if (state.countdownSeconds < MIN_COUNTDOWN_SECONDS) return false;
        }

        const now = Date.now();
        set({
          status: "running",
          sessionStartedAt: now,
          activeStartedAt: now,
          accumulatedMs: 0,
          pendingSession: null,
        });
        return true;
      },
      pause: () => {
        const state = get();
        if (state.status !== "running" || state.activeStartedAt === null) return;
        set({
          status: "paused",
          accumulatedMs: getElapsedMs(state),
          activeStartedAt: null,
        });
      },
      resume: () => {
        const state = get();
        if (!state.selectedProjectId || state.status !== "paused" || state.pendingSession) {
          return false;
        }
        set({ status: "running", activeStartedAt: Date.now() });
        return true;
      },
      stop: (project) => {
        const state = get();
        if (
          state.status === "idle" ||
          !state.selectedProjectId ||
          state.sessionStartedAt === null
        ) {
          return null;
        }

        const endedAt = Date.now();
        const durationSeconds = Math.max(1, Math.round(getElapsedMs(state, endedAt) / 1000));
        const pendingSession = createPendingSession(
          state,
          project,
          endedAt,
          durationSeconds,
          "review",
        );
        if (!pendingSession) return null;

        set({
          status: "paused",
          accumulatedMs: durationSeconds * 1000,
          activeStartedAt: null,
          pendingSession,
        });
        return pendingSession;
      },
      finishCountdown: (project) => {
        const state = get();
        if (
          state.mode !== "countdown" ||
          state.status !== "running" ||
          state.activeStartedAt === null ||
          state.sessionStartedAt === null ||
          !state.selectedProjectId ||
          state.pendingSession
        ) {
          return null;
        }

        const targetMs = normalizeCountdownSeconds(state.countdownSeconds) * 1000;
        const now = Date.now();
        if (getElapsedMs(state, now) < targetMs) return null;

        const activeMsNeeded = Math.max(0, targetMs - state.accumulatedMs);
        const targetReachedAt = Math.min(now, state.activeStartedAt + activeMsNeeded);
        const pendingSession = createPendingSession(
          state,
          project,
          targetReachedAt,
          Math.round(targetMs / 1000),
          "automatic",
        );
        if (!pendingSession) return null;

        set({
          status: "paused",
          accumulatedMs: targetMs,
          activeStartedAt: null,
          pendingSession,
        });
        return pendingSession;
      },
      cancelStop: () => set({ pendingSession: null }),
      updatePendingNotes: (notes) =>
        set((state) => ({
          pendingSession: state.pendingSession
            ? { ...state.pendingSession, notes }
            : null,
        })),
      setPendingSaveMode: (saveMode) =>
        set((state) => ({
          pendingSession: state.pendingSession
            ? { ...state.pendingSession, saveMode }
            : null,
        })),
      completeSession: () => set({ ...initialActiveTimerState, sessionGoal: "" }),
      reset: () => set({ ...initialActiveTimerState }),
    }),
    {
      name: "focuslog-timer",
      storage: createJSONStorage(() => scopedTimerStorage),
      skipHydration: true,
      partialize: (state) => ({
        status: state.status,
        mode: state.mode,
        countdownSeconds: state.countdownSeconds,
        sessionGoal: state.sessionGoal,
        selectedProjectId: state.selectedProjectId,
        sessionStartedAt: state.sessionStartedAt,
        activeStartedAt: state.activeStartedAt,
        accumulatedMs: state.accumulatedMs,
        pendingSession: state.pendingSession,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);


export async function configureTimerOwner(ownerId: string | null): Promise<void> {
  if (timerStorageOwnerId === ownerId && useTimerStore.getState().hasHydrated) return;

  suppressTimerStorageWrites = true;
  try {
    timerStorageOwnerId = ownerId;
    useTimerStore.setState({
      ...initialActiveTimerState,
      mode: "stopwatch",
      countdownSeconds: DEFAULT_COUNTDOWN_SECONDS,
      sessionGoal: "",
      selectedProjectId: null,
      hasHydrated: !ownerId,
    });
    if (ownerId) await useTimerStore.persist.rehydrate();
  } finally {
    suppressTimerStorageWrites = false;
  }
}
