import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

import { LoginUser } from "../application/login-user";
import { LogoutSession } from "../application/logout-session";
import { RefreshSession } from "../application/refresh-session";
import { RegisterUser } from "../application/register-user";
import { AuthenticatedRequest, JwtAuthGuard } from "./jwt-auth.guard";

class CredentialsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  username: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}

class RefreshDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  refresh: string;
}

const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): number => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().userId;
});

@Controller("auth")
export class AuthController {
  constructor(
    private readonly registerUser: RegisterUser,
    private readonly loginUser: LoginUser,
    private readonly refreshSession: RefreshSession,
    private readonly logoutSession: LogoutSession,
  ) {}

  @Post("register")
  @HttpCode(201)
  register(@Body() body: CredentialsDto) {
    return this.registerUser.execute(body.username, body.password);
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() body: CredentialsDto) {
    return this.loginUser.execute(body.username, body.password);
  }

  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() body: RefreshDto) {
    return this.refreshSession.execute(body.refresh);
  }

  @Post("logout")
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  logout(@CurrentUser() userId: number, @Body() body: RefreshDto) {
    return this.logoutSession.execute(userId, body.refresh);
  }
}
