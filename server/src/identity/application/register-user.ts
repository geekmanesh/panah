import { InvalidUsernameError, UsernameTakenError, WeakPasswordError } from "../domain/errors";
import { passwordRejection } from "../domain/password-policy";
import { User } from "../domain/user";
import { UserRepository } from "../domain/user.repository";
import { Username } from "../domain/username";
import { IssueSession, SessionTokens } from "./issue-session";
import { PasswordHasher } from "./password-hasher";

export interface RegisteredSession extends SessionTokens {
  username: string;
}

export class RegisterUser {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly sessions: IssueSession,
  ) {}

  async execute(rawUsername: string, password: string): Promise<RegisteredSession> {
    const username = Username.parse(rawUsername);
    if (!username) {
      throw new InvalidUsernameError();
    }
    const rejection = passwordRejection(password, username.value);
    if (rejection) {
      throw new WeakPasswordError(rejection);
    }
    const existing = await this.users.findByUsername(username);
    if (existing) {
      throw new UsernameTakenError();
    }
    const passwordHash = await this.passwords.hash(password);
    const user = await this.users.insert(User.register(username, passwordHash, new Date()));
    if (user.id === null) {
      throw new Error("User id missing after insert");
    }
    const session = await this.sessions.execute(user.id);
    return { username: user.username.value, ...session };
  }
}
