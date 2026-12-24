import { SentMessage } from "./send-message";

export interface ChatSocket {
  readonly readyState: number;
  send(data: string): void;
}

export abstract class ChatRealtime {
  abstract attach(socket: ChatSocket): void;
  abstract detach(socket: ChatSocket): void;
  abstract bind(socket: ChatSocket, userId: number): void;
  abstract publishNew(message: SentMessage): Promise<void>;
}
