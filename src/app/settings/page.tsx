import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AppShell>
      <PageHeader title="Settings" description="Manage your account, password, authenticator MFA, sync, installation, and backups." />
      <SettingsView />
    </AppShell>
  );
}
