"use client";

import { ThemeProvider } from "@/components/theme-provider";
import { DataBootstrap } from "@/components/data-bootstrap";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/toaster";
import { InstallPromptProvider } from "@/hooks/use-install-prompt";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <InstallPromptProvider>
        <DataBootstrap />
        <PwaRegister />
        {children}
        <Toaster />
      </InstallPromptProvider>
    </ThemeProvider>
  );
}
