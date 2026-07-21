"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { AuthFormShell } from "@/components/auth/auth-form-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthUser } from "@/types/auth";

interface LoginResponse {
  user?: AuthUser;
  mfaRequired?: boolean;
  challengeToken?: string;
  error?: string;
}

export function LoginForm() {
  const { acceptAuthenticatedUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const finish = (user: AuthUser) => {
    acceptAuthenticatedUser(user);
    const next = searchParams.get("next");
    router.replace(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
  };

  const submitPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json().catch(() => null)) as LoginResponse | null;
      if (!response.ok) throw new Error(payload?.error ?? "Sign in failed.");
      if (payload?.mfaRequired && payload.challengeToken) {
        setChallengeToken(payload.challengeToken);
        setPassword("");
        return;
      }
      if (!payload?.user) throw new Error("The server returned an invalid sign-in response.");
      finish(payload.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!challengeToken) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, code }),
      });
      const payload = (await response.json().catch(() => null)) as LoginResponse | null;
      if (!response.ok) throw new Error(payload?.error ?? "Verification failed.");
      if (!payload?.user) throw new Error("The server returned an invalid verification response.");
      finish(payload.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (challengeToken) {
    return (
      <AuthFormShell title="Verify it’s you" description="Enter the current code from your authenticator app, or use one unused recovery code.">
        <form className="space-y-4" onSubmit={submitMfa}>
          <div className="space-y-2">
            <Label htmlFor="mfa-code">Authenticator or recovery code</Label>
            <Input
              id="mfa-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="123456 or XXXX-XXXX-XXXX"
              autoComplete="one-time-code"
              inputMode="text"
              autoFocus
              required
            />
          </div>
          {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
          <Button className="w-full" size="lg" disabled={submitting || code.trim().length < 6}>
            {submitting ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}
            Verify and sign in
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => { setChallengeToken(null); setCode(""); setError(null); }}
          >
            Back to password
          </Button>
        </form>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell title="Welcome back" description="Sign in to your private FocusLog workspace.">
      <form className="space-y-4" onSubmit={submitPassword}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required autoFocus />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        </div>
        {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <Button className="w-full" size="lg" disabled={submitting}>
          {submitting ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
          Sign in
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to FocusLog? <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/register">Create an account</Link>
      </p>
    </AuthFormShell>
  );
}
