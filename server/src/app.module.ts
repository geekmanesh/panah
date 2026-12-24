import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { config as loadEnv } from "dotenv";

import { AppConfigModule } from "./config/config.module";
import { readConfig } from "./config/configuration";
import { ChatHttpErrorMapper } from "./chat/presentation/chat-error.mapper";
import { ChatModule } from "./chat/chat.module";
import { InitChat1734450000003 } from "./chat/infrastructure/persistence/init-chat.migration";
import { HealthModule } from "./health/health.module";
import { IdentityHttpErrorMapper } from "./identity/presentation/identity-error.filter";
import { IdentityModule } from "./identity/identity.module";
import { AddRefreshRevokeReason1734450000001 } from "./identity/infrastructure/persistence/add-refresh-revoke-reason.migration";
import { HardenIdentitySchema1734450000002 } from "./identity/infrastructure/persistence/harden-identity-schema.migration";
import { InitIdentity1734450000000 } from "./identity/infrastructure/persistence/init-identity.migration";
import { AUTH_RATE_LIMITER, AuthRateLimiter } from "./shared/http/auth-rate-limiter";
import { HTTP_ERROR_MAPPERS } from "./shared/http/http-error.mapper";
import { HttpErrorFilter } from "./shared/http/http-exception.filter";

loadEnv();

@Module({
  imports: [
    AppConfigModule,
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const config = readConfig(process.env);
        return {
          type: "postgres" as const,
          host: config.database.host,
          port: config.database.port,
          username: config.database.user,
          password: config.database.password,
          database: config.database.name,
          autoLoadEntities: true,
          migrations: [
            InitIdentity1734450000000,
            AddRefreshRevokeReason1734450000001,
            HardenIdentitySchema1734450000002,
            InitChat1734450000003,
          ],
          migrationsRun: config.migrationsRun,
          synchronize: false,
          logging: false,
          poolSize: config.database.poolSize,
          connectTimeoutMS: config.database.connectionTimeoutMs,
          extra: {
            idleTimeoutMillis: 30_000,
            statement_timeout: config.database.statementTimeoutMs,
          },
        };
      },
    }),
    IdentityModule,
    ChatModule,
    HealthModule,
  ],
  providers: [
    { provide: AUTH_RATE_LIMITER, useFactory: () => new AuthRateLimiter() },
    {
      provide: HTTP_ERROR_MAPPERS,
      useFactory: (identity: IdentityHttpErrorMapper, chat: ChatHttpErrorMapper) => [identity, chat],
      inject: [IdentityHttpErrorMapper, ChatHttpErrorMapper],
    },
    HttpErrorFilter,
  ],
  exports: [AUTH_RATE_LIMITER],
})
export class AppModule {}
