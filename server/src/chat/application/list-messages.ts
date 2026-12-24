import { GetActiveUser } from "../../identity/application/get-active-user";
import { InvalidHistoryQueryError, UserUnavailableError } from "../domain/errors";
import { MessageRepository } from "../domain/message.repository";
import { RoomRepository } from "../domain/room.repository";
import { DEFAULT_HISTORY_LIMIT, MAX_HISTORY_LIMIT } from "./chat-limits";
import { requireMembership } from "./require-membership";

export interface HistoryItem {
  id: string;
  roomId: string;
  sender: { username: string };
  sequence: number;
  body: string;
  createdAt: Date;
}

export interface HistoryPage {
  results: HistoryItem[];
  nextBeforeSequence: number | null;
  nextAfterSequence: number | null;
}

export class ListMessages {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly messages: MessageRepository,
    private readonly users: GetActiveUser,
  ) {}

  async execute(
    actorId: number,
    roomId: string,
    query: { beforeSequence?: number; afterSequence?: number; limit?: number },
  ): Promise<HistoryPage> {
    const actor = await this.users.byId(actorId);
    if (!actor) {
      throw new UserUnavailableError();
    }
    const room = await requireMembership(this.rooms, roomId, actor.id);
    if (query.beforeSequence !== undefined && query.afterSequence !== undefined) {
      throw new InvalidHistoryQueryError("Use either before_sequence or after_sequence.");
    }
    const limit = query.limit ?? DEFAULT_HISTORY_LIMIT;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_HISTORY_LIMIT) {
      throw new InvalidHistoryQueryError("History limit must be 1-100.");
    }
    const rows = await this.messages.listByRoom(room.id, {
      beforeSequence: query.beforeSequence,
      afterSequence: query.afterSequence,
      limit,
    });
    const results: HistoryItem[] = [];
    for (const message of rows) {
      const sender = await this.users.byId(message.senderId);
      results.push({
        id: message.id,
        roomId: message.roomId,
        sender: { username: sender?.username ?? "unavailable" },
        sequence: message.sequence,
        body: message.body,
        createdAt: message.createdAt,
      });
    }
    const sequences = results.map((item) => item.sequence);
    return {
      results,
      nextBeforeSequence: sequences.length > 0 ? Math.min(...sequences) : null,
      nextAfterSequence: sequences.length > 0 ? Math.max(...sequences) : null,
    };
  }
}
