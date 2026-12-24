export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  name: string;
  poolSize: number;
  connectionTimeoutMs: number;
  statementTimeoutMs: number;
}

export interface AppConfig {
  port: number;
  jwtSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  corsOrigin: string;
  trustProxy: boolean;
  migrationsRun: boolean;
  database: DatabaseConfig;
}

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

export function readConfig(env: NodeJS.ProcessEnv): AppConfig {
  const jwtSecret = env.JWT_SECRET ?? "";
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  const port = readPositiveInt(env.PORT, 8000, "PORT");
  const dbPort = readPositiveInt(env.POSTGRES_PORT, 5432, "POSTGRES_PORT");
  const poolSize = readPositiveInt(env.POSTGRES_POOL_SIZE, 10, "POSTGRES_POOL_SIZE");
  const connectionTimeoutMs = readPositiveInt(
    env.POSTGRES_CONNECTION_TIMEOUT_MS,
    5000,
    "POSTGRES_CONNECTION_TIMEOUT_MS",
  );
  const statementTimeoutMs = readPositiveInt(
    env.POSTGRES_STATEMENT_TIMEOUT_MS,
    5000,
    "POSTGRES_STATEMENT_TIMEOUT_MS",
  );

  return {
    port,
    jwtSecret,
    accessTtlSeconds: ACCESS_TTL_SECONDS,
    refreshTtlSeconds: REFRESH_TTL_SECONDS,
    corsOrigin: env.CORS_ORIGIN ?? "http://localhost:3000",
    trustProxy: readBoolean(env.TRUST_PROXY, false, "TRUST_PROXY"),
    migrationsRun: readBoolean(env.MIGRATIONS_RUN, true, "MIGRATIONS_RUN"),
    database: {
      host: env.POSTGRES_HOST ?? "localhost",
      port: dbPort,
      user: env.POSTGRES_USER ?? "panah",
      password: env.POSTGRES_PASSWORD ?? "panah",
      name: env.POSTGRES_DB ?? "panah",
      poolSize,
      connectionTimeoutMs,
      statementTimeoutMs,
    },
  };
}

function readPositiveInt(raw: string | undefined, fallback: number, name: string): number {
  const value = Number(raw ?? fallback);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function readBoolean(raw: string | undefined, fallback: boolean, name: string): boolean {
  if (raw === undefined || raw === "") {
    return fallback;
  }
  if (raw === "true") {
    return true;
  }
  if (raw === "false") {
    return false;
  }
  throw new Error(`${name} must be true or false`);
}

export const APP_CONFIG = Symbol("APP_CONFIG");
