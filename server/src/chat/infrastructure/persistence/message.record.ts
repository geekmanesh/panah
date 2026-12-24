import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "messages" })
export class MessageRecord {
  @PrimaryColumn({ type: "uuid" })
  id: string;

  @Column({ name: "room_id", type: "uuid" })
  roomId: string;

  @Column({ name: "sender_id", type: "int" })
  senderId: number;

  @Column({ type: "bigint" })
  sequence: string;

  @Column({ name: "client_id", type: "uuid" })
  clientId: string;

  @Column({ type: "text" })
  body: string;

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
