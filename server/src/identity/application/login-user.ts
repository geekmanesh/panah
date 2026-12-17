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
  ) {}

  async execute(rawUsername: string, password: string): Promise<LoggedInSession> {
    const username = Username.parse(rawUsername);
    if (!username) {
      throw new InvalidCredentialsError();
    }
    const user = await this.users.findByUsername(username);
    if (!user || !user.isActive || user.id === null) {
      throw new InvalidCredentialsError();
    }
    const matches = await this.passwords.verify(user.passwordHash, password);
    if (!matches) {
      throw new InvalidCredentialsError();
    }
    const session = await this.sessions.execute(user.id);
    return { username: user.username.value, ...session };
  }
}
