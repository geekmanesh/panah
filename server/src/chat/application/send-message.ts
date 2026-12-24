import { randomUUID } from "node:crypto";

import { GetActiveUser } from "../../identity/application/get-active-user";
import { MessageRepository } from "../domain/message.repository";
import { Message } from "../domain/message";
import { MessageBody } from "../domain/message-body";
import { MessageSendStore } from "../domain/message-send.store";
import {
  InvalidClientIdError,
  InvalidMessageBodyError,
  SendRateLimitedError,
  UserUnavailableError,
} from "../domain/errors";
import { parseUuid } from "../domain/ids";
import { RoomRepository } from "../domain/room.repository";
import { requireMembership } from "./require-membership";
import { SendRateLimiter } from "./send-rate-limiter";

export interface SentMessage {
  id: string;
  roomId: string;
  sender: { username: string };
  sequence: number;
  clientId: string;
  body: string;
  createdAt: Date;
  duplicate: boolean;
}

export class SendMessage {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly messages: MessageRepository,
    private readonly sends: MessageSendStore,
    private readonly users: GetActiveUser,
    private readonly limiter: SendRateLimiter,
  ) {}

  async execute(
    actorId: number,
    rawRoomId: string,
    rawClientId: string,
    rawBody: string,
  ): Promise<SentMessage> {
    const actor = await this.users.byId(actorId);
    if (!actor) {
      throw new UserUnavailableError();
    }
    const room = await requireMembership(this.rooms, rawRoomId, actor.id);
    const clientId = parseUuid(rawClientId);
    if (!clientId) {
      throw new InvalidClientIdError();
    }
    const existing = await this.messages.findBySenderAndClientId(actor.id, clientId);
    if (existing) {
      if (existing.roomId !== room.id) {
        throw new InvalidClientIdError();
      }
      return this.toSent(existing, actor.username, true);
    }
    const body = MessageBody.parse(rawBody);
    if (!body) {
      throw new InvalidMessageBodyError("Message body must be 1-8192 characters.");
    }
    if (!this.limiter.consume(actor.id)) {
      throw new SendRateLimitedError();
    }
    const persisted = await this.sends.persistNew({
      roomId: room.id,
      senderId: actor.id,
      clientId,
      body: body.value,
      messageId: randomUUID(),
      createdAt: new Date(),
    });
    if (persisted.message.roomId !== room.id) {
      throw new InvalidClientIdError();
    }
    return this.toSent(persisted.message, actor.username, persisted.duplicate);
  }

  private toSent(message: Message, username: string, duplicate: boolean): SentMessage {
    return {
      id: message.id,
      roomId: message.roomId,
      sender: { username },
      sequence: message.sequence,
      clientId: message.clientId,
      body: message.body,
      createdAt: message.createdAt,
      duplicate,
    };
  }
}
