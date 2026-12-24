import {
  InvalidCredentialsError,
  InvalidUsernameError,
  UsernameTakenError,
  WeakPasswordError,
} from "../domain/errors";
import { HttpErrorMapper, MappedHttpError } from "../../shared/http/http-error.mapper";

export class IdentityHttpErrorMapper extends HttpErrorMapper {
  map(exception: unknown): MappedHttpError | null {
    if (exception instanceof InvalidCredentialsError) {
      return { status: 401, body: { detail: "Invalid credentials" } };
    }
    if (exception instanceof InvalidUsernameError || exception instanceof UsernameTakenError) {
      return { status: 400, body: { username: [exception.message] } };
    }
    if (exception instanceof WeakPasswordError) {
      return { status: 400, body: { password: [exception.message] } };
    }
    return null;
  }
}
