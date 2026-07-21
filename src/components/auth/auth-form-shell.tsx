"use client";

import { AppLogo } from "@/components/app-logo";
import { Card } from "@/components/ui/card";

export function AuthFormShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><AppLogo /></div>
        <Card className="p-5 sm:p-7">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
          </div>
          {children}
        </Card>
        <p className="text-center text-xs leading-5 text-muted-foreground">
          Your projects stay in an account-isolated offline workspace and sync when connected.
        </p>
      </div>
    </main>
  );
}
