import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { ProjectsView } from "@/components/projects/projects-view";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <AppShell>
      <PageHeader title="Projects" description="Keep a small, useful list. Existing history remains intact when a project is deleted." />
      <ProjectsView />
    </AppShell>
  );
}
