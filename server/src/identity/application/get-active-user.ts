import { UserRepository } from "../domain/user.repository";
import { Username } from "../domain/username";

export interface ActiveUser {
  id: number;
  username: string;
}

export class GetActiveUser {
  constructor(private readonly users: UserRepository) {}

  async execute(rawUsername: string): Promise<ActiveUser | null> {
    const username = Username.parse(rawUsername);
    if (!username) {
      return null;
    }
    const user = await this.users.findByUsername(username);
    if (!user || !user.isActive || user.id === null) {
      return null;
    }
    return { id: user.id, username: user.username.value };
  }
}
