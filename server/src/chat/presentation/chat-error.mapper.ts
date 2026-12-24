import { HttpErrorMapper, MappedHttpError } from "../../shared/http/http-error.mapper";
import {
  DirectRoomSelfError,
  InvalidClientIdError,
  InvalidGroupTitleError,
  InvalidHistoryQueryError,
  InvalidMessageBodyError,
  InvalidRoomIdError,
  MembershipChangeDeniedError,
  RoomAccessDeniedError,
  RoomLimitError,
  SendRateLimitedError,
  UserUnavailableError,
} from "../domain/errors";

export class ChatHttpErrorMapper extends HttpErrorMapper {
  map(exception: unknown): MappedHttpError | null {
    if (exception instanceof RoomAccessDeniedError || exception instanceof InvalidRoomIdError) {
      return { status: 404, body: { detail: "Room not found" } };
    }
    if (exception instanceof UserUnavailableError) {
      return { status: 400, body: { username: [exception.message] } };
    }
    if (
      exception instanceof DirectRoomSelfError ||
      exception instanceof InvalidGroupTitleError ||
      exception instanceof RoomLimitError ||
      exception instanceof MembershipChangeDeniedError
    ) {
      return { status: 400, body: { detail: exception.message } };
    }
    if (
      exception instanceof InvalidClientIdError ||
      exception instanceof InvalidMessageBodyError ||
      exception instanceof InvalidHistoryQueryError
    ) {
      return { status: 400, body: { detail: exception.message } };
    }
    if (exception instanceof SendRateLimitedError) {
      return { status: 429, body: { detail: "Too many requests" } };
    }
    return null;
  }
}
