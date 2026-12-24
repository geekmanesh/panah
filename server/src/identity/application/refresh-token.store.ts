export type RefreshRevokeReason = "rotated" | "logout" | "inactive" | "reuse";

export interface RefreshTokenRecord {
  jti: string;
  userId: number;
  expiresAt: Date;
}

export interface StoredRefreshToken extends RefreshTokenRecord {
  revokedAt: Date | null;
  revokeReason: RefreshRevokeReason | null;
}

export abstract class RefreshTokenStore {
  abstract save(record: RefreshTokenRecord): Promise<void>;
  abstract find(jti: string): Promise<StoredRefreshToken | null>;
  abstract revoke(jti: string, at: Date, reason: RefreshRevokeReason): Promise<boolean>;
  abstract rotate(currentJti: string, next: RefreshTokenRecord, at: Date): Promise<boolean>;
  abstract revokeAllForUser(userId: number, at: Date, reason: RefreshRevokeReason): Promise<void>;
}
