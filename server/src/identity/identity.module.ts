import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { GetActiveUser } from "./application/get-active-user";
import { IssueSession } from "./application/issue-session";
import { JwtTokenCodec } from "./application/jwt-token-codec";
import { LoginUser } from "./application/login-user";
import { LogoutSession } from "./application/logout-session";
import { PasswordHasher } from "./application/password-hasher";
import { RefreshSession } from "./application/refresh-session";
import { RefreshTokenStore } from "./application/refresh-token.store";
import { RegisterUser } from "./application/register-user";
import { UserRepository } from "./domain/user.repository";
import { JsonWebTokenCodec } from "./infrastructure/auth/jwt-token-codec";
import { Argon2PasswordHasher } from "./infrastructure/crypto/argon2-password-hasher";
import { RefreshTokenRecord } from "./infrastructure/persistence/refresh-token.record";
import { TypeormRefreshTokenStore } from "./infrastructure/persistence/typeorm-refresh-token.store";
import { TypeormUserRepository } from "./infrastructure/persistence/typeorm-user.repository";
import { UserRecord } from "./infrastructure/persistence/user.record";
import { AuthController } from "./presentation/auth.controller";
import { IdentityHttpErrorMapper } from "./presentation/identity-error.filter";
import { JwtAuthGuard } from "./presentation/jwt-auth.guard";
import { UsersController } from "./presentation/users.controller";

@Module({
  imports: [TypeOrmModule.forFeature([UserRecord, RefreshTokenRecord])],
  controllers: [AuthController, UsersController],
  providers: [
    { provide: UserRepository, useClass: TypeormUserRepository },
    { provide: RefreshTokenStore, useClass: TypeormRefreshTokenStore },
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    { provide: JwtTokenCodec, useClass: JsonWebTokenCodec },
    JwtAuthGuard,
    IdentityHttpErrorMapper,
    {
      provide: IssueSession,
      useFactory: (tokens: JwtTokenCodec, refreshTokens: RefreshTokenStore) =>
        new IssueSession(tokens, refreshTokens),
      inject: [JwtTokenCodec, RefreshTokenStore],
    },
    {
      provide: RegisterUser,
      useFactory: (users: UserRepository, passwords: PasswordHasher, sessions: IssueSession) =>
        new RegisterUser(users, passwords, sessions),
      inject: [UserRepository, PasswordHasher, IssueSession],
    },
    {
      provide: LoginUser,
      useFactory: async (users: UserRepository, passwords: PasswordHasher, sessions: IssueSession) => {
        const dummyPasswordHash = await passwords.hash("dummy-password-not-used-for-login");
        return new LoginUser(users, passwords, sessions, dummyPasswordHash);
      },
      inject: [UserRepository, PasswordHasher, IssueSession],
    },
    {
      provide: RefreshSession,
      useFactory: (
        tokens: JwtTokenCodec,
        refreshTokens: RefreshTokenStore,
        users: UserRepository,
      ) => new RefreshSession(tokens, refreshTokens, users),
      inject: [JwtTokenCodec, RefreshTokenStore, UserRepository],
    },
    {
      provide: LogoutSession,
      useFactory: (tokens: JwtTokenCodec, refreshTokens: RefreshTokenStore) =>
        new LogoutSession(tokens, refreshTokens),
      inject: [JwtTokenCodec, RefreshTokenStore],
    },
    {
      provide: GetActiveUser,
      useFactory: (users: UserRepository) => new GetActiveUser(users),
      inject: [UserRepository],
    },
  ],
  exports: [GetActiveUser, IdentityHttpErrorMapper, JwtAuthGuard, JwtTokenCodec],
})
export class IdentityModule {}
