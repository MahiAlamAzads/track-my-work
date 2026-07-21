"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Clock3, Hourglass, Pause, Play, Plus, RotateCcw, Square } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProjectDialog } from "@/components/projects/project-dialog";
import { ProgressRing } from "@/components/timer/progress-ring";
import { SessionCompleteDialog } from "@/components/timer/session-complete-dialog";
import { useLiveElapsed } from "@/hooks/use-live-elapsed";
import { formatDuration, formatStopwatch } from "@/lib/timer";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/store/data-store";
import { useTimerStore, type ProjectSnapshot } from "@/store/timer-store";
import { useToastStore } from "@/store/toast-store";

const COUNTDOWN_PRESETS = [10, 25, 45, 60];

export function TimerCard() {
  const projects = useDataStore((state) => state.projects);
  const addSession = useDataStore((state) => state.addSession);
  const dataHydrated = useDataStore((state) => state.hydrated);
  const status = useTimerStore((state) => state.status);
  const mode = useTimerStore((state) => state.mode);
  const countdownSeconds = useTimerStore((state) => state.countdownSeconds);
  const sessionGoal = useTimerStore((state) => state.sessionGoal);
  const selectedProjectId = useTimerStore((state) => state.selectedProjectId);
  const pendingSession = useTimerStore((state) => state.pendingSession);
  const timerHydrated = useTimerStore((state) => state.hasHydrated);
  const selectProject = useTimerStore((state) => state.selectProject);
  const setMode = useTimerStore((state) => state.setMode);
  const setCountdownSeconds = useTimerStore((state) => state.setCountdownSeconds);
  const setSessionGoal = useTimerStore((state) => state.setSessionGoal);
  const start = useTimerStore((state) => state.start);
  const pause = useTimerStore((state) => state.pause);
  const resume = useTimerStore((state) => state.resume);
  const stop = useTimerStore((state) => state.stop);
  const finishCountdown = useTimerStore((state) => state.finishCountdown);
  const setPendingSaveMode = useTimerStore((state) => state.setPendingSaveMode);
  const completeSession = useTimerStore((state) => state.completeSession);
  const reset = useTimerStore((state) => state.reset);
  const showToast = useToastStore((state) => state.show);
  const elapsedMs = useLiveElapsed();
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const autoSavingSessionId = useRef<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId),
    [projects, selectedProjectId],
  );

  const projectSnapshot = useMemo<ProjectSnapshot>(() => ({
    name: selectedProject?.name ?? "Unknown project",
    color: selectedProject?.color ?? "#64748b",
  }), [selectedProject?.color, selectedProject?.name]);
  const targetMs = countdownSeconds * 1000;
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const displayMs = mode === "countdown"
    ? Math.ceil(remainingMs / 1000) * 1000
    : elapsedMs;
  const timerLocked = status !== "idle" || Boolean(pendingSession);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (status !== "running") return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [status]);

  useEffect(() => {
    if (
      !dataHydrated ||
      mode !== "countdown" ||
      status !== "running" ||
      pendingSession ||
      elapsedMs < targetMs
    ) {
      return;
    }

    finishCountdown(projectSnapshot);
  }, [dataHydrated, elapsedMs, finishCountdown, mode, pendingSession, projectSnapshot, status, targetMs]);

  useEffect(() => {
    if (!dataHydrated || !pendingSession || pendingSession.saveMode !== "automatic") return;
    if (autoSavingSessionId.current === pendingSession.id) return;

    autoSavingSessionId.current = pendingSession.id;
    void addSession({
      id: pendingSession.id,
      projectId: pendingSession.projectId,
      projectNameSnapshot: pendingSession.projectNameSnapshot,
      projectColorSnapshot: pendingSession.projectColorSnapshot,
      startedAt: pendingSession.startedAt,
      endedAt: pendingSession.endedAt,
      durationSeconds: pendingSession.durationSeconds,
      notes: pendingSession.notes,
    }).then(() => {
      completeSession();
      showToast({
        title: "Focus goal complete",
        description: `${formatDuration(pendingSession.durationSeconds, true)} saved automatically to ${pendingSession.projectNameSnapshot}.`,
      });
    }).catch((error) => {
      setPendingSaveMode("review");
      showToast({
        title: "Automatic save needs attention",
        description: error instanceof Error ? error.message : "Review the session and save it manually.",
        variant: "error",
      });
    }).finally(() => {
      autoSavingSessionId.current = null;
    });
  }, [addSession, completeSession, dataHydrated, pendingSession, setPendingSaveMode, showToast]);

  function attemptStart() {
    if (!selectedProjectId) {
      showToast({
        title: "Choose a project first",
        description: "Create or select the project you are working on.",
        variant: "error",
      });
      return;
    }
    if (mode === "countdown" && !sessionGoal.trim()) {
      showToast({
        title: "Add a focus goal",
        description: "For example: I will read a book.",
        variant: "error",
      });
      return;
    }
    if (!start()) {
      showToast({
        title: "Timer could not start",
        description: "Check the selected project and countdown duration.",
        variant: "error",
      });
    }
  }

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, button, [role='dialog'], [contenteditable='true']")) return;
      if (pendingSession) return;
      event.preventDefault();
      if (status === "running") pause();
      else if (status === "paused") resume();
      else attemptStart();
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  });

  function handlePrimaryAction() {
    if (status === "running") {
      pause();
      return;
    }
    if (status === "paused") {
      resume();
      return;
    }
    attemptStart();
  }

  function handleStop() {
    stop(projectSnapshot);
  }

  function getStatusMessage() {
    if (mode === "countdown") {
      if (status === "running") {
        return `${formatDuration(countdownSeconds, true)} focus goal · saves automatically at zero.`;
      }
      if (status === "paused") {
        return `Paused with ${formatDuration(Math.ceil(remainingMs / 1000), true)} remaining.`;
      }
      return "Set one clear goal. The completed session saves automatically at zero.";
    }

    if (status === "running") return "Stay with the task. You can log the outcome when finished.";
    if (status === "paused") return "Paused. Resume when you are ready.";
    return "Press Space or start when you are ready.";
  }

  if (!dataHydrated || !timerHydrated) {
    return <Card className="min-h-[480px] animate-pulse bg-muted/40" />;
  }

  return (
    <>
      <Card className="relative overflow-hidden border-border/70">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-primary/[0.07] to-transparent" />
        <div className="relative flex min-h-[540px] flex-col items-center justify-between p-5 sm:min-h-[580px] sm:p-8">
          <div className="flex w-full items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Current focus</p>
              <p className="mt-1 text-sm text-muted-foreground">One project. One clear session.</p>
            </div>
            <span className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-medium capitalize",
              status === "running" && "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
              status === "paused" && "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
              status === "idle" && "bg-muted text-muted-foreground",
            )}>
              {status}
            </span>
          </div>

          <div className="flex w-full flex-1 flex-col items-center justify-center py-6">
            <DropdownMenu>
              <DropdownMenuTrigger asChild disabled={timerLocked}>
                <Button variant="ghost" className="mb-4 max-w-full rounded-full px-3 text-muted-foreground hover:text-foreground">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: selectedProject?.color ?? "#94a3b8" }} />
                  <span className="max-w-[220px] truncate">{selectedProject?.name ?? "Select a project"}</span>
                  <ChevronDown className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-64">
                {projects.map((project) => (
                  <DropdownMenuItem key={project.id} onSelect={() => selectProject(project.id)}>
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: project.color }} />
                    <span className="truncate">{project.name}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem onSelect={() => setProjectDialogOpen(true)} className="mt-1 border-t border-border pt-2.5 text-primary">
                  <Plus /> New project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="mb-5 grid w-full max-w-xs grid-cols-2 rounded-xl bg-muted/70 p-1">
              <button
                type="button"
                onClick={() => setMode("stopwatch")}
                disabled={timerLocked}
                className={cn(
                  "flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
                  mode === "stopwatch" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Clock3 className="size-4" /> Stopwatch
              </button>
              <button
                type="button"
                onClick={() => setMode("countdown")}
                disabled={timerLocked}
                className={cn(
                  "flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
                  mode === "countdown" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Hourglass className="size-4" /> Focus timer
              </button>
            </div>

            {mode === "countdown" ? (
              <div className="mb-5 w-full max-w-md space-y-3 rounded-2xl border border-border/70 bg-background/70 p-3.5 shadow-sm">
                <div className="space-y-1.5">
                  <Label htmlFor="focus-goal" className="text-xs">What will you finish?</Label>
                  <Input
                    id="focus-goal"
                    value={sessionGoal}
                    onChange={(event) => setSessionGoal(event.target.value)}
                    placeholder="I will read a book"
                    disabled={timerLocked}
                    maxLength={160}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {COUNTDOWN_PRESETS.map((minutes) => (
                    <Button
                      key={minutes}
                      type="button"
                      size="sm"
                      variant={countdownSeconds === minutes * 60 ? "secondary" : "outline"}
                      onClick={() => setCountdownSeconds(minutes * 60)}
                      disabled={timerLocked}
                      className="flex-1"
                    >
                      {minutes}m
                    </Button>
                  ))}
                  <div className="relative min-w-24 flex-[1.25]">
                    <Input
                      aria-label="Custom countdown minutes"
                      type="number"
                      min={1}
                      max={1440}
                      step={1}
                      value={Math.round(countdownSeconds / 60)}
                      onChange={(event) => {
                        const minutes = Number(event.target.value);
                        if (Number.isFinite(minutes) && minutes > 0) {
                          setCountdownSeconds(minutes * 60);
                        }
                      }}
                      disabled={timerLocked}
                      className="h-9 pr-10 text-center"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">min</span>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="relative grid place-items-center">
              <ProgressRing
                elapsedMs={elapsedMs}
                running={status === "running"}
                targetMs={mode === "countdown" ? targetMs : undefined}
              />
              <AnimatePresence mode="wait">
                <motion.p
                  key={`${mode}-${Math.floor(displayMs / 1000)}`}
                  initial={{ opacity: 0.75 }}
                  animate={{ opacity: 1 }}
                  className="absolute whitespace-nowrap font-mono text-[2rem] font-semibold tracking-[-0.08em] tabular-nums sm:text-[2.75rem]"
                  aria-live="off"
                >
                  {formatStopwatch(displayMs)}
                </motion.p>
              </AnimatePresence>
            </div>

            <p className="mt-6 max-w-md text-center text-sm text-muted-foreground">
              {getStatusMessage()}
            </p>
          </div>

          <div className="flex w-full flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-2.5">
              <Button size="lg" onClick={handlePrimaryAction} className="min-w-32">
                {status === "running" ? <Pause /> : <Play />}
                {status === "running" ? "Pause" : status === "paused" ? "Resume" : "Start"}
              </Button>
              {status !== "idle" ? (
                <Button size="lg" variant="outline" onClick={handleStop}>
                  <Square /> Stop
                </Button>
              ) : null}
              {status !== "idle" ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="icon" variant="ghost" aria-label="Reset timer"><RotateCcw /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reset this timer?</AlertDialogTitle>
                      <AlertDialogDescription>The current elapsed time will be discarded and cannot be restored.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep timer</AlertDialogCancel>
                      <AlertDialogAction onClick={reset}>Reset timer</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </div>
            <a href="/projects" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Manage projects
            </a>
          </div>
        </div>
      </Card>

      <ProjectDialog
        open={projectDialogOpen}
        onOpenChange={setProjectDialogOpen}
        onCreated={(project) => selectProject(project.id)}
      />
      <SessionCompleteDialog />
    </>
  );
}
