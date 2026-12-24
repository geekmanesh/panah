import { JwtTokenCodec } from "./jwt-token-codec";
import { RefreshTokenStore } from "./refresh-token.store";

export interface SessionTokens {
  access: string;
  refresh: string;
}

export class IssueSession {
  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly refreshTokens: RefreshTokenStore,
  ) {}

  async execute(userId: number): Promise<SessionTokens> {
    const refresh = this.tokens.signRefresh(userId);
    await this.refreshTokens.save({
      jti: refresh.jti,
      userId,
      expiresAt: refresh.expiresAt,
    });
    return {
      access: this.tokens.signAccess(userId),
      refresh: refresh.token,
    };
  }
}
