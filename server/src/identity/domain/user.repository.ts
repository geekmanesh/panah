import { User } from "./user";
import { Username } from "./username";

export abstract class UserRepository {
  abstract findByUsername(username: Username): Promise<User | null>;
  abstract findById(id: number): Promise<User | null>;
  abstract insert(user: User): Promise<User>;
}
