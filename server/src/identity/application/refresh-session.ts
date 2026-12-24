import { InvalidCredentialsError } from "../domain/errors";
import { UserRepository } from "../domain/user.repository";
import { SessionTokens } from "./issue-session";
import { JwtTokenCodec } from "./jwt-token-codec";
import { RefreshTokenStore } from "./refresh-token.store";

export class RefreshSession {
  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly users: UserRepository,
  ) {}

  async execute(refreshToken: string): Promise<SessionTokens> {
    const claims = this.tokens.verifyRefresh(refreshToken);
    if (!claims) {
      throw new InvalidCredentialsError();
    }
    const now = new Date();
    const stored = await this.refreshTokens.find(claims.jti);
    if (!stored || stored.userId !== claims.userId) {
      throw new InvalidCredentialsError();
    }
    if (stored.revokedAt) {
      if (stored.revokeReason === "rotated" || stored.revokeReason === "reuse") {
        await this.refreshTokens.revokeAllForUser(claims.userId, now, "reuse");
      }
      throw new InvalidCredentialsError();
    }
    if (stored.expiresAt <= now) {
      throw new InvalidCredentialsError();
    }
    const user = await this.users.findById(claims.userId);
    if (!user || !user.isActive) {
      await this.refreshTokens.revoke(claims.jti, now, "inactive");
      throw new InvalidCredentialsError();
    }
    const next = this.tokens.signRefresh(claims.userId);
    const rotated = await this.refreshTokens.rotate(
      claims.jti,
      { jti: next.jti, userId: claims.userId, expiresAt: next.expiresAt },
      now,
    );
    if (!rotated) {
      await this.refreshTokens.revokeAllForUser(claims.userId, now, "reuse");
      throw new InvalidCredentialsError();
    }
    return {
      access: this.tokens.signAccess(claims.userId),
      refresh: next.token,
    };
  }
}
