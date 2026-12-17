import "reflect-metadata";

import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import request from "supertest";
import { DataSource } from "typeorm";

import { AppModule } from "../src/app.module";
import { HttpErrorFilter } from "../src/shared/http/http-exception.filter";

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
    app = moduleRef.createNestApplication();
    app.use((req: { url: string }, _res: unknown, next: () => void) => {
      if (req.url.length > 1 && req.url.endsWith("/")) {
        req.url = req.url.slice(0, -1);
      }
      next();
    });
    app.setGlobalPrefix("api");
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalFilters(new HttpErrorFilter());
    await app.init();
  });

  beforeEach(async () => {
    const dataSource = app.get(DataSource);
    await dataSource.query("TRUNCATE refresh_tokens, users RESTART IDENTITY CASCADE");
  });

  after(async () => {
    await app.close();
  });

  it("registers, logs in, refreshes, and logs out", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "Alice_1", password: PASSWORD });
    assert.equal(created.status, 201);
    assert.equal(created.body.username, "alice_1");
    assert.equal(typeof created.body.access, "string");
    assert.equal(typeof created.body.refresh, "string");

    const loggedIn = await request(app.getHttpServer())
      .post("/api/auth/login/")
      .send({ username: "ALICE_1", password: PASSWORD });
    assert.equal(loggedIn.status, 200);
    assert.equal(loggedIn.body.username, "alice_1");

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

  it("hides whether a username exists", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login/")
      .send({ username: "missing", password: PASSWORD });
    assert.equal(response.status, 401);
    assert.equal(response.body.detail, "Invalid credentials");
  });

  it("rejects an invalid username on register", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username: "Bad.Name", password: PASSWORD });
    assert.equal(response.status, 400);
    assert.match(response.body.username[0], /3-32/);
  });

  it("serves health without authentication", async () => {
    const response = await request(app.getHttpServer()).get("/api/health/");
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: "ok" });
  });
});
