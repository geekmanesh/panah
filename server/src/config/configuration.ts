export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  name: string;
}

export interface AppConfig {
  port: number;
  jwtSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  corsOrigin: string;
  database: DatabaseConfig;
}

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

export function readConfig(env: NodeJS.ProcessEnv): AppConfig {
  const jwtSecret = env.JWT_SECRET ?? "";
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  const port = Number(env.PORT ?? 8000);
  const dbPort = Number(env.POSTGRES_PORT ?? 5432);
  if (!Number.isInteger(port) || port <= 0 || !Number.isInteger(dbPort) || dbPort <= 0) {
    throw new Error("PORT and POSTGRES_PORT must be positive integers");
  }

  return {
    port,
    jwtSecret,
    accessTtlSeconds: ACCESS_TTL_SECONDS,
    refreshTtlSeconds: REFRESH_TTL_SECONDS,
    corsOrigin: env.CORS_ORIGIN ?? "http://localhost:3000",
    database: {
      host: env.POSTGRES_HOST ?? "localhost",
      port: dbPort,
      user: env.POSTGRES_USER ?? "panah",
      password: env.POSTGRES_PASSWORD ?? "panah",
      name: env.POSTGRES_DB ?? "panah",
    },
  };
}

export const APP_CONFIG = Symbol("APP_CONFIG");
