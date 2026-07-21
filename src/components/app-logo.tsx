import { TimerReset } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="grid size-9 place-items-center rounded-xl bg-foreground text-background shadow-sm">
        <TimerReset className="size-5" strokeWidth={2.2} />
      </div>
      {!compact ? (
        <div>
          <p className="text-sm font-semibold tracking-tight">FocusLog</p>
          <p className="text-[11px] text-muted-foreground">Personal work timer</p>
        </div>
      ) : null}
    </div>
  );
}
