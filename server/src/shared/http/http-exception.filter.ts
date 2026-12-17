import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import { Response } from "express";

import {
  InvalidCredentialsError,
  InvalidUsernameError,
  UsernameTakenError,
  WeakPasswordError,
} from "../../identity/domain/errors";

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof InvalidCredentialsError) {
      response.status(401).json({ detail: "Invalid credentials" });
      return;
    }
    if (exception instanceof InvalidUsernameError || exception instanceof UsernameTakenError) {
      response.status(400).json({ username: [exception.message] });
      return;
    }
    if (exception instanceof WeakPasswordError) {
      response.status(400).json({ password: [exception.message] });
      return;
    }
    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }
    this.logger.error(exception instanceof Error ? exception.message : "Unhandled error");
    response.status(500).json({ detail: "Internal server error" });
  }
}
