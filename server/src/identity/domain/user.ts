import { Username } from "./username";

export interface UserProps {
  id: number;
  username: Username;
  passwordHash: string;
  isActive: boolean;
  createdAt: Date;
}

export class User {
  private constructor(
    readonly id: number | null,
    readonly username: Username,
    readonly passwordHash: string,
    readonly isActive: boolean,
    readonly createdAt: Date,
  ) {}

  static register(username: Username, passwordHash: string, createdAt: Date): User {
    return new User(null, username, passwordHash, true, createdAt);
  }

  static rehydrate(props: UserProps): User {
    return new User(props.id, props.username, props.passwordHash, props.isActive, props.createdAt);
  }

  withId(id: number): User {
    return new User(id, this.username, this.passwordHash, this.isActive, this.createdAt);
  }
}
