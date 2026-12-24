import { RoomAccessDeniedError } from "../domain/errors";
import { parseUuid } from "../domain/ids";
import { Room } from "../domain/room";
import { RoomRepository } from "../domain/room.repository";

export async function requireMembership(
  rooms: RoomRepository,
  rawRoomId: string,
  userId: number,
): Promise<Room> {
  const roomId = parseUuid(rawRoomId);
  if (!roomId) {
    throw new RoomAccessDeniedError();
  }
  const room = await rooms.findById(roomId);
  if (!room || !room.membership(userId)) {
    throw new RoomAccessDeniedError();
  }
  return room;
}
