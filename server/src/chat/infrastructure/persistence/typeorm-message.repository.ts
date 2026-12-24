import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { HistoryQuery, MessageRepository } from "../../domain/message.repository";
import { Message } from "../../domain/message";
import { toDomainMessage } from "./chat.mapper";
import { MessageRecord } from "./message.record";

@Injectable()
export class TypeormMessageRepository extends MessageRepository {
  constructor(
    @InjectRepository(MessageRecord)
    private readonly messages: Repository<MessageRecord>,
  ) {
    super();
  }

  async findBySenderAndClientId(senderId: number, clientId: string): Promise<Message | null> {
    const row = await this.messages.findOne({ where: { senderId, clientId } });
    return row ? toDomainMessage(row) : null;
  }

  async listByRoom(roomId: string, query: HistoryQuery): Promise<Message[]> {
    const builder = this.messages
      .createQueryBuilder("message")
      .where("message.room_id = :roomId", { roomId })
      .take(query.limit);
    if (query.afterSequence !== undefined) {
      builder
        .andWhere("message.sequence > :afterSequence", { afterSequence: query.afterSequence })
        .orderBy("message.sequence", "ASC");
    } else {
      if (query.beforeSequence !== undefined) {
        builder.andWhere("message.sequence < :beforeSequence", { beforeSequence: query.beforeSequence });
      }
      builder.orderBy("message.sequence", "DESC");
    }
    const rows = await builder.getMany();
    return rows.map(toDomainMessage);
  }

  async insert(message: Message): Promise<void> {
    await this.messages.save(
      this.messages.create({
        id: message.id,
        roomId: message.roomId,
        senderId: message.senderId,
        sequence: String(message.sequence),
        clientId: message.clientId,
        body: message.body,
        createdAt: message.createdAt,
      }),
    );
  }
}
