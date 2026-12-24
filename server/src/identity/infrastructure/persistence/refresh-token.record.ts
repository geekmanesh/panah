import { Column, Entity, PrimaryColumn } from "typeorm";

import { RefreshRevokeReason } from "../../application/refresh-token.store";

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

  @Column({ name: "revoke_reason", type: "varchar", length: 16, nullable: true })
  revokeReason: RefreshRevokeReason | null;
}
