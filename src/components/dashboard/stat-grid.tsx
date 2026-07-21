"use client";

import { useMemo } from "react";
import { CalendarDays, Flame, Timer, Workflow } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { calculateFocusStats } from "@/lib/stats";
import { formatDuration } from "@/lib/timer";
import { useDataStore } from "@/store/data-store";

export function StatGrid() {
  const sessions = useDataStore((state) => state.sessions);
  const stats = useMemo(() => calculateFocusStats(sessions), [sessions]);
  const items = [
    { label: "Today", value: formatDuration(stats.todaySeconds, true), icon: Timer },
    { label: "This week", value: formatDuration(stats.weekSeconds, true), icon: CalendarDays },
    { label: "Sessions", value: String(stats.totalSessions), icon: Workflow },
    { label: "Streak", value: `${stats.currentStreak} day${stats.currentStreak === 1 ? "" : "s"}`, icon: Flame },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <motion.div key={item.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}>
            <Card className="h-full p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                  <p className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{item.value}</p>
                </div>
                <div className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <Icon className="size-4" />
                </div>
              </div>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
