"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Composer } from "@/components/chat/composer";
import { GroupPanel } from "@/components/chat/group-panel";
import { MessageList } from "@/components/chat/message-list";
import { StatusView } from "@/components/feedback/status-view";
import { useSession } from "@/hooks/use-session";
import { useSocketStatus } from "@/hooks/use-socket-status";
import { listMessages } from "@/lib/api/messages";
import { listRooms } from "@/lib/api/rooms";
import { isApiError, userMessage } from "@/lib/api/errors";
import { deliverMessage } from "@/lib/chat/send";
import {
  firstSequence,
  lastSequence,
  markFailed,
  mergeMessages,
  upsertLocal,
} from "@/lib/chat/thread";
import type { ThreadItem } from "@/lib/chat/types";
import { isUuid, newClientId } from "@/lib/ids";
import { HISTORY_PAGE_SIZE } from "@/lib/limits";

export function Conversation({ roomId }: { roomId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  const socketStatus = useSocketStatus();
  const [sendError, setSendError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [canLoadOlder, setCanLoadOlder] = useState(false);
  const validId = isUuid(roomId);

  const rooms = useQuery({
    queryKey: ["rooms", session.username],
    enabled: Boolean(session.username),
    queryFn: listRooms,
  });
  const room = rooms.data?.find((item) => item.id === roomId);

  const history = useQuery({
    queryKey: ["messages", roomId],
    enabled: Boolean(session.username) && validId,
    queryFn: async () => {
      const page = await listMessages(roomId);
      setCanLoadOlder(page.results.length >= HISTORY_PAGE_SIZE && page.next_before_sequence !== null);
      const latest = mergeMessages([], [...page.results].reverse());
      const existing = queryClient.getQueryData<ThreadItem[]>(["messages", roomId]);
      return existing ? mergeMessages(existing, latest) : latest;
    },
  });

  useEffect(() => {
    if (socketStatus !== "ready" || !validId) {
      return;
    }
    const current = queryClient.getQueryData<ThreadItem[]>(["messages", roomId]) ?? [];
    const after = lastSequence(current);
    if (after === null) {
      void queryClient.invalidateQueries({ queryKey: ["messages", roomId] });
      return;
    }
    void listMessages(roomId, { afterSequence: after })
      .then((page) => {
        queryClient.setQueryData<ThreadItem[]>(["messages", roomId], (existing) =>
          mergeMessages(existing ?? [], page.results),
        );
      })
      .catch(() => {
        // History reload on next open is enough; live status already shows reconnects.
      });
  }, [socketStatus, roomId, queryClient, validId]);

  async function send(body: string, clientId = newClientId()) {
    if (!session.username) {
      return;
    }
    setSendError(null);
    const pending: ThreadItem = {
      id: clientId,
      room_id: roomId,
      sender: { username: session.username },
      sequence: Number.MAX_SAFE_INTEGER,
      client_id: clientId,
      body,
      created_at: new Date().toISOString(),
      status: "pending",
    };
    queryClient.setQueryData<ThreadItem[]>(["messages", roomId], (current) =>
      upsertLocal(current ?? [], pending),
    );
    try {
      const saved = await deliverMessage(roomId, clientId, body, session.username);
      queryClient.setQueryData<ThreadItem[]>(["messages", roomId], (current) =>
        mergeMessages(current ?? [], [saved]),
      );
    } catch (error) {
      queryClient.setQueryData<ThreadItem[]>(["messages", roomId], (current) =>
        markFailed(current ?? [], clientId),
      );
      setSendError(userMessage(error, "Could not send the message."));
      throw error;
    }
  }

  async function loadOlder() {
    const current = queryClient.getQueryData<ThreadItem[]>(["messages", roomId]) ?? [];
    const before = firstSequence(current);
    if (before === null) {
      return;
    }
    setOlderError(null);
    setLoadingOlder(true);
    try {
      const page = await listMessages(roomId, { beforeSequence: before });
      setCanLoadOlder(page.results.length > 0 && page.next_before_sequence !== null);
      queryClient.setQueryData<ThreadItem[]>(["messages", roomId], (existing) =>
        mergeMessages(existing ?? [], page.results),
      );
    } catch (error) {
      setOlderError(userMessage(error, "Could not load earlier messages."));
    } finally {
      setLoadingOlder(false);
    }
  }

  if (!validId) {
    return (
      <StatusView
        title="Conversation not found"
        description="That room link is not valid."
        actionLabel="Back to inbox"
        onAction={() => router.push("/")}
      />
    );
  }

  if (history.isLoading) {
    return <StatusView title="Loading conversation…" />;
  }

  if (history.isError) {
    const missing = isApiError(history.error) && history.error.status === 404;
    return (
      <StatusView
        title={missing ? "Conversation not found" : "Could not load messages"}
        description={missing ? "This room is unavailable." : userMessage(history.error)}
        tone="error"
        actionLabel={missing ? "Back to inbox" : "Retry"}
        onAction={() => (missing ? router.push("/") : void history.refetch())}
      />
    );
  }

  const items = history.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <Link href="/" className="text-sm text-muted-foreground md:hidden">
          Back
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-medium">{room?.title ?? "Conversation"}</h1>
          <p className="text-[11px] text-muted-foreground uppercase">{room?.kind ?? "chat"}</p>
        </div>
      </div>
      {room?.kind === "group" && session.username ? (
        <GroupPanel
          roomId={roomId}
          username={session.username}
          onLeft={() => {
            void queryClient.invalidateQueries({ queryKey: ["rooms"] });
            router.push("/");
          }}
        />
      ) : null}
      <MessageList
        items={items}
        username={session.username ?? ""}
        canLoadOlder={canLoadOlder}
        loadingOlder={loadingOlder}
        onLoadOlder={() => void loadOlder()}
        onRetry={(item) => {
          if (item.client_id) {
            void send(item.body, item.client_id).catch(() => undefined);
          }
        }}
      />
      {olderError ? <p className="px-4 pb-2 text-sm text-destructive">{olderError}</p> : null}
      {sendError ? <p className="px-4 pb-2 text-sm text-destructive">{sendError}</p> : null}
      <Composer
        onSend={async (body) => {
          await send(body);
        }}
      />
    </div>
  );
}
