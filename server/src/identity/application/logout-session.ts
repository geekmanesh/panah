import { InvalidCredentialsError } from "../domain/errors";
import { JwtTokenCodec } from "./jwt-token-codec";
import { RefreshTokenStore } from "./refresh-token.store";

export class LogoutSession {
  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly refreshTokens: RefreshTokenStore,
  ) {}

  async execute(userId: number, refreshToken: string): Promise<void> {
    const claims = this.tokens.verifyRefresh(refreshToken);
    if (!claims || claims.userId !== userId) {
      throw new InvalidCredentialsError();
    }
    const revoked = await this.refreshTokens.revoke(claims.jti, new Date(), "logout");
    if (!revoked) {
      throw new InvalidCredentialsError();
    }
  }
}
