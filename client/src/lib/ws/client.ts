import { refreshSession } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { getAccessToken, setSession } from "@/lib/auth/session";
import type { ChatMessage } from "@/lib/chat/types";
import { WS_URL } from "@/lib/config";
import { newClientId } from "@/lib/ids";
import { SEND_TIMEOUT_MS, WS_AUTH_TIMEOUT_MS, WS_PING_MS } from "@/lib/limits";
import {
  encodeEnvelope,
  parseEnvelope,
  readNumber,
  readString,
  type ChatEnvelope,
} from "@/lib/ws/protocol";

export type SocketStatus = "idle" | "connecting" | "ready" | "reconnecting" | "offline";

type StatusListener = (status: SocketStatus) => void;
type MessageListener = (message: ChatMessage) => void;

type PendingSend = {
  resolve: (ack: { clientId: string; messageId: string; sequence: number; createdAt: string }) => void;
  reject: (error: ApiError) => void;
  timer: number;
};

let socket: WebSocket | null = null;
let status: SocketStatus = "idle";
let wanted = false;
let reconnectAttempt = 0;
let reconnectTimer: number | null = null;
let pingTimer: number | null = null;
let authTimer: number | null = null;
const statusListeners = new Set<StatusListener>();
const messageListeners = new Set<MessageListener>();
const pending = new Map<string, PendingSend>();

export function getSocketStatus(): SocketStatus {
  return status;
}

export function subscribeSocketStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function subscribeMessages(listener: MessageListener): () => void {
  messageListeners.add(listener);
  return () => messageListeners.delete(listener);
}

export function startChatSocket(): void {
  wanted = true;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  connect();
}

export function stopChatSocket(): void {
  wanted = false;
  reconnectAttempt = 0;
  clearTimers();
  rejectAll(new ApiError(0, "Connection closed."));
  if (socket) {
    socket.close();
    socket = null;
  }
  setStatus("idle");
}

export function isSocketReady(): boolean {
  return status === "ready" && socket?.readyState === WebSocket.OPEN;
}

export async function sendOverSocket(
  roomId: string,
  clientId: string,
  body: string,
): Promise<{ clientId: string; messageId: string; sequence: number; createdAt: string }> {
  if (!isSocketReady() || !socket) {
    throw new ApiError(0, "Live connection is not ready.");
  }
  const requestId = newClientId();
  const frame = encodeEnvelope(
    "message.send",
    { room_id: roomId, client_id: clientId, body },
    requestId,
  );
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(requestId);
      reject(new ApiError(0, "Send timed out."));
    }, SEND_TIMEOUT_MS);
    pending.set(requestId, { resolve, reject, timer });
    try {
      socket?.send(frame);
    } catch {
      window.clearTimeout(timer);
      pending.delete(requestId);
      reject(new ApiError(0, "Could not send the message."));
    }
  });
}

function connect(): void {
  clearTimers();
  setStatus(reconnectAttempt > 0 ? "reconnecting" : "connecting");
  let next: WebSocket;
  try {
    next = new WebSocket(WS_URL);
  } catch {
    scheduleReconnect();
    return;
  }
  socket = next;
  next.addEventListener("open", () => {
    if (socket !== next) {
      return;
    }
    void authenticate(next);
  });
  next.addEventListener("message", (event) => {
    if (socket !== next || typeof event.data !== "string") {
      return;
    }
    handleFrame(event.data);
  });
  next.addEventListener("close", (event) => {
    if (socket !== next) {
      return;
    }
    socket = null;
    clearTimers();
    rejectAll(new ApiError(0, "Connection closed."));
    if (!wanted) {
      setStatus("idle");
      return;
    }
    if (event.code === 4401) {
      void recoverUnauthorized();
      return;
    }
    scheduleReconnect();
  });
  next.addEventListener("error", () => {
    next.close();
  });
}

async function authenticate(current: WebSocket): Promise<void> {
  const token = getAccessToken();
  if (!token) {
    const restored = await refreshSession();
    if (!restored) {
      wanted = false;
      current.close();
      setSession(null);
      setStatus("offline");
      return;
    }
  }
  const access = getAccessToken();
  if (!access || current.readyState !== WebSocket.OPEN) {
    current.close();
    return;
  }
  current.send(encodeEnvelope("auth", { access_token: access }));
  authTimer = window.setTimeout(() => {
    current.close();
  }, WS_AUTH_TIMEOUT_MS);
}

function handleFrame(raw: string): void {
  const envelope = parseEnvelope(raw);
  if (!envelope) {
    return;
  }
  if (envelope.type === "auth.ok") {
    if (authTimer) {
      window.clearTimeout(authTimer);
      authTimer = null;
    }
    reconnectAttempt = 0;
    setStatus("ready");
    startPing();
    return;
  }
  if (envelope.type === "auth.error") {
    socket?.close();
    return;
  }
  if (envelope.type === "pong") {
    return;
  }
  if (envelope.type === "message.ack") {
    settleAck(envelope);
    return;
  }
  if (envelope.type === "message.new") {
    const message = readMessage(envelope.payload);
    if (message) {
      for (const listener of messageListeners) {
        listener(message);
      }
    }
    return;
  }
  if (envelope.type === "error") {
    settleError(envelope);
  }
}

function settleAck(envelope: ChatEnvelope): void {
  if (!envelope.requestId) {
    return;
  }
  const waiter = pending.get(envelope.requestId);
  if (!waiter) {
    return;
  }
  const clientId = readString(envelope.payload, "client_id");
  const messageId = readString(envelope.payload, "message_id");
  const sequence = readNumber(envelope.payload, "sequence");
  const createdAt = readString(envelope.payload, "created_at");
  window.clearTimeout(waiter.timer);
  pending.delete(envelope.requestId);
  if (!clientId || !messageId || sequence === null || !createdAt) {
    waiter.reject(new ApiError(0, "The server returned an unreadable ack."));
    return;
  }
  waiter.resolve({ clientId, messageId, sequence, createdAt });
}

function settleError(envelope: ChatEnvelope): void {
  if (!envelope.requestId) {
    return;
  }
  const waiter = pending.get(envelope.requestId);
  if (!waiter) {
    return;
  }
  window.clearTimeout(waiter.timer);
  pending.delete(envelope.requestId);
  const code = readString(envelope.payload, "code") ?? "server_error";
  waiter.reject(socketError(code));
}

function socketError(code: string): ApiError {
  if (code === "unauthorized") {
    return new ApiError(401, "Please sign in again.");
  }
  if (code === "forbidden") {
    return new ApiError(404, "Room not found.");
  }
  if (code === "validation_error") {
    return new ApiError(400, "That message could not be sent.");
  }
  if (code === "rate_limited") {
    return new ApiError(429, "Too many requests. Try again shortly.");
  }
  return new ApiError(500, "The server could not complete that request.");
}

function readMessage(payload: Record<string, unknown>): ChatMessage | null {
  const id = readString(payload, "id");
  const roomId = readString(payload, "room_id");
  const sequence = readNumber(payload, "sequence");
  const body = readString(payload, "body");
  const createdAt = readString(payload, "created_at");
  const clientId = readString(payload, "client_id") ?? undefined;
  const sender = payload.sender;
  const username =
    typeof sender === "object" && sender !== null && "username" in sender
      ? readString(sender as Record<string, unknown>, "username")
      : null;
  if (!id || !roomId || sequence === null || body === null || !createdAt || !username) {
    return null;
  }
  return {
    id,
    room_id: roomId,
    sender: { username },
    sequence,
    client_id: clientId,
    body,
    created_at: createdAt,
  };
}

async function recoverUnauthorized(): Promise<void> {
  const restored = await refreshSession();
  if (!wanted) {
    return;
  }
  if (!restored) {
    wanted = false;
    setSession(null);
    setStatus("offline");
    return;
  }
  scheduleReconnect();
}

function scheduleReconnect(): void {
  if (!wanted) {
    setStatus("idle");
    return;
  }
  setStatus("reconnecting");
  const delay = Math.min(15_000, 500 * 2 ** reconnectAttempt);
  reconnectAttempt += 1;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
}

function startPing(): void {
  if (pingTimer) {
    window.clearInterval(pingTimer);
  }
  pingTimer = window.setInterval(() => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(encodeEnvelope("ping", {}));
    }
  }, WS_PING_MS);
}

function rejectAll(error: ApiError): void {
  for (const waiter of pending.values()) {
    window.clearTimeout(waiter.timer);
    waiter.reject(error);
  }
  pending.clear();
}

function clearTimers(): void {
  if (reconnectTimer) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (pingTimer) {
    window.clearInterval(pingTimer);
    pingTimer = null;
  }
  if (authTimer) {
    window.clearTimeout(authTimer);
    authTimer = null;
  }
}

function setStatus(next: SocketStatus): void {
  status = next;
  for (const listener of statusListeners) {
    listener(status);
  }
}
