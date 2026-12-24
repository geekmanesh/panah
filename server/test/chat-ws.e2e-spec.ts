import "reflect-metadata";

import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import request from "supertest";
import { DataSource } from "typeorm";

import { AppModule } from "../src/app.module";
import { configureRealtime } from "../src/chat/presentation/configure-realtime";
import { APP_CONFIG, AppConfig } from "../src/config/configuration";
import { AUTH_RATE_LIMITER, AuthRateLimiter } from "../src/shared/http/auth-rate-limiter";
import { configureApp } from "../src/shared/http/configure-app";

process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-32";
process.env.POSTGRES_HOST ??= "localhost";
process.env.POSTGRES_PORT ??= "5432";
process.env.POSTGRES_USER ??= "panah";
process.env.POSTGRES_PASSWORD ??= "panah";
process.env.POSTGRES_DB ??= "panah";
process.env.CORS_ORIGIN ??= "http://localhost:3000";

const PASSWORD = "Sup3r-secret-pass";

interface ChatFrame {
  type: string;
  payload: Record<string, unknown>;
  request_id?: string;
}

describe("chat websocket", () => {
  let app: INestApplication;
  let port: number;

  before(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app, app.get<AppConfig>(APP_CONFIG));
    configureRealtime(app);
    await app.listen(0);
    const address = app.getHttpServer().address() as AddressInfo;
    port = address.port;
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

  async function openSocket(path = "/ws/chat/", origin?: string): Promise<WebSocket> {
    const socket = origin
      ? new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers: { Origin: origin } } as never)
      : new WebSocket(`ws://127.0.0.1:${port}${path}`);
    await onceOpen(socket);
    return socket;
  }

  it("closes with 4401 when auth does not arrive in time", async () => {
    const socket = await openSocket();
    const closed = await onceClose(socket, 12_000);
    assert.equal(closed.code, 4401);
  });

  it("rejects a bad token and answers ping after auth", async () => {
    const alice = await register("alice");
    const bad = await openSocket();
    bad.send(JSON.stringify({ type: "auth", payload: { access_token: "nope" } }));
    const authError = await onceMessage(bad);
    assert.equal(authError.type, "auth.error");
    const badClose = await onceClose(bad);
    assert.equal(badClose.code, 4401);

    const socket = await openSocket();
    socket.send(JSON.stringify({ type: "auth", payload: { access_token: alice.access }, request_id: "a1" }));
    const ok = await onceMessage(socket);
    assert.equal(ok.type, "auth.ok");
    assert.equal(ok.payload.username, "alice");
    assert.equal(ok.request_id, "a1");
    socket.send(JSON.stringify({ type: "ping", payload: {}, request_id: "p1" }));
    const pong = await onceMessage(socket);
    assert.equal(pong.type, "pong");
    assert.equal(pong.request_id, "p1");
    socket.close();
  });

  it("acks a member send, fans out to members, and hides the room from others", async () => {
    const alice = await register("alice");
    const bob = await register("bob");
    const eve = await register("eve");
    const room = await request(app.getHttpServer())
      .post("/api/rooms/direct/")
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ username: "bob" });
    assert.equal(room.status, 201);

    const aliceSocket = await authedSocket(port, alice.access);
    const bobSocket = await authedSocket(port, bob.access);
    const eveSocket = await authedSocket(port, eve.access);
    const bobInbox = collect(bobSocket);
    const eveInbox = collect(eveSocket);

    const clientId = randomUUID();
    aliceSocket.send(
      JSON.stringify({
        type: "message.send",
        payload: { room_id: room.body.id, client_id: clientId, body: "hello" },
        request_id: "s1",
      }),
    );
    const aliceAck = await onceMessage(aliceSocket);
    assert.equal(aliceAck.type, "message.ack");
    assert.equal(aliceAck.payload.client_id, clientId);
    assert.equal(aliceAck.payload.sequence, 1);
    const aliceNew = await onceMessage(aliceSocket);
    assert.equal(aliceNew.type, "message.new");
    assert.equal(aliceNew.payload.body, "hello");

    const bobNew = await bobInbox.next();
    assert.equal(bobNew.type, "message.new");
    assert.equal(bobNew.payload.body, "hello");
    await delay(200);
    assert.equal(eveInbox.drain().length, 0);

    eveSocket.send(
      JSON.stringify({
        type: "message.send",
        payload: { room_id: room.body.id, client_id: randomUUID(), body: "nope" },
      }),
    );
    const denied = await onceMessage(eveSocket);
    assert.equal(denied.type, "error");
    assert.equal(denied.payload.code, "forbidden");
    assert.equal(denied.payload.message, "Room not found");

    aliceSocket.send(
      JSON.stringify({
        type: "message.send",
        payload: { room_id: room.body.id, client_id: clientId, body: "hello again" },
      }),
    );
    const retryAck = await onceMessage(aliceSocket);
    assert.equal(retryAck.type, "message.ack");
    assert.equal(retryAck.payload.message_id, aliceAck.payload.message_id);
    await delay(200);
    assert.equal(
      bobInbox.drain().filter((frame) => frame.type === "message.new").length,
      0,
    );

    aliceSocket.close();
    bobSocket.close();
    eveSocket.close();
  });

  it("fans out REST sends and follows membership changes", async () => {
    const alice = await register("alice");
    const bob = await register("bob");
    const group = await request(app.getHttpServer())
      .post("/api/rooms/groups/")
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ title: "Ops" });
    assert.equal(group.status, 201);

    const bobSocket = await authedSocket(port, bob.access);
    const bobInbox = collect(bobSocket);

    const restSend = await request(app.getHttpServer())
      .post(`/api/rooms/${group.body.id}/messages/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ client_id: randomUUID(), body: "before-join" });
    assert.equal(restSend.status, 201);
    await delay(200);
    assert.equal(bobInbox.drain().length, 0);

    const added = await request(app.getHttpServer())
      .post(`/api/rooms/${group.body.id}/members/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ username: "bob" });
    assert.equal(added.status, 204);

    const afterJoin = await request(app.getHttpServer())
      .post(`/api/rooms/${group.body.id}/messages/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ client_id: randomUUID(), body: "after-join" });
    assert.equal(afterJoin.status, 201);
    const joined = await bobInbox.next();
    assert.equal(joined.type, "message.new");
    assert.equal(joined.payload.body, "after-join");

    const removed = await request(app.getHttpServer())
      .delete(`/api/rooms/${group.body.id}/members/bob/`)
      .set("Authorization", `Bearer ${alice.access}`);
    assert.equal(removed.status, 204);

    const afterLeave = await request(app.getHttpServer())
      .post(`/api/rooms/${group.body.id}/messages/`)
      .set("Authorization", `Bearer ${alice.access}`)
      .send({ client_id: randomUUID(), body: "after-leave" });
    assert.equal(afterLeave.status, 201);
    await delay(200);
    assert.equal(bobInbox.drain().length, 0);
    bobSocket.close();
  });

  it("rejects a mismatched browser origin", async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/chat/`, {
      headers: { Origin: "http://evil.example" },
    } as never);
    try {
      await onceOpen(socket);
      const closed = await onceClose(socket);
      assert.equal(closed.code, 4401);
    } catch {
      assert.equal(socket.readyState, WebSocket.CLOSED);
    }
  });
});

async function authedSocket(port: number, access: string): Promise<WebSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/chat/`);
  await onceOpen(socket);
  socket.send(JSON.stringify({ type: "auth", payload: { access_token: access } }));
  const ok = await onceMessage(socket);
  assert.equal(ok.type, "auth.ok");
  return socket;
}

function collect(socket: WebSocket): { next: () => Promise<ChatFrame>; drain: () => ChatFrame[] } {
  const frames: ChatFrame[] = [];
  const waiters: Array<(frame: ChatFrame) => void> = [];
  socket.addEventListener("message", (event) => {
    const frame = JSON.parse(String(event.data)) as ChatFrame;
    const waiter = waiters.shift();
    if (waiter) {
      waiter(frame);
      return;
    }
    frames.push(frame);
  });
  return {
    next: () =>
      new Promise((resolve, reject) => {
        const existing = frames.shift();
        if (existing) {
          resolve(existing);
          return;
        }
        const timer = setTimeout(() => reject(new Error("timed out waiting for frame")), 3000);
        waiters.push((frame) => {
          clearTimeout(timer);
          resolve(frame);
        });
      }),
    drain: () => frames.splice(0, frames.length),
  };
}

function onceOpen(socket: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener("error", () => reject(new Error("socket error")), { once: true });
  });
}

function onceMessage(socket: WebSocket, timeoutMs = 3000): Promise<ChatFrame> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out waiting for frame")), timeoutMs);
    socket.addEventListener(
      "message",
      (event) => {
        clearTimeout(timer);
        resolve(JSON.parse(String(event.data)) as ChatFrame);
      },
      { once: true },
    );
  });
}

function onceClose(socket: WebSocket, timeoutMs = 3000): Promise<{ code: number }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out waiting for close")), timeoutMs);
    socket.addEventListener(
      "close",
      (event) => {
        clearTimeout(timer);
        resolve({ code: event.code });
      },
      { once: true },
    );
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
