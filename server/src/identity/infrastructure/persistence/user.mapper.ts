import { User } from "../../domain/user";
import { Username } from "../../domain/username";
import { UserRecord } from "./user.record";

export function toDomainUser(row: UserRecord): User {
  const username = Username.parse(row.username);
  if (!username) {
    throw new Error("Stored username is invalid");
  }
  return User.rehydrate({
    id: row.id,
    username,
    passwordHash: row.passwordHash,
    isActive: row.isActive,
    createdAt: row.createdAt,
  });
}
