"use client";

import { create } from "zustand";
import {
  getAllProjects,
  getAllSessions,
  saveProject,
  saveSession,
} from "@/lib/client-db";
import { PROJECT_COLORS } from "@/lib/constants";
import { syncNow } from "@/lib/sync-client";
import type { ProjectRecord, WorkSessionRecord } from "@/types/domain";

interface ProjectInput {
  name: string;
  color: string;
  description?: string;
}

interface SessionInput {
  id: string;
  projectId: string;
  projectNameSnapshot: string;
  projectColorSnapshot: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  notes?: string;
}

type CloudSyncStatus = "idle" | "syncing" | "synced" | "error";

interface DataStore {
  projects: ProjectRecord[];
  sessions: WorkSessionRecord[];
  hydrated: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  hydrate: () => Promise<void>;
  reset: () => void;
  createProject: (input: ProjectInput) => Promise<ProjectRecord>;
  updateProject: (id: string, input: ProjectInput) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  addSession: (input: SessionInput) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  sync: () => Promise<void>;
}

function sortProjects(projects: ProjectRecord[]) {
  return projects
    .filter((project) => !project.deletedAt)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sortSessions(sessions: WorkSessionRecord[]) {
  return sessions
    .filter((session) => !session.deletedAt)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

async function loadRecords() {
  const [allProjects, allSessions] = await Promise.all([getAllProjects(), getAllSessions()]);
  return {
    projects: sortProjects(allProjects),
    sessions: sortSessions(allSessions),
  };
}

export const useDataStore = create<DataStore>((set, get) => ({
  projects: [],
  sessions: [],
  hydrated: false,
  syncStatus: "idle",
  syncError: null,
  lastSyncedAt: null,
  reset: () => set({
    projects: [],
    sessions: [],
    hydrated: false,
    syncStatus: "idle",
    syncError: null,
    lastSyncedAt: null,
  }),
  hydrate: async () => {
    try {
      let records = await loadRecords();
      if (records.projects.length === 0) {
        const now = new Date().toISOString();
        const defaultProject: ProjectRecord = {
          id: crypto.randomUUID(),
          name: "Personal",
          color: PROJECT_COLORS[0],
          description: "Everyday focused work",
          clientUpdatedAt: now,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          syncStatus: "pending",
        };
        await saveProject(defaultProject);
        records = await loadRecords();
      }
      set({ ...records, hydrated: true });
    } catch (error) {
      console.error("Failed to hydrate local data", error);
      set({ hydrated: true });
    }
  },
  createProject: async (input) => {
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      color: input.color,
      description: input.description?.trim() || null,
      clientUpdatedAt: now,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      syncStatus: "pending",
    };
    await saveProject(project);
    set((state) => ({ projects: sortProjects([...state.projects, project]) }));
    return project;
  },
  updateProject: async (id, input) => {
    const existing = get().projects.find((project) => project.id === id);
    if (!existing) throw new Error("Project not found.");
    const now = new Date().toISOString();
    const updated: ProjectRecord = {
      ...existing,
      name: input.name.trim(),
      color: input.color,
      description: input.description?.trim() || null,
      clientUpdatedAt: now,
      updatedAt: now,
      syncStatus: "pending",
    };
    await saveProject(updated);
    set((state) => ({
      projects: sortProjects(state.projects.map((project) => (project.id === id ? updated : project))),
    }));
  },
  deleteProject: async (id) => {
    const existing = get().projects.find((project) => project.id === id);
    if (!existing) return;
    const now = new Date().toISOString();
    await saveProject({
      ...existing,
      deletedAt: now,
      clientUpdatedAt: now,
      updatedAt: now,
      syncStatus: "pending",
    });
    set((state) => ({ projects: state.projects.filter((project) => project.id !== id) }));
  },
  addSession: async (input) => {
    const now = new Date().toISOString();
    const session: WorkSessionRecord = {
      ...input,
      notes: input.notes?.trim() || null,
      clientUpdatedAt: now,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      syncStatus: "pending",
    };
    await saveSession(session);
    set((state) => ({
      sessions: sortSessions([session, ...state.sessions.filter((item) => item.id !== session.id)]),
    }));
  },
  deleteSession: async (id) => {
    const existing = get().sessions.find((session) => session.id === id);
    if (!existing) return;
    const now = new Date().toISOString();
    await saveSession({
      ...existing,
      deletedAt: now,
      clientUpdatedAt: now,
      updatedAt: now,
      syncStatus: "pending",
    });
    set((state) => ({ sessions: state.sessions.filter((session) => session.id !== id) }));
  },
  sync: async () => {
    if (get().syncStatus === "syncing") return;
    set({ syncStatus: "syncing", syncError: null });
    try {
      await syncNow();
      const records = await loadRecords();
      set({
        ...records,
        syncStatus: "synced",
        syncError: null,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cloud sync failed.";
      set({ syncStatus: "error", syncError: message });
      throw error;
    }
  },
}));
