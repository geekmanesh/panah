import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StatusViewProps = {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "muted" | "error";
  children?: ReactNode;
  className?: string;
};

export function StatusView({
  title,
  description,
  actionLabel,
  onAction,
  tone = "muted",
  children,
  className,
}: StatusViewProps) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center",
        className,
      )}
    >
      <p className={cn("text-sm font-medium", tone === "error" ? "text-destructive" : "text-foreground")}>
        {title}
      </p>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {children}
      {actionLabel && onAction ? (
        <Button type="button" variant="outline" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
