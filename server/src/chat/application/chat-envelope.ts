export const CHAT_WS_PATH = "/ws/chat";
export const CHAT_WS_MAX_PAYLOAD_BYTES = 16 * 1024;
export const CHAT_WS_AUTH_TIMEOUT_MS = 10_000;
export const CHAT_WS_UNAUTHORIZED_CLOSE = 4401;

export interface ChatEnvelope {
  type: string;
  payload: Record<string, unknown>;
  requestId: string | null;
}

export function parseChatEnvelope(raw: string): ChatEnvelope | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || typeof parsed.type !== "string" || parsed.type.length === 0) {
    return null;
  }
  const payload = parsed.payload === undefined ? {} : parsed.payload;
  if (!isRecord(payload)) {
    return null;
  }
  const requestId = parsed.request_id;
  if (requestId !== undefined && typeof requestId !== "string") {
    return null;
  }
  return {
    type: parsed.type,
    payload,
    requestId: typeof requestId === "string" ? requestId : null,
  };
}

export function chatEvent(
  type: string,
  payload: Record<string, unknown>,
  requestId: string | null = null,
): string {
  const frame: Record<string, unknown> = { type, payload };
  if (requestId) {
    frame.request_id = requestId;
  }
  return JSON.stringify(frame);
}

export function readString(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
