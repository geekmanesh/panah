import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Request } from "express";

import { GetActiveUser } from "../application/get-active-user";
import { JwtTokenCodec } from "../application/jwt-token-codec";
import { InvalidCredentialsError } from "../domain/errors";

export interface AuthenticatedRequest extends Request {
  userId: number;
  username: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly activeUsers: GetActiveUser,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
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
    const user = await this.activeUsers.byId(claims.userId);
    if (!user) {
      throw new InvalidCredentialsError();
    }
    request.userId = user.id;
    request.username = user.username;
    return true;
  }
}
