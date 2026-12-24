import { Injectable } from "@nestjs/common";

import { ChatRealtime, ChatSocket } from "../application/chat-realtime";
import { chatEvent } from "../application/chat-envelope";
import { SentMessage } from "../application/send-message";
import { RoomRepository } from "../domain/room.repository";

interface ChatSession {
  userId: number | null;
}

const SOCKET_OPEN = 1;

@Injectable()
export class MemoryChatRealtime extends ChatRealtime {
  private readonly sessions = new Map<ChatSocket, ChatSession>();

  constructor(private readonly rooms: RoomRepository) {
    super();
  }

  attach(socket: ChatSocket): void {
    this.sessions.set(socket, { userId: null });
  }

  detach(socket: ChatSocket): void {
    this.sessions.delete(socket);
  }

  bind(socket: ChatSocket, userId: number): void {
    const session = this.sessions.get(socket);
    if (session) {
      session.userId = userId;
    }
  }

  async publishNew(message: SentMessage): Promise<void> {
    const room = await this.rooms.findById(message.roomId);
    if (!room) {
      return;
    }
    const frame = chatEvent("message.new", {
      id: message.id,
      room_id: message.roomId,
      sender: message.sender,
      sequence: message.sequence,
      client_id: message.clientId,
      body: message.body,
      created_at: message.createdAt.toISOString(),
    });
    for (const [socket, session] of this.sessions) {
      if (session.userId === null || !room.membership(session.userId)) {
        continue;
      }
      if (socket.readyState === SOCKET_OPEN) {
        socket.send(frame);
      }
    }
  }
}
