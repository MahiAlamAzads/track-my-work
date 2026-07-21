"use client";

import { useEffect } from "react";
import { getSyncSecret } from "@/lib/sync-client";
import { useDataStore } from "@/store/data-store";
import { useTimerStore } from "@/store/timer-store";

export function DataBootstrap() {
  const hydrate = useDataStore((state) => state.hydrate);
  const sync = useDataStore((state) => state.sync);
  const hydrated = useDataStore((state) => state.hydrated);
  const projects = useDataStore((state) => state.projects);
  const selectedProjectId = useTimerStore((state) => state.selectedProjectId);
  const selectProject = useTimerStore((state) => state.selectProject);
  const status = useTimerStore((state) => state.status);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated || projects.length === 0) return;
    const selectedExists = projects.some((project) => project.id === selectedProjectId);
    if (!selectedExists && status === "idle") {
      selectProject(projects[0]?.id ?? null);
    }
  }, [hydrated, projects, selectedProjectId, selectProject, status]);

  useEffect(() => {
    if (!hydrated || !getSyncSecret()) return;

    const runSync = () => {
      if (navigator.onLine) void sync().catch(() => undefined);
    };

    runSync();
    const interval = window.setInterval(runSync, 60_000);
    window.addEventListener("online", runSync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", runSync);
    };
  }, [hydrated, sync]);

  return null;
}
