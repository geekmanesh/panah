export interface SignedRefreshToken {
  token: string;
  jti: string;
  expiresAt: Date;
}

export interface AccessClaims {
  userId: number;
}

export interface RefreshClaims {
  userId: number;
  jti: string;
}

export abstract class JwtTokenCodec {
  abstract signAccess(userId: number): string;
  abstract signRefresh(userId: number): SignedRefreshToken;
  abstract verifyAccess(token: string): AccessClaims | null;
  abstract verifyRefresh(token: string): RefreshClaims | null;
}
