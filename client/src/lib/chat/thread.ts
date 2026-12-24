import type { ChatMessage, ThreadItem } from "@/lib/chat/types";

export function toThreadItem(message: ChatMessage, status: ThreadItem["status"] = "sent"): ThreadItem {
  return { ...message, status };
}

export function mergeMessages(current: ThreadItem[], incoming: ChatMessage[]): ThreadItem[] {
  const byKey = new Map<string, ThreadItem>();
  for (const item of current) {
    byKey.set(item.client_id ?? item.id, item);
    byKey.set(item.id, item);
  }
  for (const message of incoming) {
    const key = message.client_id ?? message.id;
    const previous = byKey.get(key) ?? byKey.get(message.id);
    const next = toThreadItem(message, "sent");
    if (previous?.status === "pending" || previous?.status === "failed") {
      byKey.delete(previous.client_id ?? previous.id);
      byKey.delete(previous.id);
    }
    byKey.set(next.id, next);
    if (next.client_id) {
      byKey.set(next.client_id, next);
    }
  }
  const unique = new Map<string, ThreadItem>();
  for (const item of byKey.values()) {
    unique.set(item.id, item);
  }
  return [...unique.values()].sort(compareThread);
}

export function upsertLocal(current: ThreadItem[], item: ThreadItem): ThreadItem[] {
  const without = current.filter(
    (entry) => entry.id !== item.id && (!item.client_id || entry.client_id !== item.client_id),
  );
  return [...without, item].sort(compareThread);
}

export function markFailed(current: ThreadItem[], clientId: string): ThreadItem[] {
  return current.map((item) =>
    item.client_id === clientId && item.status === "pending" ? { ...item, status: "failed" } : item,
  );
}

export function lastSequence(items: ThreadItem[]): number | null {
  const sent = items.filter((item) => item.status === "sent");
  if (sent.length === 0) {
    return null;
  }
  return Math.max(...sent.map((item) => item.sequence));
}

export function firstSequence(items: ThreadItem[]): number | null {
  const sent = items.filter((item) => item.status === "sent");
  if (sent.length === 0) {
    return null;
  }
  return Math.min(...sent.map((item) => item.sequence));
}

function compareThread(left: ThreadItem, right: ThreadItem): number {
  if (left.status !== "sent" && right.status === "sent") {
    return 1;
  }
  if (left.status === "sent" && right.status !== "sent") {
    return -1;
  }
  if (left.sequence !== right.sequence) {
    return left.sequence - right.sequence;
  }
  return left.created_at.localeCompare(right.created_at);
}
