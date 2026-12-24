import { Message } from "./message";

export interface HistoryQuery {
  beforeSequence?: number;
  afterSequence?: number;
  limit: number;
}

export abstract class MessageRepository {
  abstract findBySenderAndClientId(senderId: number, clientId: string): Promise<Message | null>;
  abstract listByRoom(roomId: string, query: HistoryQuery): Promise<Message[]>;
  abstract insert(message: Message): Promise<void>;
}
