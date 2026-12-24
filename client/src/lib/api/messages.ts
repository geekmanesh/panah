import { apiFetch } from "@/lib/api/client";
import { HISTORY_PAGE_SIZE } from "@/lib/limits";
import type { ChatMessage, HistoryPage } from "@/lib/chat/types";

export function listMessages(
  roomId: string,
  query: { beforeSequence?: number; afterSequence?: number; limit?: number } = {},
): Promise<HistoryPage> {
  const params = new URLSearchParams();
  params.set("limit", String(query.limit ?? HISTORY_PAGE_SIZE));
  if (query.beforeSequence !== undefined) {
    params.set("before_sequence", String(query.beforeSequence));
  }
  if (query.afterSequence !== undefined) {
    params.set("after_sequence", String(query.afterSequence));
  }
  return apiFetch<HistoryPage>(`/api/rooms/${roomId}/messages/?${params.toString()}`);
}

export function sendMessageRest(
  roomId: string,
  clientId: string,
  body: string,
): Promise<ChatMessage> {
  return apiFetch<ChatMessage>(`/api/rooms/${roomId}/messages/`, {
    method: "POST",
    body: JSON.stringify({ client_id: clientId, body }),
  });
}
