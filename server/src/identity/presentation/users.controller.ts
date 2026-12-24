import { Controller, Get, UseGuards } from "@nestjs/common";
import { createParamDecorator, ExecutionContext } from "@nestjs/common";

import { AuthenticatedRequest, JwtAuthGuard } from "./jwt-auth.guard";

const CurrentUsername = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().username;
});

@Controller("users")
export class UsersController {
  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUsername() username: string): { username: string } {
    return { username };
  }
}
