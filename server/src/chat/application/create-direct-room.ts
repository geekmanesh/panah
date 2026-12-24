import { randomUUID } from "node:crypto";

import { GetActiveUser } from "../../identity/application/get-active-user";
import {
  DirectRoomConflictError,
  DirectRoomSelfError,
  RoomLimitError,
  UserUnavailableError,
} from "../domain/errors";
import { directKey } from "../domain/ids";
import { Room } from "../domain/room";
import { RoomRepository } from "../domain/room.repository";
import { MAX_ROOMS_PER_USER } from "./chat-limits";

export interface DirectRoomView {
  id: string;
  kind: "direct";
  title: string;
}

export class CreateDirectRoom {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(actorId: number, peerUsername: string): Promise<DirectRoomView> {
    const actor = await this.users.byId(actorId);
    const peer = await this.users.execute(peerUsername);
    if (!actor || !peer) {
      throw new UserUnavailableError();
    }
    if (actor.id === peer.id) {
      throw new DirectRoomSelfError();
    }
    const existing = await this.rooms.findDirectByKey(directKey(actor.id, peer.id));
    if (existing) {
      return { id: existing.id, kind: "direct", title: peer.username };
    }
    if (
      (await this.rooms.countForUser(actor.id)) >= MAX_ROOMS_PER_USER ||
      (await this.rooms.countForUser(peer.id)) >= MAX_ROOMS_PER_USER
    ) {
      throw new RoomLimitError();
    }
    const room = Room.createDirect(randomUUID(), actor.id, peer.id, new Date());
    try {
      await this.rooms.save(room);
    } catch (error) {
      if (!(error instanceof DirectRoomConflictError)) {
        throw error;
      }
      const raced = await this.rooms.findDirectByKey(directKey(actor.id, peer.id));
      if (!raced) {
        throw error;
      }
      return { id: raced.id, kind: "direct", title: peer.username };
    }
    return { id: room.id, kind: "direct", title: peer.username };
  }
}
