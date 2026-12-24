import { randomUUID } from "node:crypto";

import { GetActiveUser } from "../../identity/application/get-active-user";
import { InvalidGroupTitleError, RoomLimitError, UserUnavailableError } from "../domain/errors";
import { GroupTitle } from "../domain/group-title";
import { Room } from "../domain/room";
import { RoomRepository } from "../domain/room.repository";
import { MAX_ROOMS_PER_USER } from "./chat-limits";

export interface GroupRoomView {
  id: string;
  kind: "group";
  title: string;
}

export class CreateGroupRoom {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(actorId: number, rawTitle: string): Promise<GroupRoomView> {
    const actor = await this.users.byId(actorId);
    if (!actor) {
      throw new UserUnavailableError();
    }
    const title = GroupTitle.parse(rawTitle);
    if (!title) {
      throw new InvalidGroupTitleError();
    }
    if ((await this.rooms.countForUser(actor.id)) >= MAX_ROOMS_PER_USER) {
      throw new RoomLimitError();
    }
    const room = Room.createGroup(randomUUID(), title.value, actor.id, new Date());
    await this.rooms.save(room);
    return { id: room.id, kind: "group", title: title.value };
  }
}
