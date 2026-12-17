export interface RefreshTokenRecord {
  jti: string;
  userId: number;
  expiresAt: Date;
}

export abstract class RefreshTokenStore {
  abstract save(record: RefreshTokenRecord): Promise<void>;
  abstract revoke(jti: string, at: Date): Promise<boolean>;
}
