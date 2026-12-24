import { readConfig } from "./configuration";

const BASE = {
  JWT_SECRET: "test-secret-test-secret-test-secret-32",
};

describe("readConfig", () => {
  it("uses pool and timeout defaults", () => {
    const config = readConfig(BASE);
    expect(config.database.poolSize).toBe(10);
    expect(config.database.connectionTimeoutMs).toBe(5000);
    expect(config.database.statementTimeoutMs).toBe(5000);
    expect(config.migrationsRun).toBe(true);
    expect(config.trustProxy).toBe(false);
  });

  it("rejects a non-positive pool size", () => {
    expect(() => readConfig({ ...BASE, POSTGRES_POOL_SIZE: "0" })).toThrow(/POSTGRES_POOL_SIZE/);
  });

  it("rejects an invalid TRUST_PROXY value", () => {
    expect(() => readConfig({ ...BASE, TRUST_PROXY: "yes" })).toThrow(/TRUST_PROXY/);
  });
});
