"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import type { Room } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

export function RoomList({ rooms }: { rooms: Room[] }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return rooms;
    }
    return rooms.filter((room) => room.title.toLowerCase().includes(needle));
  }, [query, rooms]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b p-3">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search conversations"
          aria-label="Search conversations"
        />
      </div>
      {filtered.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">
          {rooms.length === 0 ? "No conversations yet. Start one with New." : "No matches."}
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {filtered.map((room) => {
            const href = `/c/${room.id}`;
            const active = pathname === href;
            return (
              <li key={room.id}>
                <Link
                  href={href}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
                    active ? "bg-muted font-medium" : "hover:bg-muted/70",
                  )}
                >
                  <span className="truncate">{room.title}</span>
                  <span className="ml-2 text-[11px] tracking-wide text-muted-foreground uppercase">
                    {room.kind}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
