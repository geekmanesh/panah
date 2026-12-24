import { Message } from "../../domain/message";
import { Room } from "../../domain/room";
import { MessageRecord } from "./message.record";
import { RoomMemberRecord } from "./room-member.record";
import { RoomRecord } from "./room.record";

export function toDomainRoom(row: RoomRecord, members: RoomMemberRecord[]): Room {
  return Room.rehydrate({
    id: row.id,
    kind: row.kind,
    title: row.title,
    directKey: row.directKey,
    createdAt: row.createdAt,
    members: members.map((member) => ({
      userId: member.userId,
      role: member.role,
      joinedAt: member.joinedAt,
    })),
    messageSequence: Number(row.messageSequence),
  });
}

export function toDomainMessage(row: MessageRecord): Message {
  return Message.create({
    id: row.id,
    roomId: row.roomId,
    senderId: row.senderId,
    sequence: Number(row.sequence),
    clientId: row.clientId,
    body: row.body,
    createdAt: row.createdAt,
  });
}
