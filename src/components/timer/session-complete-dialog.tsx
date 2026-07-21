"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Cloud, LoaderCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDuration } from "@/lib/timer";
import { useDataStore } from "@/store/data-store";
import { useTimerStore } from "@/store/timer-store";
import { useToastStore } from "@/store/toast-store";

export function SessionCompleteDialog() {
  const addSession = useDataStore((state) => state.addSession);
  const pending = useTimerStore((state) => state.pendingSession);
  const cancelStop = useTimerStore((state) => state.cancelStop);
  const completeSession = useTimerStore((state) => state.completeSession);
  const updatePendingNotes = useTimerStore((state) => state.updatePendingNotes);
  const showToast = useToastStore((state) => state.show);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [submitting, setSubmitting] = useState(false);
  const saveIndicatorTimer = useRef<number | null>(null);
  const notes = pending?.notes ?? "";
  const open = Boolean(pending && pending.saveMode !== "automatic");

  useEffect(() => () => {
    if (saveIndicatorTimer.current !== null) {
      window.clearTimeout(saveIndicatorTimer.current);
    }
  }, []);

  function handleNotesChange(value: string) {
    updatePendingNotes(value);
    setSaveState("saving");
    if (saveIndicatorTimer.current !== null) {
      window.clearTimeout(saveIndicatorTimer.current);
    }
    saveIndicatorTimer.current = window.setTimeout(() => {
      setSaveState("saved");
      saveIndicatorTimer.current = null;
    }, 700);
  }

  async function handleSave() {
    if (!pending) return;
    setSubmitting(true);
    try {
      await addSession({
        id: pending.id,
        projectId: pending.projectId,
        projectNameSnapshot: pending.projectNameSnapshot || "Unknown project",
        projectColorSnapshot: pending.projectColorSnapshot || "#64748b",
        startedAt: pending.startedAt,
        endedAt: pending.endedAt,
        durationSeconds: pending.durationSeconds,
        notes,
      });
      completeSession();
      showToast({
        title: "Session saved",
        description: `${formatDuration(pending.durationSeconds, true)} added to ${pending.projectNameSnapshot || "Unknown project"}.`,
      });
    } catch (error) {
      showToast({
        title: "Session was not saved",
        description: error instanceof Error ? error.message : "Your draft is still available.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !submitting) cancelStop();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-xl">
        <DialogHeader>
          <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
            <Check className="size-5" />
          </div>
          <DialogTitle>Session complete</DialogTitle>
          <DialogDescription>Capture the outcome while it is still fresh.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-muted/55 p-4">
          <div>
            <p className="text-xs text-muted-foreground">Project</p>
            <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: pending?.projectColorSnapshot ?? "#64748b" }} />
              <span className="truncate">{pending?.projectNameSnapshot ?? "Unknown project"}</span>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Duration</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{formatDuration(pending?.durationSeconds ?? 0, true)}</p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="session-notes">What did you complete?</Label>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              {saveState === "saving" ? <LoaderCircle className="size-3 animate-spin" /> : <Cloud className="size-3" />}
              {saveState === "saving" ? "Saving draft…" : "Draft saved"}
            </span>
          </div>
          <Textarea
            id="session-notes"
            value={notes}
            onChange={(event) => handleNotesChange(event.target.value)}
            onBlur={() => setSaveState("saved")}
            placeholder={"Finished login page\nAdded dark mode\nFixed navbar"}
            className="min-h-40"
            autoFocus
          />
          <p className="text-xs leading-5 text-muted-foreground">Use one line per accomplishment for a cleaner history.</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={handleSave} disabled={submitting || !pending}>
            {submitting ? "Saving…" : "Save session"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
