import { randomUUID } from "node:crypto";

import { GetActiveUser } from "../../identity/application/get-active-user";
import { User } from "../../identity/domain/user";
import { UserRepository } from "../../identity/domain/user.repository";
import { Username } from "../../identity/domain/username";
import { HistoryQuery, MessageRepository } from "../domain/message.repository";
import { Message } from "../domain/message";
import { MessageSendStore, PersistSendInput, PersistSendResult } from "../domain/message-send.store";
import {
  InvalidClientIdError,
  MembershipChangeDeniedError,
  RoomAccessDeniedError,
} from "../domain/errors";
import { Room } from "../domain/room";
import { RoomRepository } from "../domain/room.repository";
import { AddMember } from "./add-member";
import { CreateDirectRoom } from "./create-direct-room";
import { CreateGroupRoom } from "./create-group-room";
import { ListMessages } from "./list-messages";
import { ListRooms } from "./list-rooms";
import { SendMessage } from "./send-message";
import { SendRateLimiter } from "./send-rate-limiter";

class MemoryUsers extends UserRepository {
  readonly rows: User[] = [];
  private nextId = 1;

  add(username: string): User {
    const parsed = Username.parse(username);
    if (!parsed) {
      throw new Error("bad username");
    }
    const user = User.rehydrate({
      id: this.nextId,
      username: parsed,
      passwordHash: "hash",
      isActive: true,
      createdAt: new Date(),
    });
    this.nextId += 1;
    this.rows.push(user);
    return user;
  }

  async findByUsername(username: Username): Promise<User | null> {
    return this.rows.find((user) => user.username.value === username.value) ?? null;
  }

  async findById(id: number): Promise<User | null> {
    return this.rows.find((user) => user.id === id) ?? null;
  }

  async insert(user: User): Promise<User> {
    const saved = user.withId(this.nextId);
    this.nextId += 1;
    this.rows.push(saved);
    return saved;
  }
}

class MemoryRooms extends RoomRepository {
  readonly rows = new Map<string, Room>();

  async findById(id: string): Promise<Room | null> {
    const room = this.rows.get(id);
    return room ? Room.rehydrate(snapshot(room)) : null;
  }

  async findDirectByKey(directKey: string): Promise<Room | null> {
    for (const room of this.rows.values()) {
      if (room.directKey === directKey) {
        return Room.rehydrate(snapshot(room));
      }
    }
    return null;
  }

  async listForUser(userId: number): Promise<Room[]> {
    return [...this.rows.values()]
      .filter((room) => room.membership(userId))
      .map((room) => Room.rehydrate(snapshot(room)));
  }

  async countForUser(userId: number): Promise<number> {
    return [...this.rows.values()].filter((room) => room.membership(userId)).length;
  }

  async save(room: Room): Promise<void> {
    this.rows.set(room.id, Room.rehydrate(snapshot(room)));
  }
}

class MemoryMessages extends MessageRepository {
  readonly rows: Message[] = [];

  async findBySenderAndClientId(senderId: number, clientId: string): Promise<Message | null> {
    return this.rows.find((message) => message.senderId === senderId && message.clientId === clientId) ?? null;
  }

  async listByRoom(roomId: string, query: HistoryQuery): Promise<Message[]> {
    let rows = this.rows.filter((message) => message.roomId === roomId);
    if (query.afterSequence !== undefined) {
      rows = rows
        .filter((message) => message.sequence > query.afterSequence!)
        .sort((left, right) => left.sequence - right.sequence);
    } else {
      if (query.beforeSequence !== undefined) {
        rows = rows.filter((message) => message.sequence < query.beforeSequence!);
      }
      rows = rows.sort((left, right) => right.sequence - left.sequence);
    }
    return rows.slice(0, query.limit);
  }

  async insert(message: Message): Promise<void> {
    const duplicate = await this.findBySenderAndClientId(message.senderId, message.clientId);
    if (duplicate) {
      throw new Error("duplicate client id");
    }
    this.rows.push(message);
  }
}

class MemorySends extends MessageSendStore {
  constructor(
    private readonly rooms: MemoryRooms,
    private readonly messages: MemoryMessages,
  ) {
    super();
  }

  async persistNew(input: PersistSendInput): Promise<PersistSendResult> {
    const existing = await this.messages.findBySenderAndClientId(input.senderId, input.clientId);
    if (existing) {
      return { message: existing, duplicate: true };
    }
    const room = await this.rooms.findById(input.roomId);
    if (!room) {
      throw new Error("missing room");
    }
    const sequence = room.allocateSequence();
    const message = Message.create({
      id: input.messageId,
      roomId: input.roomId,
      senderId: input.senderId,
      sequence,
      clientId: input.clientId,
      body: input.body,
      createdAt: input.createdAt,
    });
    await this.rooms.save(room);
    await this.messages.insert(message);
    return { message, duplicate: false };
  }
}

class AllowAllSends extends SendRateLimiter {
  consume(): boolean {
    return true;
  }
}

function snapshot(room: Room) {
  return {
    id: room.id,
    kind: room.kind,
    title: room.title,
    directKey: room.directKey,
    createdAt: room.createdAt,
    members: room.listMembers(),
    messageSequence: room.messageSequence,
  };
}

function build() {
  const users = new MemoryUsers();
  const rooms = new MemoryRooms();
  const messages = new MemoryMessages();
  const activeUsers = new GetActiveUser(users);
  return {
    users,
    rooms,
    messages,
    createDirect: new CreateDirectRoom(rooms, activeUsers),
    createGroup: new CreateGroupRoom(rooms, activeUsers),
    addMember: new AddMember(rooms, activeUsers),
    send: new SendMessage(rooms, messages, new MemorySends(rooms, messages), activeUsers, new AllowAllSends()),
    listRooms: new ListRooms(rooms, activeUsers),
    listMessages: new ListMessages(rooms, messages, activeUsers),
  };
}

describe("chat use cases", () => {
  it("creates one direct room per pair and lists it for both members", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    const bob = chat.users.add("bob");

    const first = await chat.createDirect.execute(alice.id!, "bob");
    const second = await chat.createDirect.execute(bob.id!, "alice");
    expect(second.id).toBe(first.id);

    const aliceRooms = await chat.listRooms.execute(alice.id!);
    const bobRooms = await chat.listRooms.execute(bob.id!);
    expect(aliceRooms).toEqual([{ id: first.id, kind: "direct", title: "bob" }]);
    expect(bobRooms).toEqual([{ id: first.id, kind: "direct", title: "alice" }]);
  });

  it("rejects a non-member reading or sending", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    const bob = chat.users.add("bob");
    const eve = chat.users.add("eve");
    const room = await chat.createDirect.execute(alice.id!, "bob");

    await expect(chat.listMessages.execute(eve.id!, room.id, {})).rejects.toBeInstanceOf(
      RoomAccessDeniedError,
    );
    await expect(
      chat.send.execute(eve.id!, room.id, randomUUID(), "hello"),
    ).rejects.toBeInstanceOf(RoomAccessDeniedError);
    await expect(
      chat.listMessages.execute(bob.id!, "99999999-9999-4999-8999-999999999999", {}),
    ).rejects.toBeInstanceOf(RoomAccessDeniedError);
  });

  it("returns the same message when the sender retries a client_id", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    chat.users.add("bob");
    const room = await chat.createDirect.execute(alice.id!, "bob");
    const clientId = randomUUID();

    const first = await chat.send.execute(alice.id!, room.id, clientId, "hello");
    const retry = await chat.send.execute(alice.id!, room.id, clientId, "hello again");
    expect(retry.duplicate).toBe(true);
    expect(retry.id).toBe(first.id);
    expect(retry.sequence).toBe(first.sequence);
    expect(retry.body).toBe("hello");
    expect(chat.messages.rows).toHaveLength(1);
  });

  it("rejects reusing a client_id in another room", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    chat.users.add("bob");
    chat.users.add("carol");
    const first = await chat.createDirect.execute(alice.id!, "bob");
    const second = await chat.createDirect.execute(alice.id!, "carol");
    const clientId = randomUUID();
    await chat.send.execute(alice.id!, first.id, clientId, "hello");
    await expect(chat.send.execute(alice.id!, second.id, clientId, "hello")).rejects.toBeInstanceOf(
      InvalidClientIdError,
    );
  });

  it("lets a group admin add a member and blocks a regular member", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    const bob = chat.users.add("bob");
    chat.users.add("carol");
    const group = await chat.createGroup.execute(alice.id!, "Ops");
    await chat.addMember.execute(alice.id!, group.id, "bob");

    await expect(chat.addMember.execute(bob.id!, group.id, "carol")).rejects.toBeInstanceOf(
      MembershipChangeDeniedError,
    );
    await chat.addMember.execute(alice.id!, group.id, "carol");
    const history = await chat.listMessages.execute(bob.id!, group.id, {});
    expect(history.results).toEqual([]);
  });

  it("pages history after membership is confirmed", async () => {
    const chat = build();
    const alice = chat.users.add("alice");
    chat.users.add("bob");
    const room = await chat.createDirect.execute(alice.id!, "bob");
    await chat.send.execute(alice.id!, room.id, randomUUID(), "one");
    await chat.send.execute(alice.id!, room.id, randomUUID(), "two");
    await chat.send.execute(alice.id!, room.id, randomUUID(), "three");

    const latest = await chat.listMessages.execute(alice.id!, room.id, { limit: 2 });
    expect(latest.results.map((item) => item.body)).toEqual(["three", "two"]);

    const older = await chat.listMessages.execute(alice.id!, room.id, {
      beforeSequence: latest.nextBeforeSequence ?? undefined,
      limit: 2,
    });
    expect(older.results.map((item) => item.body)).toEqual(["one"]);

    const sync = await chat.listMessages.execute(alice.id!, room.id, { afterSequence: 1 });
    expect(sync.results.map((item) => item.body)).toEqual(["two", "three"]);
  });
});
