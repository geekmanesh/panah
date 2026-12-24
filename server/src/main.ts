import "reflect-metadata";

import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";
import { APP_CONFIG, AppConfig } from "./config/configuration";
import { configureRealtime } from "./chat/presentation/configure-realtime";
import { configureApp } from "./shared/http/configure-app";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = app.get<AppConfig>(APP_CONFIG);
  configureApp(app, config);
  configureRealtime(app);
  app.enableShutdownHooks();
  await app.listen(config.port);
}

void bootstrap();
