"use client";

import { usePathname } from "next/navigation";
import { Clock3, FolderKanban, History, Settings } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/", label: "Focus", icon: Clock3 },
  { href: "/history", label: "History", icon: History },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function SidebarNavigation() {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <a
            key={item.href}
            href={item.href}
            className={cn(
              "relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground",
              active && "text-foreground",
            )}
          >
            {active ? (
              <motion.span
                layoutId="sidebar-active"
                className="absolute inset-0 -z-10 rounded-xl bg-muted"
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
              />
            ) : null}
            <Icon className="size-[18px]" />
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

export function MobileNavigation() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 rounded-2xl border border-border/80 bg-background/92 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-4 gap-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <a
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-muted-foreground transition",
                active && "text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="mobile-active"
                  className="absolute inset-0 -z-10 rounded-xl bg-muted"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                />
              ) : null}
              <Icon className="size-[19px]" />
              <span>{item.label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
