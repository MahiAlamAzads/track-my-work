import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { HistoryView } from "@/components/history/history-view";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Work history" };

export default function HistoryPage() {
  return (
    <AppShell>
      <PageHeader title="Work history" description="Search your sessions by project or by the work you recorded." />
      <HistoryView />
    </AppShell>
  );
}
