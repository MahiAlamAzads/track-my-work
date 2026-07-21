"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/toast-store";

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-[100] flex flex-col items-end gap-2 sm:bottom-6 sm:left-auto sm:right-6 sm:w-96">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className={cn(
              "pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-border bg-background/95 p-4 shadow-2xl backdrop-blur",
              toast.variant === "error" && "border-destructive/30",
            )}
          >
            {toast.variant === "error" ? (
              <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-sm leading-5 text-muted-foreground">{toast.description}</p>
              ) : null}
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">
              <X />
            </Button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
