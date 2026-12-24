import { GetActiveUser } from "../../identity/application/get-active-user";
import {
  MembershipChangeDeniedError,
  RoomLimitError,
  UserUnavailableError,
} from "../domain/errors";
import { RoomRepository } from "../domain/room.repository";
import { MAX_ROOMS_PER_USER } from "./chat-limits";
import { requireMembership } from "./require-membership";

export class AddMember {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(actorId: number, roomId: string, username: string): Promise<void> {
    const room = await requireMembership(this.rooms, roomId, actorId);
    const actor = room.membership(actorId);
    if (!actor || actor.role !== "admin" || room.kind !== "group") {
      throw new MembershipChangeDeniedError("Membership change is not allowed.");
    }
    const peer = await this.users.execute(username);
    if (!peer) {
      throw new UserUnavailableError();
    }
    if (room.membership(peer.id)) {
      throw new MembershipChangeDeniedError("User is already a member.");
    }
    if ((await this.rooms.countForUser(peer.id)) >= MAX_ROOMS_PER_USER) {
      throw new RoomLimitError();
    }
    room.addMember(peer.id, new Date());
    await this.rooms.save(room);
  }
}
