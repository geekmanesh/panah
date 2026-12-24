import "reflect-metadata";

import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import request from "supertest";
import { DataSource } from "typeorm";

import { AppModule } from "../src/app.module";
import { APP_CONFIG, AppConfig } from "../src/config/configuration";
import { AUTH_RATE_LIMITER, AuthRateLimiter } from "../src/shared/http/auth-rate-limiter";
import { configureRealtime } from "../src/chat/presentation/configure-realtime";
import { configureApp } from "../src/shared/http/configure-app";

process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-32";
process.env.POSTGRES_HOST ??= "localhost";
process.env.POSTGRES_PORT ??= "5432";
process.env.POSTGRES_USER ??= "panah";
process.env.POSTGRES_PASSWORD ??= "panah";
process.env.POSTGRES_DB ??= "panah";
process.env.CORS_ORIGIN ??= "http://localhost:3000";

const PASSWORD = "Sup3r-secret-pass";

describe("auth HTTP", () => {
  let app: INestApplication;

  before(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app, app.get<AppConfig>(APP_CONFIG));
    configureRealtime(app);
    await app.init();
  });

  beforeEach(async () => {
    const dataSource = app.get(DataSource);
    await dataSource.query(
      "TRUNCATE messages, room_members, rooms, refresh_tokens, users RESTART IDENTITY CASCADE",
    );
    app.get<AuthRateLimiter>(AUTH_RATE_LIMITER).reset();
  });

  after(async () => {
    await app.close();
  });

  it("registers, logs in, refreshes, and logs out", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "Alice-1", password: PASSWORD });
    assert.equal(created.status, 201);
    assert.equal(created.body.username, "alice-1");
    assert.equal(typeof created.body.access, "string");
    assert.equal(typeof created.body.refresh, "string");

    const loggedIn = await request(app.getHttpServer())
      .post("/api/auth/login/")
      .send({ username: "ALICE-1", password: PASSWORD });
    assert.equal(loggedIn.status, 200);
    assert.equal(loggedIn.body.username, "alice-1");

    const me = await request(app.getHttpServer())
      .get("/api/users/me/")
      .set("Authorization", `Bearer ${loggedIn.body.access}`);
    assert.equal(me.status, 200);
    assert.deepEqual(me.body, { username: "alice-1" });

    const refreshed = await request(app.getHttpServer())
      .post("/api/auth/refresh/")
      .send({ refresh: loggedIn.body.refresh });
    assert.equal(refreshed.status, 200);
    assert.equal(typeof refreshed.body.access, "string");
    assert.equal(typeof refreshed.body.refresh, "string");

    const loggedOut = await request(app.getHttpServer())
      .post("/api/auth/logout/")
      .set("Authorization", `Bearer ${refreshed.body.access}`)
      .send({ refresh: refreshed.body.refresh });
    assert.equal(loggedOut.status, 204);

    const reused = await request(app.getHttpServer())
      .post("/api/auth/refresh/")
      .send({ refresh: refreshed.body.refresh });
    assert.equal(reused.status, 401);
    assert.equal(reused.body.detail, "Invalid credentials");
  });

  it("revokes the session family when a rotated refresh token is reused", async () => {
    const loggedIn = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "alice-1", password: PASSWORD });
    const rotated = await request(app.getHttpServer())
      .post("/api/auth/refresh/")
      .send({ refresh: loggedIn.body.refresh });
    assert.equal(rotated.status, 200);

    const reused = await request(app.getHttpServer())
      .post("/api/auth/refresh/")
      .send({ refresh: loggedIn.body.refresh });
    assert.equal(reused.status, 401);

    const afterReuse = await request(app.getHttpServer())
      .post("/api/auth/refresh/")
      .send({ refresh: rotated.body.refresh });
    assert.equal(afterReuse.status, 401);
  });

  it("rejects an inactive user on authenticated routes", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "alice-1", password: PASSWORD });
    const dataSource = app.get(DataSource);
    await dataSource.query("UPDATE users SET is_active = false WHERE username = $1", ["alice-1"]);

    const me = await request(app.getHttpServer())
      .get("/api/users/me/")
      .set("Authorization", `Bearer ${created.body.access}`);
    assert.equal(me.status, 401);
    assert.equal(me.body.detail, "Invalid credentials");
  });

  it("rate limits login attempts", async () => {
    for (let i = 0; i < 20; i += 1) {
      const response = await request(app.getHttpServer())
        .post("/api/auth/login/")
        .send({ username: "missing", password: PASSWORD });
      assert.equal(response.status, 401);
    }
    const blocked = await request(app.getHttpServer())
      .post("/api/auth/login/")
      .send({ username: "missing", password: PASSWORD });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.detail, "Too many requests");
  });

  it("hides whether a username exists", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login/")
      .send({ username: "missing", password: PASSWORD });
    assert.equal(response.status, 401);
    assert.equal(response.body.detail, "Invalid credentials");
  });

  it("rejects an invalid username on register", async () => {
    const dotted = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "Bad.Name", password: PASSWORD });
    assert.equal(dotted.status, 400);
    assert.match(dotted.body.username[0], /3-32/);

    const underscored = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "alice_1", password: PASSWORD });
    assert.equal(underscored.status, 400);
    assert.match(underscored.body.username[0], /hyphen/);
  });

  it("serves health without authentication", async () => {
    const response = await request(app.getHttpServer()).get("/api/health/");
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: "ok" });
    assert.equal(response.headers["x-content-type-options"], "nosniff");
  });

  it("enforces username and revoke-reason constraints in PostgreSQL", async () => {
    const dataSource = app.get(DataSource);
    await assert.rejects(() =>
      dataSource.query(
        "INSERT INTO users (username, password_hash, is_active, created_at) VALUES ($1, $2, true, NOW())",
        ["Bad_Name", "hash"],
      ),
    );

    await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "alice-1", password: PASSWORD });
    await assert.rejects(() =>
      dataSource.query(
        "UPDATE refresh_tokens SET revoke_reason = $1 WHERE revoked_at IS NULL",
        ["rotated"],
      ),
    );
  });
});
