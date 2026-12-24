"use client";

import { useSocketStatus } from "@/hooks/use-socket-status";
import { cn } from "@/lib/utils";

const LABELS = {
  idle: "Offline",
  connecting: "Connecting",
  ready: "Live",
  reconnecting: "Reconnecting",
  offline: "Offline",
} as const;

export function ConnectionChip() {
  const status = useSocketStatus();
  const live = status === "ready";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        live ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", live ? "bg-emerald-500" : "bg-muted-foreground/60")}
        aria-hidden
      />
      {LABELS[status]}
    </span>
  );
}
