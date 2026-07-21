"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, CloudUpload, LogOut, WifiOff } from "lucide-react";
import { AppLogo } from "@/components/app-logo";
import { useAuth } from "@/components/auth/auth-provider";
import { MobileNavigation, SidebarNavigation } from "@/components/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/timer";
import { calculateFocusStats } from "@/lib/stats";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useDataStore } from "@/store/data-store";
import { useTimerStore } from "@/store/timer-store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, offlineAccess, logout } = useAuth();
  const sessions = useDataStore((state) => state.sessions);
  const syncStatus = useDataStore((state) => state.syncStatus);
  const online = useOnlineStatus();
  const timerStatus = useTimerStore((state) => state.status);
  const today = useMemo(() => calculateFocusStats(sessions).todaySeconds, [sessions]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border/70 bg-sidebar p-5 lg:flex lg:flex-col">
        <AppLogo />
        <div className="mt-8"><SidebarNavigation /></div>
        <div className="mt-auto space-y-3">
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Today&apos;s focus</p>
                <p className="mt-1 text-xl font-semibold tracking-tight">{formatDuration(today, true)}</p>
              </div>
              <div className="grid size-10 place-items-center rounded-xl bg-muted">
                {timerStatus === "running" ? <CloudUpload className="size-4 animate-pulse" /> : <CloudOff className="size-4 text-muted-foreground" />}
              </div>
            </div>
          </div>
          {user ? (
            <div className="rounded-2xl border border-border/70 bg-background/60 p-3">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>
              <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={handleLogout}><LogOut /> Sign out</Button>
            </div>
          ) : null}
          <p className="px-1 text-[11px] leading-5 text-muted-foreground">
            {!online || offlineAccess
              ? "Offline account workspace. Changes will sync after reconnecting."
              : syncStatus === "syncing"
                ? "Syncing your account…"
                : "Account-isolated offline data and PostgreSQL sync."}
          </p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/60 bg-background/85 px-4 backdrop-blur-xl sm:px-6 lg:hidden">
          <AppLogo compact />
          <div className="flex items-center gap-2">
            {!online || offlineAccess ? (
              <Badge className="border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300"><WifiOff className="size-3" /> Offline</Badge>
            ) : null}
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Today</p>
              <p className="text-sm font-semibold">{formatDuration(today, true)}</p>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>
      </div>
      <MobileNavigation />
    </div>
  );
}
