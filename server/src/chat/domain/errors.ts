export class InvalidRoomIdError extends Error {
  constructor() {
    super("Invalid room id");
    this.name = "InvalidRoomIdError";
  }
}

export class InvalidClientIdError extends Error {
  constructor() {
    super("Invalid client id");
    this.name = "InvalidClientIdError";
  }
}

export class InvalidMessageBodyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidMessageBodyError";
  }
}

export class InvalidGroupTitleError extends Error {
  constructor() {
    super("Group title must be 1-80 characters.");
    this.name = "InvalidGroupTitleError";
  }
}

export class RoomAccessDeniedError extends Error {
  constructor() {
    super("Room not found");
    this.name = "RoomAccessDeniedError";
  }
}

export class UserUnavailableError extends Error {
  constructor() {
    super("User is not available.");
    this.name = "UserUnavailableError";
  }
}

export class DirectRoomConflictError extends Error {
  constructor() {
    super("Direct room already exists");
    this.name = "DirectRoomConflictError";
  }
}

export class DirectRoomSelfError extends Error {
  constructor() {
    super("Cannot create a direct room with yourself.");
    this.name = "DirectRoomSelfError";
  }
}

export class RoomLimitError extends Error {
  constructor() {
    super("Room limit reached.");
    this.name = "RoomLimitError";
  }
}

export class MembershipChangeDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MembershipChangeDeniedError";
  }
}

export class SendRateLimitedError extends Error {
  constructor() {
    super("Too many messages");
    this.name = "SendRateLimitedError";
  }
}

export class InvalidHistoryQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidHistoryQueryError";
  }
}
