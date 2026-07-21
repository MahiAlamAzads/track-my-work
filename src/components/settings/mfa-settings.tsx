"use client";

import { useState } from "react";
import { Copy, KeyRound, LoaderCircle, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToastStore } from "@/store/toast-store";

interface SetupPayload {
  secret: string;
  otpAuthUri: string;
  error?: string;
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const showToast = useToastStore((state) => state.show);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      showToast({ title: "Recovery codes copied" });
    } catch {
      showToast({ title: "Copy failed", description: "Select and copy the codes manually.", variant: "error" });
    }
  };

  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">Save these recovery codes now</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Each code works once. They cannot be shown again after you leave this page.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={copy}><Copy /> Copy</Button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-3">
        {codes.map((code) => <code key={code} className="rounded-lg bg-background px-2 py-2 text-center">{code}</code>)}
      </div>
    </div>
  );
}

export function MfaSettings() {
  const { user, acceptAuthenticatedUser } = useAuth();
  const showToast = useToastStore((state) => state.show);
  const [setupPassword, setSetupPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [setup, setSetup] = useState<SetupPayload | null>(null);
  const [managePassword, setManagePassword] = useState("");
  const [manageCode, setManageCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const request = async (path: string, body: Record<string, string>) => {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "Security request failed.");
    return payload ?? {};
  };

  const startSetup = async () => {
    setLoading("setup");
    setError(null);
    setRecoveryCodes([]);
    try {
      const payload = await request("/api/auth/mfa/setup", { currentPassword: setupPassword });
      setSetup({ secret: String(payload.secret), otpAuthUri: String(payload.otpAuthUri) });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MFA setup failed.");
    } finally {
      setLoading(null);
    }
  };

  const copySetupSecret = async () => {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      showToast({ title: "Setup key copied" });
    } catch {
      showToast({
        title: "Copy failed",
        description: "Select and copy the setup key manually.",
        variant: "error",
      });
    }
  };

  const enable = async () => {
    setLoading("enable");
    setError(null);
    try {
      const payload = await request("/api/auth/mfa/enable", { code: setupCode });
      const codes = Array.isArray(payload.recoveryCodes) ? payload.recoveryCodes.map(String) : [];
      setRecoveryCodes(codes);
      setSetup(null);
      setSetupPassword("");
      setSetupCode("");
      acceptAuthenticatedUser({ ...user, mfaEnabled: true });
      showToast({ title: "Authenticator MFA enabled" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MFA could not be enabled.");
    } finally {
      setLoading(null);
    }
  };

  const regenerate = async () => {
    setLoading("recovery");
    setError(null);
    try {
      const payload = await request("/api/auth/mfa/recovery-codes", {
        currentPassword: managePassword,
        code: manageCode,
      });
      setRecoveryCodes(Array.isArray(payload.recoveryCodes) ? payload.recoveryCodes.map(String) : []);
      setManageCode("");
      showToast({ title: "New recovery codes created" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Recovery codes could not be regenerated.");
    } finally {
      setLoading(null);
    }
  };

  const disable = async () => {
    setLoading("disable");
    setError(null);
    try {
      await request("/api/auth/mfa/disable", {
        currentPassword: managePassword,
        code: manageCode,
      });
      setManagePassword("");
      setManageCode("");
      setRecoveryCodes([]);
      acceptAuthenticatedUser({ ...user, mfaEnabled: false });
      showToast({ title: "Authenticator MFA disabled" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MFA could not be disabled.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <Card className="p-5 sm:p-6 xl:col-span-2">
      <div className="flex items-start gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-muted">
          {user.mfaEnabled ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">Authenticator MFA</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${user.mfaEnabled ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>
              {user.mfaEnabled ? "Enabled" : "Optional"}
            </span>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Use Google Authenticator, Microsoft Authenticator, 1Password, Authy, or another RFC 6238-compatible app.</p>
        </div>
      </div>

      {recoveryCodes.length > 0 ? <div className="mt-5"><RecoveryCodes codes={recoveryCodes} /></div> : null}

      {!user.mfaEnabled ? (
        <div className="mt-5 space-y-4">
          {!setup ? (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="space-y-2">
                <Label htmlFor="mfa-current-password">Current password</Label>
                <Input id="mfa-current-password" type="password" value={setupPassword} onChange={(event) => setSetupPassword(event.target.value)} autoComplete="current-password" />
              </div>
              <Button className="self-end" onClick={startSetup} disabled={!setupPassword || loading !== null}>
                {loading === "setup" ? <LoaderCircle className="animate-spin" /> : <KeyRound />} Set up authenticator
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium">1. Add FocusLog to your authenticator</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">On mobile, open the authenticator link. Otherwise choose “Enter setup key” in your authenticator and use this secret:</p>
                  <code className="mt-2 block break-all rounded-xl bg-muted px-3 py-2 text-sm">{setup.secret}</code>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={copySetupSecret}><Copy /> Copy setup key</Button>
                    <Button asChild variant="outline"><a href={setup.otpAuthUri}>Open authenticator app</a></Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mfa-setup-code">2. Enter the six-digit code</Label>
                  <Input id="mfa-setup-code" value={setupCode} onChange={(event) => setSetupCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={enable} disabled={setupCode.length !== 6 || loading !== null}>
                    {loading === "enable" ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />} Verify and enable
                  </Button>
                  <Button variant="outline" onClick={() => { setSetup(null); setSetupCode(""); setError(null); }}>Cancel</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="mfa-manage-password">Current password</Label>
              <Input id="mfa-manage-password" type="password" value={managePassword} onChange={(event) => setManagePassword(event.target.value)} autoComplete="current-password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mfa-manage-code">Authenticator or recovery code</Label>
              <Input id="mfa-manage-code" value={manageCode} onChange={(event) => setManageCode(event.target.value)} autoComplete="one-time-code" placeholder="123456 or recovery code" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={regenerate} disabled={!managePassword || manageCode.length < 6 || loading !== null}>
              {loading === "recovery" ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} New recovery codes
            </Button>
            <Button variant="destructive" onClick={disable} disabled={!managePassword || manageCode.length < 6 || loading !== null}>
              {loading === "disable" ? <LoaderCircle className="animate-spin" /> : <ShieldOff />} Disable MFA
            </Button>
          </div>
        </div>
      )}

      {error ? <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
    </Card>
  );
}
