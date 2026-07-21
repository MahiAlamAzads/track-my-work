"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Check, Cloud, Download, Laptop, Moon, RefreshCw, ShieldCheck, Sun, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { usePwaStatus } from "@/hooks/use-pwa-status";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { exportLocalData } from "@/lib/client-db";
import { getSyncSecret, setSyncSecret } from "@/lib/sync-client";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/store/data-store";
import { useToastStore } from "@/store/toast-store";

const subscribeToHydration = () => () => undefined;

function useIsMounted() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Laptop },
] as const;

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { canInstall, install } = useInstallPrompt();
  const pwaStatus = usePwaStatus();
  const online = useOnlineStatus();
  const sync = useDataStore((state) => state.sync);
  const syncStatus = useDataStore((state) => state.syncStatus);
  const syncError = useDataStore((state) => state.syncError);
  const lastSyncedAt = useDataStore((state) => state.lastSyncedAt);
  const showToast = useToastStore((state) => state.show);
  const [secret, setSecret] = useState("");
  const mounted = useIsMounted();

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setSecret(getSyncSecret()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function saveSecret() {
    setSyncSecret(secret);
    showToast({
      title: secret.trim() ? "Sync key saved" : "Cloud sync disabled",
      description: secret.trim() ? "The key stays in this browser only." : "FocusLog remains fully functional offline.",
    });
  }

  async function handleSync() {
    try {
      await sync();
      showToast({ title: "Sync complete", description: "This device is up to date." });
    } catch (error) {
      showToast({
        title: "Sync failed",
        description: error instanceof Error ? error.message : "Check your connection and sync key.",
        variant: "error",
      });
    }
  }

  async function handleInstall() {
    const installed = await install();
    if (installed) showToast({ title: "FocusLog installed" });
  }

  async function handleExport() {
    try {
      const data = await exportLocalData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `focuslog-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast({ title: "Backup downloaded" });
    } catch (error) {
      showToast({
        title: "Backup failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-muted"><Sun className="size-4" /></div>
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Use the theme that feels calmest during long sessions.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {themeOptions.map((option) => {
            const Icon = option.icon;
            const active = mounted && theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                className={cn(
                  "flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-background text-sm font-medium transition hover:bg-muted",
                  active && "border-primary/40 bg-primary/5 text-primary ring-2 ring-primary/10",
                )}
              >
                <Icon className="size-4" />
                {option.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-muted"><Download className="size-4" /></div>
            <div>
              <h2 className="font-semibold">Install app</h2>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">Add FocusLog to your home screen for a full-screen, app-like experience.</p>
            </div>
          </div>
          <Badge
            className={cn(
              pwaStatus.status === "ready" && "text-emerald-700 dark:text-emerald-300",
              (pwaStatus.status === "development" || pwaStatus.status === "error") &&
                "text-amber-700 dark:text-amber-300",
            )}
          >
            {pwaStatus.status === "ready"
              ? "Offline ready"
              : pwaStatus.status === "development"
                ? "Production required"
                : pwaStatus.status === "error"
                  ? "Setup failed"
                  : "Preparing"}
          </Badge>
        </div>
        <div className="mt-5 rounded-xl bg-muted/45 px-4 py-3 text-xs leading-5 text-muted-foreground">
          {pwaStatus.message}
        </div>
        <Button
          className="mt-4 w-full sm:w-auto"
          onClick={handleInstall}
          disabled={!canInstall || pwaStatus.status !== "ready"}
        >
          <Download /> Install FocusLog
        </Button>
        {pwaStatus.status === "development" ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Stop the development server, run <code className="rounded bg-muted px-1.5 py-0.5">npm run pwa</code>, open the app once, and wait for “Offline ready” before installing.
          </p>
        ) : !canInstall ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground">If FocusLog is already installed, no install prompt is shown. On iPhone/iPad, use Share → Add to Home Screen.</p>
        ) : null}
      </Card>

      <Card className="p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-muted"><Cloud className="size-4" /></div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">Optional cloud sync</h2>
                <Badge className={online ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>
                  {online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
                  {online ? "Online" : "Offline"}
                </Badge>
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">Local IndexedDB remains the source of truth. Add the server&apos;s SYNC_SECRET here only when you want multi-device PostgreSQL sync.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4" /> Key is stored only in this browser
          </div>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="space-y-2">
            <Label htmlFor="sync-secret">Sync key</Label>
            <Input
              id="sync-secret"
              type="password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              placeholder="Paste the same value as SYNC_SECRET"
              autoComplete="off"
            />
          </div>
          <Button variant="outline" className="self-end" onClick={saveSecret}>Save key</Button>
          <Button className="self-end" onClick={handleSync} disabled={!secret.trim() || !online || syncStatus === "syncing"}>
            <RefreshCw className={cn(syncStatus === "syncing" && "animate-spin")} />
            {syncStatus === "syncing" ? "Syncing…" : "Sync now"}
          </Button>
        </div>

        <div className="mt-4 rounded-xl bg-muted/45 px-4 py-3 text-xs leading-5 text-muted-foreground">
          {syncError ? <span className="text-destructive">{syncError}</span> : lastSyncedAt ? <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-600" /> Last synced {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(lastSyncedAt))}</span> : "No cloud sync has run on this device yet."}
        </div>
      </Card>

      <Card className="p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Local backup</h2>
            <p className="mt-1 text-sm text-muted-foreground">Download projects and sessions as JSON. Keep occasional backups even when cloud sync is enabled.</p>
          </div>
          <Button variant="outline" onClick={handleExport}><Download /> Export data</Button>
        </div>
      </Card>
    </div>
  );
}
