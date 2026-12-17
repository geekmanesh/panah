import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Request } from "express";

import { JwtTokenCodec } from "../application/jwt-token-codec";
import { InvalidCredentialsError } from "../domain/errors";

export interface AuthenticatedRequest extends Request {
  userId: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: JwtTokenCodec) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization ?? "";
    const match = /^Bearer (\S+)$/.exec(header);
    if (!match) {
      throw new InvalidCredentialsError();
    }
    const claims = this.tokens.verifyAccess(match[1]);
    if (!claims) {
      throw new InvalidCredentialsError();
    }
    request.userId = claims.userId;
    return true;
  }
}
