import { Column, Entity, OneToMany, PrimaryColumn } from "typeorm";

import { RoomMemberRecord } from "./room-member.record";

@Entity({ name: "rooms" })
export class RoomRecord {
  @PrimaryColumn({ type: "uuid" })
  id: string;

  @Column({ type: "varchar", length: 16 })
  kind: "direct" | "group";

  @Column({ type: "varchar", length: 80, nullable: true })
  title: string | null;

  @Column({ name: "direct_key", type: "varchar", length: 64, nullable: true, unique: true })
  directKey: string | null;

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "message_sequence", type: "bigint", default: 0 })
  messageSequence: string;

  @OneToMany(() => RoomMemberRecord, (member) => member.room)
  members: RoomMemberRecord[];
}
