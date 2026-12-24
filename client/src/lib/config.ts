function trimSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

export const API_URL = trimSlash(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000");
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws/chat/";
