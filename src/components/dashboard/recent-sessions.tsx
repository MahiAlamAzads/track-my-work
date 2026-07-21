"use client";

import { ArrowRight, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SessionCard } from "@/components/history/session-card";
import { useDataStore } from "@/store/data-store";

export function RecentSessions() {
  const sessions = useDataStore((state) => state.sessions).slice(0, 3);

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Recent work</h2>
          <p className="mt-1 text-sm text-muted-foreground">A quick view of what you finished.</p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <a href="/history">View all <ArrowRight /></a>
        </Button>
      </div>
      {sessions.length > 0 ? (
        <div className="space-y-3">
          {sessions.map((session) => <SessionCard key={session.id} session={session} compact />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-2xl bg-muted"><History className="size-5 text-muted-foreground" /></div>
          <p className="mt-4 text-sm font-medium">No sessions yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Complete your first focus session and it will appear here.</p>
        </div>
      )}
    </section>
  );
}
