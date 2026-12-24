import { sendMessageRest } from "@/lib/api/messages";
import { isApiError } from "@/lib/api/errors";
import type { ChatMessage } from "@/lib/chat/types";
import { isSocketReady, sendOverSocket } from "@/lib/ws/client";

export async function deliverMessage(
  roomId: string,
  clientId: string,
  body: string,
  sender: string,
): Promise<ChatMessage> {
  if (isSocketReady()) {
    try {
      const ack = await sendOverSocket(roomId, clientId, body);
      return {
        id: ack.messageId,
        room_id: roomId,
        sender: { username: sender },
        sequence: ack.sequence,
        client_id: ack.clientId,
        body,
        created_at: ack.createdAt,
      };
    } catch (error) {
      if (isApiError(error) && error.status !== 0) {
        throw error;
      }
    }
  }
  return sendMessageRest(roomId, clientId, body);
}
