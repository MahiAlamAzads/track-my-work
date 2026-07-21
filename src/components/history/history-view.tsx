"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SessionCard } from "@/components/history/session-card";
import { useDataStore } from "@/store/data-store";

export function HistoryView() {
  const sessions = useDataStore((state) => state.sessions);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return sessions;
    return sessions.filter((session) =>
      session.projectNameSnapshot.toLowerCase().includes(normalized) ||
      session.notes?.toLowerCase().includes(normalized),
    );
  }, [query, sessions]);

  return (
    <div className="space-y-5">
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects or notes…" className="pl-10" />
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((session) => <SessionCard key={session.id} session={session} />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="font-medium">{sessions.length === 0 ? "No work logged yet" : "No matching sessions"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{sessions.length === 0 ? "Your completed sessions will build a useful timeline here." : "Try a project name or a word from your notes."}</p>
        </div>
      )}
    </div>
  );
}
