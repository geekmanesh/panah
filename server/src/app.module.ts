import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { config as loadEnv } from "dotenv";

import { AppConfigModule } from "./config/config.module";
import { readConfig } from "./config/configuration";
import { HealthModule } from "./health/health.module";
import { IdentityModule } from "./identity/identity.module";
import { InitIdentity1734450000000 } from "./identity/infrastructure/persistence/init-identity.migration";
import { RefreshTokenRecord } from "./identity/infrastructure/persistence/refresh-token.record";
import { UserRecord } from "./identity/infrastructure/persistence/user.record";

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
          entities: [UserRecord, RefreshTokenRecord],
          migrations: [InitIdentity1734450000000],
          migrationsRun: true,
          synchronize: false,
          logging: false,
        };
      },
    }),
    IdentityModule,
    HealthModule,
  ],
})
export class AppModule {}
