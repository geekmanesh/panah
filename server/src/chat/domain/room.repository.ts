import { Room } from "./room";

export abstract class RoomRepository {
  abstract findById(id: string): Promise<Room | null>;
  abstract findDirectByKey(directKey: string): Promise<Room | null>;
  abstract listForUser(userId: number): Promise<Room[]>;
  abstract countForUser(userId: number): Promise<number>;
  abstract save(room: Room): Promise<void>;
}
