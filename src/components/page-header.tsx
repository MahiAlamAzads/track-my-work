import { cn } from "@/lib/utils";

export function PageHeader({ title, description, className }: { title: string; description: string; className?: string }) {
  return (
    <div className={cn("mb-6", className)}>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}
