"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PROJECT_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/store/data-store";
import { useToastStore } from "@/store/toast-store";
import type { ProjectRecord } from "@/types/domain";

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: ProjectRecord | null;
  onCreated?: (project: ProjectRecord) => void;
}

interface ProjectFormProps extends ProjectDialogProps {
  project: ProjectRecord | null;
}

function ProjectForm({ onOpenChange, project, onCreated }: ProjectFormProps) {
  const createProject = useDataStore((state) => state.createProject);
  const updateProject = useDataStore((state) => state.updateProject);
  const showToast = useToastStore((state) => state.show);
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState<string>(project?.color ?? PROJECT_COLORS[0]);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) return;

    setSaving(true);
    try {
      if (project) {
        await updateProject(project.id, { name: normalizedName, description, color });
        showToast({ title: "Project updated" });
      } else {
        const created = await createProject({ name: normalizedName, description, color });
        onCreated?.(created);
        showToast({ title: "Project created", description: `${created.name} is ready to track.` });
      }
      onOpenChange(false);
    } catch (error) {
      showToast({
        title: "Could not save project",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="project-name">Project name</Label>
        <Input
          id="project-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Portfolio Website"
          maxLength={120}
          autoFocus
        />
      </div>
      <div className="space-y-2">
        <Label>Color</Label>
        <div className="flex flex-wrap gap-2.5">
          {PROJECT_COLORS.map((option) => (
            <motion.button
              key={option}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setColor(option)}
              className={cn(
                "size-9 rounded-full border-4 border-background shadow-[0_0_0_1px_var(--border)] transition",
                color === option && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
              )}
              style={{ backgroundColor: option }}
              aria-label={`Choose color ${option}`}
            />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="project-description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Textarea
          id="project-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What kind of work belongs here?"
          className="min-h-24"
          maxLength={500}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button type="submit" disabled={!name.trim() || saving}>
          {saving ? "Saving…" : project ? "Save changes" : "Create project"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProjectDialog({ open, onOpenChange, project = null, onCreated }: ProjectDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
          <DialogDescription>Keep it simple. A clear name and color are usually enough.</DialogDescription>
        </DialogHeader>
        {open ? (
          <ProjectForm
            key={project?.id ?? "new-project"}
            open={open}
            onOpenChange={onOpenChange}
            project={project}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
