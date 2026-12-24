import { Message } from "./message";

export interface PersistSendInput {
  roomId: string;
  senderId: number;
  clientId: string;
  body: string;
  messageId: string;
  createdAt: Date;
}

export interface PersistSendResult {
  message: Message;
  duplicate: boolean;
}

export abstract class MessageSendStore {
  abstract persistNew(input: PersistSendInput): Promise<PersistSendResult>;
}
