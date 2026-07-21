"use client";

import { useState } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToastStore } from "@/store/toast-store";

export function PasswordSettings() {
  const showToast = useToastStore((state) => state.show);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "Password change failed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast({ title: "Password changed", description: "Other signed-in devices were logged out." });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Password change failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 xl:col-span-2">
      <div className="flex items-start gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-muted"><KeyRound className="size-4" /></div>
        <div>
          <h2 className="font-semibold">Password</h2>
          <p className="mt-1 text-sm text-muted-foreground">Changing it signs out every other active device.</p>
        </div>
      </div>
      <form className="mt-5 grid gap-3 lg:grid-cols-3" onSubmit={submit}>
        <div className="space-y-2"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /></div>
        <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={10} maxLength={128} required /></div>
        <div className="space-y-2"><Label htmlFor="confirm-new-password">Confirm new password</Label><Input id="confirm-new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required /></div>
        {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive lg:col-span-3">{error}</p> : null}
        <div className="lg:col-span-3"><Button disabled={loading}>{loading ? <LoaderCircle className="animate-spin" /> : <KeyRound />} Change password</Button></div>
      </form>
    </Card>
  );
}
