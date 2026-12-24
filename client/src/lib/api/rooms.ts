import { apiFetch } from "@/lib/api/client";
import type { Room } from "@/lib/chat/types";

export function listRooms(): Promise<Room[]> {
  return apiFetch<Room[]>("/api/rooms/");
}

export function createDirectRoom(username: string): Promise<Room> {
  return apiFetch<Room>("/api/rooms/direct/", {
    method: "POST",
    body: JSON.stringify({ username }),
  });
}

export function createGroupRoom(title: string): Promise<Room> {
  return apiFetch<Room>("/api/rooms/groups/", {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function addRoomMember(roomId: string, username: string): Promise<void> {
  return apiFetch<void>(`/api/rooms/${roomId}/members/`, {
    method: "POST",
    body: JSON.stringify({ username }),
  });
}

export function removeRoomMember(roomId: string, username: string): Promise<void> {
  return apiFetch<void>(`/api/rooms/${roomId}/members/${encodeURIComponent(username)}/`, {
    method: "DELETE",
  });
}
