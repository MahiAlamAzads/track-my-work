"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, UserPlus } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthUser } from "@/types/auth";

export function RegisterForm() {
  const { acceptAuthenticatedUser } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupEnabled, setSignupEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/config", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { publicSignupEnabled?: boolean }) => setSignupEnabled(payload.publicSignupEnabled !== false))
      .catch(() => setSignupEnabled(true));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const payload = (await response.json().catch(() => null)) as { user?: AuthUser; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "Registration failed.");
      if (!payload?.user) throw new Error("The server returned an invalid registration response.");
      acceptAuthenticatedUser(payload.user);
      router.replace("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell title="Create your workspace" description="Each account receives separate projects, sessions, sync history, and offline storage.">
      {signupEnabled === false ? (
        <div className="space-y-4 text-center">
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">New account registration is disabled by the administrator.</p>
          <Button asChild variant="outline" className="w-full"><Link href="/login">Back to sign in</Link></Button>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} required autoFocus />
          </div>
          <div className="space-y-2">
            <Label htmlFor="register-email">Email</Label>
            <Input id="register-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="register-password">Password</Label>
            <Input id="register-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={10} maxLength={128} required />
            <p className="text-xs text-muted-foreground">Use at least 10 characters. Long passphrases are supported.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
          </div>
          {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
          <Button className="w-full" size="lg" disabled={submitting || signupEnabled === null}>
            {submitting ? <LoaderCircle className="animate-spin" /> : <UserPlus />}
            Create account
          </Button>
        </form>
      )}
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account? <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">Sign in</Link>
      </p>
    </AuthFormShell>
  );
}
