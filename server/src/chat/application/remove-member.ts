import { GetActiveUser } from "../../identity/application/get-active-user";
import { UserUnavailableError } from "../domain/errors";
import { RoomRepository } from "../domain/room.repository";
import { requireMembership } from "./require-membership";

export class RemoveMember {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(actorId: number, roomId: string, username: string): Promise<void> {
    const room = await requireMembership(this.rooms, roomId, actorId);
    const target = await this.users.execute(username);
    if (!target || !room.membership(target.id)) {
      throw new UserUnavailableError();
    }
    room.removeMember(actorId, target.id);
    await this.rooms.save(room);
  }
}
