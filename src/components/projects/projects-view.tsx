"use client";

import { useState } from "react";
import { Edit3, FolderKanban, Plus, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProjectDialog } from "@/components/projects/project-dialog";
import { formatDuration } from "@/lib/timer";
import { useDataStore } from "@/store/data-store";
import { useTimerStore } from "@/store/timer-store";
import { useToastStore } from "@/store/toast-store";
import type { ProjectRecord } from "@/types/domain";

export function ProjectsView() {
  const projects = useDataStore((state) => state.projects);
  const sessions = useDataStore((state) => state.sessions);
  const deleteProject = useDataStore((state) => state.deleteProject);
  const selectedProjectId = useTimerStore((state) => state.selectedProjectId);
  const timerStatus = useTimerStore((state) => state.status);
  const selectProject = useTimerStore((state) => state.selectProject);
  const showToast = useToastStore((state) => state.show);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);

  function openCreate() {
    setEditingProject(null);
    setDialogOpen(true);
  }

  function openEdit(project: ProjectRecord) {
    setEditingProject(project);
    setDialogOpen(true);
  }

  async function handleDelete(project: ProjectRecord) {
    if (timerStatus !== "idle" && selectedProjectId === project.id) {
      showToast({ title: "Stop or reset the timer first", description: "The active project cannot be deleted.", variant: "error" });
      return;
    }
    await deleteProject(project.id);
    if (selectedProjectId === project.id) selectProject(projects.find((item) => item.id !== project.id)?.id ?? null);
    showToast({ title: "Project deleted", description: "Existing work history keeps the project name and color." });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={openCreate}><Plus /> New project</Button>
      </div>

      {projects.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const projectSessions = sessions.filter((session) => session.projectId === project.id);
            const totalSeconds = projectSessions.reduce((total, session) => total + session.durationSeconds, 0);
            const active = selectedProjectId === project.id;
            return (
              <Card key={project.id} className="p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="grid size-11 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${project.color}18`, color: project.color }}>
                      <FolderKanban className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-semibold">{project.name}</h3>
                        {active ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Selected</span> : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">{project.description || "No description"}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3">
                  <div><p className="text-[11px] text-muted-foreground">Focus time</p><p className="mt-1 text-sm font-semibold">{formatDuration(totalSeconds, true)}</p></div>
                  <div><p className="text-[11px] text-muted-foreground">Sessions</p><p className="mt-1 text-sm font-semibold">{projectSessions.length}</p></div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button variant={active ? "secondary" : "outline"} size="sm" className="flex-1" onClick={() => selectProject(project.id)} disabled={timerStatus !== "idle" && !active}>
                    {active ? "Selected" : "Select"}
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => openEdit(project)} aria-label={`Edit ${project.name}`}><Edit3 /></Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Delete ${project.name}`}><Trash2 /></Button></AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {project.name}?</AlertDialogTitle>
                        <AlertDialogDescription>The project will disappear from the project list. Existing sessions remain readable in history.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => handleDelete(project)}>Delete project</AlertDialogAction></AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center">
          <FolderKanban className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-4 font-medium">Create your first project</p>
          <p className="mt-1 text-sm text-muted-foreground">Projects keep sessions organized without adding complexity.</p>
          <Button onClick={openCreate} className="mt-5"><Plus /> New project</Button>
        </div>
      )}

      <ProjectDialog open={dialogOpen} onOpenChange={setDialogOpen} project={editingProject} />
    </div>
  );
}
