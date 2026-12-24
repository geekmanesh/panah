import { Inject, Logger } from "@nestjs/common";
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
} from "@nestjs/websockets";
import { IncomingMessage } from "node:http";
import { WebSocket } from "ws";

import { APP_CONFIG, AppConfig } from "../../config/configuration";
import { GetActiveUser } from "../../identity/application/get-active-user";
import { JwtTokenCodec } from "../../identity/application/jwt-token-codec";
import { ChatRealtime } from "../application/chat-realtime";
import {
  CHAT_WS_AUTH_TIMEOUT_MS,
  CHAT_WS_MAX_PAYLOAD_BYTES,
  CHAT_WS_PATH,
  CHAT_WS_UNAUTHORIZED_CLOSE,
  ChatEnvelope,
  chatEvent,
  parseChatEnvelope,
  readString,
} from "../application/chat-envelope";
import { SendMessage } from "../application/send-message";
import {
  InvalidClientIdError,
  InvalidMessageBodyError,
  InvalidRoomIdError,
  RoomAccessDeniedError,
  SendRateLimitedError,
  UserUnavailableError,
} from "../domain/errors";

interface SocketState {
  userId: number | null;
  originRejected: boolean;
  authTimer: NodeJS.Timeout | null;
}

@WebSocketGateway({
  path: CHAT_WS_PATH,
  maxPayload: CHAT_WS_MAX_PAYLOAD_BYTES,
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);
  private readonly states = new WeakMap<WebSocket, SocketState>();

  constructor(
    private readonly tokens: JwtTokenCodec,
    private readonly activeUsers: GetActiveUser,
    private readonly sendMessage: SendMessage,
    private readonly realtime: ChatRealtime,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  handleConnection(client: WebSocket, request: IncomingMessage): void {
    const origin = request.headers.origin;
    const originRejected = typeof origin === "string" && origin !== this.config.corsOrigin;
    const state: SocketState = {
      userId: null,
      originRejected,
      authTimer: null,
    };
    this.states.set(client, state);
    this.realtime.attach(client);
    client.on("message", (data) => {
      void this.onMessage(client, data);
    });
    if (originRejected) {
      this.closeUnauthorized(client);
      return;
    }
    state.authTimer = setTimeout(() => {
      if (state.userId === null) {
        this.closeUnauthorized(client);
      }
    }, CHAT_WS_AUTH_TIMEOUT_MS);
  }

  handleDisconnect(client: WebSocket): void {
    const state = this.states.get(client);
    if (state?.authTimer) {
      clearTimeout(state.authTimer);
    }
    this.states.delete(client);
    this.realtime.detach(client);
  }

  private async onMessage(client: WebSocket, data: unknown): Promise<void> {
    const state = this.states.get(client);
    if (!state || state.originRejected) {
      return;
    }
    const raw = rawText(data);
    if (raw === null) {
      this.sendError(client, "validation_error", "Invalid frame", null);
      return;
    }
    const envelope = parseChatEnvelope(raw);
    if (!envelope) {
      this.sendError(client, "validation_error", "Invalid frame", null);
      return;
    }
    if (state.userId === null) {
      if (envelope.type !== "auth") {
        this.sendError(client, "unauthorized", "Unauthorized", envelope.requestId);
        this.closeUnauthorized(client);
        return;
      }
      await this.authenticate(client, state, envelope);
      return;
    }
    if (envelope.type === "ping") {
      this.send(client, chatEvent("pong", {}, envelope.requestId));
      return;
    }
    if (envelope.type === "message.send") {
      await this.handleSend(client, state.userId, envelope);
      return;
    }
    if (envelope.type === "auth") {
      this.sendError(client, "validation_error", "Already authenticated", envelope.requestId);
      return;
    }
    this.sendError(client, "validation_error", "Unknown event", envelope.requestId);
  }

  private async authenticate(
    client: WebSocket,
    state: SocketState,
    envelope: ChatEnvelope,
  ): Promise<void> {
    const accessToken = readString(envelope.payload, "access_token");
    const claims = accessToken ? this.tokens.verifyAccess(accessToken) : null;
    const user = claims ? await this.activeUsers.byId(claims.userId) : null;
    if (!user) {
      this.send(client, chatEvent("auth.error", { code: "unauthorized", message: "Unauthorized" }, envelope.requestId));
      this.closeUnauthorized(client);
      return;
    }
    if (state.authTimer) {
      clearTimeout(state.authTimer);
      state.authTimer = null;
    }
    state.userId = user.id;
    this.realtime.bind(client, user.id);
    this.send(client, chatEvent("auth.ok", { username: user.username }, envelope.requestId));
  }

  private async handleSend(client: WebSocket, userId: number, envelope: ChatEnvelope): Promise<void> {
    const roomId = readString(envelope.payload, "room_id");
    const clientId = readString(envelope.payload, "client_id");
    const body = readString(envelope.payload, "body");
    if (!roomId || !clientId || body === null) {
      this.sendError(client, "validation_error", "Invalid payload", envelope.requestId);
      return;
    }
    try {
      const sent = await this.sendMessage.execute(userId, roomId, clientId, body);
      this.send(
        client,
        chatEvent(
          "message.ack",
          {
            client_id: sent.clientId,
            message_id: sent.id,
            sequence: sent.sequence,
            created_at: sent.createdAt.toISOString(),
          },
          envelope.requestId,
        ),
      );
      if (!sent.duplicate) {
        await this.realtime.publishNew(sent);
      }
    } catch (error) {
      this.sendMappedError(client, error, envelope.requestId);
    }
  }

  private sendMappedError(client: WebSocket, error: unknown, requestId: string | null): void {
    if (error instanceof RoomAccessDeniedError || error instanceof InvalidRoomIdError) {
      this.sendError(client, "forbidden", "Room not found", requestId);
      return;
    }
    if (error instanceof InvalidClientIdError || error instanceof InvalidMessageBodyError) {
      this.sendError(client, "validation_error", "Invalid payload", requestId);
      return;
    }
    if (error instanceof SendRateLimitedError) {
      this.sendError(client, "rate_limited", "Too many requests", requestId);
      return;
    }
    if (error instanceof UserUnavailableError) {
      this.sendError(client, "unauthorized", "Unauthorized", requestId);
      this.closeUnauthorized(client);
      return;
    }
    this.logger.error(error instanceof Error ? error.name : "Unhandled chat socket error");
    this.sendError(client, "server_error", "Internal server error", requestId);
  }

  private sendError(
    client: WebSocket,
    code: string,
    message: string,
    requestId: string | null,
  ): void {
    this.send(client, chatEvent("error", { code, message }, requestId));
  }

  private send(client: WebSocket, frame: string): void {
    if (client.readyState === WebSocket.OPEN) {
      client.send(frame);
    }
  }

  private closeUnauthorized(client: WebSocket): void {
    if (client.readyState === WebSocket.OPEN || client.readyState === WebSocket.CONNECTING) {
      client.close(CHAT_WS_UNAUTHORIZED_CLOSE, "Unauthorized");
    }
  }
}

function rawText(data: unknown): string | null {
  if (typeof data === "string") {
    return data;
  }
  if (Buffer.isBuffer(data)) {
    return data.toString("utf8");
  }
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data).toString("utf8");
  }
  if (Array.isArray(data) && data.every((part) => Buffer.isBuffer(part))) {
    return Buffer.concat(data).toString("utf8");
  }
  return null;
}
