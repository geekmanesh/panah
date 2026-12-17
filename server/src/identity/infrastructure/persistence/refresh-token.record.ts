import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ name: "refresh_tokens" })
export class RefreshTokenRecord {
  @PrimaryColumn({ type: "uuid" })
  jti: string;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt: Date;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt: Date | null;
}
