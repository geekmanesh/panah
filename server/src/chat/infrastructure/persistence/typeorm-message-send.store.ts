import { Injectable } from "@nestjs/common";
import { QueryFailedError, DataSource } from "typeorm";

import { RoomAccessDeniedError } from "../../domain/errors";
import { MessageSendStore, PersistSendInput, PersistSendResult } from "../../domain/message-send.store";
import { toDomainMessage } from "./chat.mapper";
import { MessageRecord } from "./message.record";
import { RoomMemberRecord } from "./room-member.record";
import { RoomRecord } from "./room.record";

@Injectable()
export class TypeormMessageSendStore extends MessageSendStore {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async persistNew(input: PersistSendInput): Promise<PersistSendResult> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const existing = await manager.findOne(MessageRecord, {
          where: { senderId: input.senderId, clientId: input.clientId },
        });
        if (existing) {
          return { message: toDomainMessage(existing), duplicate: true };
        }
        const room = await manager.findOne(RoomRecord, {
          where: { id: input.roomId },
          lock: { mode: "pessimistic_write" },
        });
        const membership = await manager.findOne(RoomMemberRecord, {
          where: { roomId: input.roomId, userId: input.senderId },
        });
        if (!room || !membership) {
          throw new RoomAccessDeniedError();
        }
        const sequence = Number(room.messageSequence) + 1;
        room.messageSequence = String(sequence);
        await manager.save(room);
        const saved = await manager.save(
          manager.create(MessageRecord, {
            id: input.messageId,
            roomId: input.roomId,
            senderId: input.senderId,
            sequence: String(sequence),
            clientId: input.clientId,
            body: input.body,
            createdAt: input.createdAt,
          }),
        );
        return { message: toDomainMessage(saved), duplicate: false };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existing = await this.dataSource.getRepository(MessageRecord).findOne({
          where: { senderId: input.senderId, clientId: input.clientId },
        });
        if (existing) {
          return { message: toDomainMessage(existing), duplicate: true };
        }
      }
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof QueryFailedError && (error.driverError as { code?: string }).code === "23505";
}
