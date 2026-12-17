import "reflect-metadata";

import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NextFunction, Request, Response } from "express";

import { AppModule } from "./app.module";
import { APP_CONFIG, AppConfig } from "./config/configuration";
import { HttpErrorFilter } from "./shared/http/http-exception.filter";

function stripTrailingSlash(request: Request, _response: Response, next: NextFunction): void {
  const queryIndex = request.url.indexOf("?");
  const path = queryIndex === -1 ? request.url : request.url.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : request.url.slice(queryIndex);
  if (path.length > 1 && path.endsWith("/")) {
    request.url = path.slice(0, -1) + query;
  }
  next();
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  app.use(stripTrailingSlash);
  app.setGlobalPrefix("api");
  app.enableCors({ origin: config.corsOrigin, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new HttpErrorFilter());
  app.enableShutdownHooks();
  await app.listen(config.port);
}

void bootstrap();
