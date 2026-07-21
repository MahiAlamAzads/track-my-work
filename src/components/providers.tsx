"use client";

import { Suspense } from "react";
import { AuthBoundary } from "@/components/auth/auth-boundary";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { DataBootstrap } from "@/components/data-bootstrap";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/toaster";
import { InstallPromptProvider } from "@/hooks/use-install-prompt";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <InstallPromptProvider>
        <AuthProvider>
          <Suspense fallback={null}>
            <AuthBoundary>
              <DataBootstrap />
              {children}
            </AuthBoundary>
          </Suspense>
        </AuthProvider>
        <PwaRegister />
        <Toaster />
      </InstallPromptProvider>
    </ThemeProvider>
  );
}
