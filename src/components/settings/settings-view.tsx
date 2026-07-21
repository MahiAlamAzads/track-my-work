"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Check,
  Cloud,
  Download,
  Laptop,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  UserRound,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { MfaSettings } from "@/components/settings/mfa-settings";
import { PasswordSettings } from "@/components/settings/password-settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { usePwaStatus } from "@/hooks/use-pwa-status";
import { exportLocalData } from "@/lib/client-db";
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
  const router = useRouter();
  const { user, offlineAccess, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const mounted = useIsMounted();
  const online = useOnlineStatus();
  const pwaStatus = usePwaStatus();
  const { canInstall, install } = useInstallPrompt();
  const sync = useDataStore((state) => state.sync);
  const syncStatus = useDataStore((state) => state.syncStatus);
  const syncError = useDataStore((state) => state.syncError);
  const lastSyncedAt = useDataStore((state) => state.lastSyncedAt);
  const showToast = useToastStore((state) => state.show);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  const handleInstall = async () => {
    const installed = await install();
    if (installed) showToast({ title: "FocusLog installed" });
  };

  const handleSync = async () => {
    try {
      await sync();
      showToast({ title: "Everything is synced" });
    } catch {
      // The store renders the error below.
    }
  };

  const handleExport = async () => {
    const data = await exportLocalData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `focuslog-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    showToast({ title: "Local backup downloaded" });
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    router.replace("/login");
  };

  const handleLogoutAll = async () => {
    if (!online) {
      showToast({ title: "Internet connection required", variant: "error" });
      return;
    }
    setSigningOut(true);
    const response = await fetch("/api/auth/logout-all", { method: "POST" });
    if (!response.ok) {
      setSigningOut(false);
      showToast({ title: "Could not sign out all devices", variant: "error" });
      return;
    }
    await logout();
    router.replace("/login");
  };

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-muted"><UserRound className="size-5" /></div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{user.name}</h2>
                <Badge className={offlineAccess ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}>
                  {offlineAccess ? <WifiOff className="size-3" /> : <Wifi className="size-3" />}
                  {offlineAccess ? "Offline access" : "Session active"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
              <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">Offline access remains available on this device after a successful login. Authentication changes and cloud sync require a connection.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleLogout} disabled={signingOut}><LogOut /> Sign out</Button>
            <Button variant="destructive" onClick={handleLogoutAll} disabled={signingOut || !online}>Sign out all devices</Button>
          </div>
        </div>
      </Card>

      <PasswordSettings />
      <MfaSettings />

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
              <p className="mt-1 text-sm leading-5 text-muted-foreground">Install the authenticated workspace on desktop or mobile.</p>
            </div>
          </div>
          <Badge>{pwaStatus.status === "ready" ? "Offline ready" : pwaStatus.status === "development" ? "Production required" : "Preparing"}</Badge>
        </div>
        <p className="mt-5 rounded-xl bg-muted/45 px-4 py-3 text-xs leading-5 text-muted-foreground">{pwaStatus.message}</p>
        <Button className="mt-4 w-full sm:w-auto" onClick={handleInstall} disabled={!canInstall || pwaStatus.status !== "ready"}><Download /> Install FocusLog</Button>
      </Card>

      <Card className="p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-muted"><Cloud className="size-4" /></div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">Account cloud sync</h2>
                <Badge className={online ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>{online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}{online ? "Online" : "Offline"}</Badge>
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">No shared sync key is needed. The signed-in session automatically scopes PostgreSQL data to your account.</p>
            </div>
          </div>
          <Button onClick={handleSync} disabled={!online || syncStatus === "syncing"}><RefreshCw className={cn(syncStatus === "syncing" && "animate-spin")} />{syncStatus === "syncing" ? "Syncing…" : "Sync now"}</Button>
        </div>
        <div className="mt-4 rounded-xl bg-muted/45 px-4 py-3 text-xs leading-5 text-muted-foreground">
          {syncError ? <span className="text-destructive">{syncError}</span> : lastSyncedAt ? <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-600" /> Last synced {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(lastSyncedAt))}</span> : "Your first sync runs automatically after login."}
        </div>
      </Card>

      <Card className="p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Local backup</h2>
            <p className="mt-1 text-sm text-muted-foreground">Download this account’s local projects and sessions as JSON.</p>
          </div>
          <Button variant="outline" onClick={handleExport}><Download /> Export data</Button>
        </div>
      </Card>
    </div>
  );
}
