import { GetActiveUser } from "../../identity/application/get-active-user";
import { UserUnavailableError } from "../domain/errors";
import { Room } from "../domain/room";
import { RoomRepository } from "../domain/room.repository";

export interface RoomListItem {
  id: string;
  kind: "direct" | "group";
  title: string;
}

export class ListRooms {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(actorId: number): Promise<RoomListItem[]> {
    const actor = await this.users.byId(actorId);
    if (!actor) {
      throw new UserUnavailableError();
    }
    const rooms = await this.rooms.listForUser(actor.id);
    const items: RoomListItem[] = [];
    for (const room of rooms) {
      items.push({
        id: room.id,
        kind: room.kind,
        title: await this.titleFor(room, actor.id),
      });
    }
    return items;
  }

  private async titleFor(room: Room, actorId: number): Promise<string> {
    if (room.kind === "group") {
      return room.title ?? "group";
    }
    const other = room.listMembers().find((member) => member.userId !== actorId);
    if (!other) {
      return "direct";
    }
    const peer = await this.users.byId(other.userId);
    return peer?.username ?? "unavailable";
  }
}
