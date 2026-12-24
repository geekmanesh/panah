import { INestApplication, Logger, ValidationPipe } from "@nestjs/common";
import { json, NextFunction, Request, Response } from "express";

import { AppConfig } from "../../config/configuration";
import {
  AUTH_RATE_LIMITER,
  AuthRateLimiter,
  LOGIN_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from "./auth-rate-limiter";
import { HttpErrorFilter } from "./http-exception.filter";

function stripTrailingSlash(request: Request, _response: Response, next: NextFunction): void {
  const queryIndex = request.url.indexOf("?");
  const path = queryIndex === -1 ? request.url : request.url.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : request.url.slice(queryIndex);
  if (path.length > 1 && path.endsWith("/")) {
    request.url = path.slice(0, -1) + query;
  }
  next();
}

function securityHeaders(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
}

function requestLog(request: Request, response: Response, next: NextFunction): void {
  const started = Date.now();
  response.on("finish", () => {
    const path = request.originalUrl.split("?")[0];
    Logger.log(`${request.method} ${path} ${response.statusCode} ${Date.now() - started}ms`, "HTTP");
  });
  next();
}

function authRateLimit(limiter: AuthRateLimiter) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const path = request.path;
    const ip = request.ip || request.socket.remoteAddress || "unknown";
    if (request.method === "POST" && (path === "/api/auth/login" || path === "/api/auth/login/")) {
      if (!limiter.consume(`login:${ip}`, LOGIN_RATE_LIMIT.limit, LOGIN_RATE_LIMIT.windowMs)) {
        response.status(429).json({ detail: "Too many requests" });
        return;
      }
    }
    if (request.method === "POST" && (path === "/api/auth/register" || path === "/api/auth/register/")) {
      if (!limiter.consume(`register:${ip}`, REGISTER_RATE_LIMIT.limit, REGISTER_RATE_LIMIT.windowMs)) {
        response.status(429).json({ detail: "Too many requests" });
        return;
      }
    }
    next();
  };
}

export function configureApp(app: INestApplication, config: AppConfig): void {
  const limiter = app.get<AuthRateLimiter>(AUTH_RATE_LIMITER);
  if (config.trustProxy) {
    app.getHttpAdapter().getInstance().set("trust proxy", 1);
  }
  app.use(json({ limit: "16kb" }));
  app.use(requestLog);
  app.use(securityHeaders);
  app.use(stripTrailingSlash);
  app.use(authRateLimit(limiter));
  app.setGlobalPrefix("api");
  app.enableCors({ origin: config.corsOrigin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(app.get(HttpErrorFilter));
}
