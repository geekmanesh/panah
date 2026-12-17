import { InvalidCredentialsError } from "../domain/errors";
import { UserRepository } from "../domain/user.repository";
import { IssueSession, SessionTokens } from "./issue-session";
import { JwtTokenCodec } from "./jwt-token-codec";
import { RefreshTokenStore } from "./refresh-token.store";

export class RefreshSession {
  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly users: UserRepository,
    private readonly sessions: IssueSession,
  ) {}

  async execute(refreshToken: string): Promise<SessionTokens> {
    const claims = this.tokens.verifyRefresh(refreshToken);
    if (!claims) {
      throw new InvalidCredentialsError();
    }
    const user = await this.users.findById(claims.userId);
    if (!user || !user.isActive) {
      await this.refreshTokens.revoke(claims.jti, new Date());
      throw new InvalidCredentialsError();
    }
    const revoked = await this.refreshTokens.revoke(claims.jti, new Date());
    if (!revoked) {
      throw new InvalidCredentialsError();
    }
    return this.sessions.execute(claims.userId);
  }
}
