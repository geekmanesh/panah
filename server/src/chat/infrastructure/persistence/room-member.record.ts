import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";

import { RoomRecord } from "./room.record";

@Entity({ name: "room_members" })
export class RoomMemberRecord {
  @PrimaryColumn({ name: "room_id", type: "uuid" })
  roomId: string;

  @PrimaryColumn({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 16 })
  role: "member" | "admin";

  @Column({ name: "joined_at", type: "timestamptz" })
  joinedAt: Date;

  @ManyToOne(() => RoomRecord, (room) => room.members)
  @JoinColumn({ name: "room_id" })
  room: RoomRecord;
}
