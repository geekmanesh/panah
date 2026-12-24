"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { ConnectionChip } from "@/components/chat/connection-chip";
import { NewChatPanel } from "@/components/chat/new-chat-panel";
import { RoomList } from "@/components/chat/room-list";
import { StatusView } from "@/components/feedback/status-view";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { restoreSession } from "@/lib/api/client";
import { logoutSession } from "@/lib/api/auth";
import { userMessage } from "@/lib/api/errors";
import { listRooms } from "@/lib/api/rooms";
import { mergeMessages } from "@/lib/chat/thread";
import type { ThreadItem } from "@/lib/chat/types";
import { startChatSocket, stopChatSocket, subscribeMessages } from "@/lib/ws/client";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const session = useSession();
  const [ready, setReady] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    restoreSession().finally(() => {
      if (!cancelled) {
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready && !session.access) {
      stopChatSocket();
      router.replace("/login");
    }
  }, [ready, session.access, router]);

  useEffect(() => {
    if (!session.access) {
      return;
    }
    startChatSocket();
    const unsubscribe = subscribeMessages((message) => {
      queryClient.setQueryData<ThreadItem[]>(["messages", message.room_id], (current) =>
        mergeMessages(current ?? [], [message]),
      );
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    });
    return () => {
      unsubscribe();
    };
  }, [session.access, queryClient]);

  const rooms = useQuery({
    queryKey: ["rooms", session.username],
    enabled: ready && Boolean(session.username),
    queryFn: listRooms,
  });

  async function logout() {
    stopChatSocket();
    await logoutSession();
    queryClient.clear();
    router.replace("/login");
  }

  if (!ready || !session.username) {
    return <StatusView title="Loading…" description="Restoring your session." />;
  }

  const inRoom = pathname.startsWith("/c/");

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold tracking-tight">Panah</p>
          <ConnectionChip />
        </div>
        <div className="flex items-center gap-2">
          <p className="hidden text-sm text-muted-foreground sm:block">{session.username}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setComposerOpen(true)}>
            New
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void logout()}>
            Log out
          </Button>
        </div>
      </header>
      <div className="grid min-h-0 flex-1 md:grid-cols-[280px_minmax(0,1fr)]">
        <aside className={inRoom ? "hidden border-r md:flex md:flex-col" : "flex flex-col border-r"}>
          {rooms.isLoading ? (
            <StatusView title="Loading conversations…" />
          ) : rooms.isError ? (
            <StatusView
              title="Could not load conversations"
              description={userMessage(rooms.error)}
              tone="error"
              actionLabel="Retry"
              onAction={() => void rooms.refetch()}
            />
          ) : (
            <RoomList rooms={rooms.data ?? []} />
          )}
        </aside>
        <main className={inRoom ? "flex min-h-0 flex-col" : "hidden min-h-0 md:flex md:flex-col"}>
          {children}
        </main>
      </div>
      {composerOpen ? (
        <NewChatPanel
          onClose={() => setComposerOpen(false)}
          onCreated={(roomId) => {
            setComposerOpen(false);
            void queryClient.invalidateQueries({ queryKey: ["rooms"] });
            router.push(`/c/${roomId}`);
          }}
        />
      ) : null}
    </div>
  );
}
