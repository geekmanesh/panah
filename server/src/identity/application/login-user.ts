import { InvalidCredentialsError } from "../domain/errors";
import { UserRepository } from "../domain/user.repository";
import { Username } from "../domain/username";
import { IssueSession, SessionTokens } from "./issue-session";
import { PasswordHasher } from "./password-hasher";

export interface LoggedInSession extends SessionTokens {
  username: string;
}

export class LoginUser {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly sessions: IssueSession,
    private readonly dummyPasswordHash: string,
  ) {}

  async execute(rawUsername: string, password: string): Promise<LoggedInSession> {
    const username = Username.parse(rawUsername);
    const user = username ? await this.users.findByUsername(username) : null;
    const passwordHash = user?.passwordHash ?? this.dummyPasswordHash;
    const matches = await this.passwords.verify(passwordHash, password);
    if (!username || !user || !user.isActive || user.id === null || !matches) {
      throw new InvalidCredentialsError();
    }
    const session = await this.sessions.execute(user.id);
    return { username: user.username.value, ...session };
  }
}
