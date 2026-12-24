import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Inject, Logger } from "@nestjs/common";
import { Response } from "express";

import { HTTP_ERROR_MAPPERS, HttpErrorMapper } from "./http-error.mapper";

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  constructor(@Inject(HTTP_ERROR_MAPPERS) private readonly mappers: HttpErrorMapper[]) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    for (const mapper of this.mappers) {
      const mapped = mapper.map(exception);
      if (mapped) {
        response.status(mapped.status).json(mapped.body);
        return;
      }
    }
    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }
    this.logger.error(exception instanceof Error ? exception.name : "Unhandled error");
    response.status(500).json({ detail: "Internal server error" });
  }
}
