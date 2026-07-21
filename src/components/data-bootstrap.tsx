"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { configureClientDatabase } from "@/lib/client-db";
import { useDataStore } from "@/store/data-store";
import { configureTimerOwner, useTimerStore } from "@/store/timer-store";

export function DataBootstrap() {
  const { user, status } = useAuth();
  const userId = user?.id ?? null;
  const hydrate = useDataStore((state) => state.hydrate);
  const resetData = useDataStore((state) => state.reset);
  const sync = useDataStore((state) => state.sync);
  const hydrated = useDataStore((state) => state.hydrated);
  const projects = useDataStore((state) => state.projects);
  const selectedProjectId = useTimerStore((state) => state.selectedProjectId);
  const selectProject = useTimerStore((state) => state.selectProject);
  const timerStatus = useTimerStore((state) => state.status);

  useEffect(() => {
    let cancelled = false;
    const prepare = async () => {
      resetData();
      configureClientDatabase(userId);
      await configureTimerOwner(userId);
      if (!cancelled && userId && status === "authenticated") await hydrate();
    };
    void prepare();
    return () => {
      cancelled = true;
    };
  }, [hydrate, resetData, status, userId]);

  useEffect(() => {
    if (!hydrated || projects.length === 0) return;
    const selectedExists = projects.some((project) => project.id === selectedProjectId);
    if (!selectedExists && timerStatus === "idle") {
      selectProject(projects[0]?.id ?? null);
    }
  }, [hydrated, projects, selectedProjectId, selectProject, timerStatus]);

  useEffect(() => {
    if (!userId || !hydrated) return;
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
  }, [hydrated, sync, userId]);

  return null;
}
