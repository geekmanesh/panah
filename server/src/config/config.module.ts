import { Global, Module } from "@nestjs/common";

import { APP_CONFIG, readConfig } from "./configuration";

@Global()
@Module({
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: () => readConfig(process.env),
    },
  ],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
