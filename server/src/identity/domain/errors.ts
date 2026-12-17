export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid credentials");
    this.name = "InvalidCredentialsError";
  }
}

export class InvalidUsernameError extends Error {
  constructor() {
    super("Username must be 3-32 characters: a-z, 0-9, underscore.");
    this.name = "InvalidUsernameError";
  }
}

export class UsernameTakenError extends Error {
  constructor() {
    super("Username is not available.");
    this.name = "UsernameTakenError";
  }
}

export class WeakPasswordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeakPasswordError";
  }
}
