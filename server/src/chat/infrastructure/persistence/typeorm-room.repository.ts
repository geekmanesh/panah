import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, QueryFailedError, Repository } from "typeorm";

import { DirectRoomConflictError } from "../../domain/errors";
import { Room } from "../../domain/room";
import { RoomRepository } from "../../domain/room.repository";
import { toDomainRoom } from "./chat.mapper";
import { RoomMemberRecord } from "./room-member.record";
import { RoomRecord } from "./room.record";

@Injectable()
export class TypeormRoomRepository extends RoomRepository {
  constructor(
    @InjectRepository(RoomRecord)
    private readonly rooms: Repository<RoomRecord>,
    @InjectRepository(RoomMemberRecord)
    private readonly members: Repository<RoomMemberRecord>,
  ) {
    super();
  }

  async findById(id: string): Promise<Room | null> {
    const row = await this.rooms.findOne({ where: { id } });
    return row ? this.hydrate(row) : null;
  }

  async findDirectByKey(directKey: string): Promise<Room | null> {
    const row = await this.rooms.findOne({ where: { directKey } });
    return row ? this.hydrate(row) : null;
  }

  async listForUser(userId: number): Promise<Room[]> {
    const memberships = await this.members.find({ where: { userId } });
    if (memberships.length === 0) {
      return [];
    }
    const rows = await this.rooms.find({ where: { id: In(memberships.map((item) => item.roomId)) } });
    const rooms: Room[] = [];
    for (const row of rows) {
      rooms.push(await this.hydrate(row));
    }
    return rooms;
  }

  async countForUser(userId: number): Promise<number> {
    return this.members.count({ where: { userId } });
  }

  async save(room: Room): Promise<void> {
    try {
      await this.rooms.manager.transaction(async (manager) => {
        await manager.save(
          manager.create(RoomRecord, {
            id: room.id,
            kind: room.kind,
            title: room.title,
            directKey: room.directKey,
            createdAt: room.createdAt,
            messageSequence: String(room.messageSequence),
          }),
        );
        const existing = await manager.find(RoomMemberRecord, { where: { roomId: room.id } });
        const nextIds = new Set(room.listMembers().map((member) => member.userId));
        for (const member of existing) {
          if (!nextIds.has(member.userId)) {
            await manager.delete(RoomMemberRecord, { roomId: room.id, userId: member.userId });
          }
        }
        for (const member of room.listMembers()) {
          await manager.save(
            manager.create(RoomMemberRecord, {
              roomId: room.id,
              userId: member.userId,
              role: member.role,
              joinedAt: member.joinedAt,
            }),
          );
        }
      });
    } catch (error) {
      if (isUniqueViolation(error) && room.directKey) {
        throw new DirectRoomConflictError();
      }
      throw error;
    }
  }

  private async hydrate(row: RoomRecord): Promise<Room> {
    const members = await this.members.find({ where: { roomId: row.id } });
    return toDomainRoom(row, members);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof QueryFailedError && (error.driverError as { code?: string }).code === "23505";
}
