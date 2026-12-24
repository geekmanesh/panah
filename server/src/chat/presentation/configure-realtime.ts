import { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import { IncomingMessage } from "node:http";

import { CHAT_WS_MAX_PAYLOAD_BYTES, CHAT_WS_PATH } from "../application/chat-envelope";

export function configureRealtime(app: INestApplication): void {
  app.useWebSocketAdapter(
    new WsAdapter(app, {
      maxPayload: CHAT_WS_MAX_PAYLOAD_BYTES,
      maxSendBufferSize: 1024 * 1024,
      messageParser: () => undefined,
    }),
  );
  app.getHttpServer().on("upgrade", (request: IncomingMessage) => {
    const url = request.url ?? "";
    if (url === `${CHAT_WS_PATH}/` || url.startsWith(`${CHAT_WS_PATH}/?`)) {
      request.url = CHAT_WS_PATH + url.slice(`${CHAT_WS_PATH}/`.length);
    }
  });
}
