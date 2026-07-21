"use client";

import { Check, Clock3, MoreHorizontal, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatClockTime, formatSessionDate } from "@/lib/date";
import { formatDuration } from "@/lib/timer";
import { useDataStore } from "@/store/data-store";
import { useToastStore } from "@/store/toast-store";
import type { WorkSessionRecord } from "@/types/domain";

export function SessionCard({ session, compact = false }: { session: WorkSessionRecord; compact?: boolean }) {
  const deleteSession = useDataStore((state) => state.deleteSession);
  const showToast = useToastStore((state) => state.show);
  const noteLines = session.notes?.split("\n").map((line) => line.trim()).filter(Boolean) ?? [];

  async function handleDelete() {
    await deleteSession(session.id);
    showToast({ title: "Session removed" });
  }

  return (
    <Card className="group p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <div className="mt-1 size-3 shrink-0 rounded-full shadow-[0_0_0_4px_var(--muted)]" style={{ backgroundColor: session.projectColorSnapshot }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold sm:text-base">{session.projectNameSnapshot}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span>{formatSessionDate(session.startedAt)}</span>
                <span aria-hidden="true">•</span>
                <span>{formatClockTime(session.startedAt)}–{formatClockTime(session.endedAt)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums">
                <Clock3 className="size-3" /> {formatDuration(session.durationSeconds, true)}
              </span>
              {!compact ? (
                <AlertDialog>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Session options"><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <AlertDialogTrigger asChild>
                        <DropdownMenuItem onSelect={(event) => event.preventDefault()} className="text-destructive focus:text-destructive">
                          <Trash2 /> Delete session
                        </DropdownMenuItem>
                      </AlertDialogTrigger>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this session?</AlertDialogTitle>
                      <AlertDialogDescription>This removes the work log from this device and synced copies.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </div>
          </div>

          {noteLines.length > 0 ? (
            <div className="mt-4 space-y-2 border-t border-border/70 pt-4">
              {noteLines.slice(0, compact ? 3 : undefined).map((line, index) => (
                <div key={`${line}-${index}`} className="flex items-start gap-2 text-sm leading-5 text-muted-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm italic text-muted-foreground/70">No notes for this session.</p>
          )}
        </div>
      </div>
    </Card>
  );
}
