"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import type { ThreadItem } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

export function MessageList({
  items,
  username,
  canLoadOlder,
  loadingOlder,
  onLoadOlder,
  onRetry,
}: {
  items: ThreadItem[];
  username: string;
  canLoadOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onRetry: (item: ThreadItem) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    const node = scroller.current;
    if (!node || !stickToBottom.current) {
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [items]);

  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      onScroll={(event) => {
        const node = event.currentTarget;
        stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      }}
    >
      {canLoadOlder ? (
        <div className="mb-4 flex justify-center">
          <Button type="button" variant="outline" size="sm" disabled={loadingOlder} onClick={onLoadOlder}>
            {loadingOlder ? "Loading…" : "Load earlier"}
          </Button>
        </div>
      ) : null}
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No messages yet.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item) => {
            const mine = item.sender.username === username;
            return (
              <li key={item.client_id ?? item.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <article
                  className={cn(
                    "max-w-[min(36rem,85%)] rounded-2xl px-3 py-2 text-sm",
                    mine ? "bg-primary text-primary-foreground" : "bg-muted",
                    item.status === "failed" ? "ring-1 ring-destructive" : null,
                  )}
                >
                  <p className="mb-1 text-[11px] opacity-70">
                    {mine ? "You" : item.sender.username}
                    {item.status === "pending" ? " · sending" : null}
                    {item.status === "failed" ? " · failed" : null}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{item.body}</p>
                  {item.status === "failed" ? (
                    <button
                      type="button"
                      className="mt-1 text-[11px] underline"
                      onClick={() => onRetry(item)}
                    >
                      Retry
                    </button>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
