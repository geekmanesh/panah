import "reflect-metadata";

import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

describe("chat HTTP", () => {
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

  async function register(username: string) {
    const created = await request(app.getHttpServer())
      .post("/api/auth/register/")
      .send({ username, password: PASSWORD });
    assert.equal(created.status, 201);
    return created.body as { username: string; access: string };
  }

  it("creates a direct room, sends a message, and lists history for members", async () => {
    const alice = await register("alice");
    const bob = await register("bob");

    const room = await request(app.getHttpServer())
      .post("/api/rooms/direct/")
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ username: "bob" });
    assert.equal(room.status, 201);
    assert.equal(room.body.kind, "direct");
    assert.equal(room.body.title, "bob");

    const listed = await request(app.getHttpServer())
      .get("/api/rooms/")
      .set("Authorization", `Bearer ${bob.access}`);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.length, 1);
    assert.equal(listed.body[0].id, room.body.id);
    assert.equal(listed.body[0].title, "alice");

    const clientId = randomUUID();
    const sent = await request(app.getHttpServer())
      .post(`/api/rooms/${room.body.id}/messages/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ client_id: clientId, body: "hello" });
    assert.equal(sent.status, 201);
    assert.equal(sent.body.body, "hello");
    assert.equal(sent.body.sequence, 1);
    assert.equal(sent.body.sender.username, "alice");

    const retry = await request(app.getHttpServer())
      .post(`/api/rooms/${room.body.id}/messages/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ client_id: clientId, body: "hello again" });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.id, sent.body.id);
    assert.equal(retry.body.body, "hello");

    const history = await request(app.getHttpServer())
      .get(`/api/rooms/${room.body.id}/messages/`)
      .set("Authorization", `Bearer ${bob.access}`);
    assert.equal(history.status, 200);
    assert.equal(history.body.results.length, 1);
    assert.equal(history.body.results[0].body, "hello");
  });

  it("hides rooms and history from non-members", async () => {
    const alice = await register("alice");
    await register("bob");
    const eve = await register("eve");
    const room = await request(app.getHttpServer())
      .post("/api/rooms/direct/")
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ username: "bob" });

    const history = await request(app.getHttpServer())
      .get(`/api/rooms/${room.body.id}/messages/`)
      .set("Authorization", `Bearer ${eve.access}`);
    assert.equal(history.status, 404);
    assert.equal(history.body.detail, "Room not found");

    const send = await request(app.getHttpServer())
      .post(`/api/rooms/${room.body.id}/messages/`)
      .set("Authorization", `Bearer ${eve.access}`)
      .send({ client_id: randomUUID(), body: "nope" });
    assert.equal(send.status, 404);

    const rooms = await request(app.getHttpServer())
      .get("/api/rooms/")
      .set("Authorization", `Bearer ${eve.access}`);
    assert.equal(rooms.status, 200);
    assert.deepEqual(rooms.body, []);
  });

  it("lets a group admin add a member", async () => {
    const alice = await register("alice");
    const bob = await register("bob");
    const group = await request(app.getHttpServer())
      .post("/api/rooms/groups/")
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ title: "Ops" });
    assert.equal(group.status, 201);

    const added = await request(app.getHttpServer())
      .post(`/api/rooms/${group.body.id}/members/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ username: "bob" });
    assert.equal(added.status, 204);

    const listed = await request(app.getHttpServer())
      .get("/api/rooms/")
      .set("Authorization", `Bearer ${bob.access}`);
    assert.equal(listed.body.length, 1);
    assert.equal(listed.body[0].title, "Ops");
  });
});
