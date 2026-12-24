import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from "@nestjs/common";
import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from "class-validator";
import { Response } from "express";

import {
  AuthenticatedRequest,
  JwtAuthGuard,
} from "../../identity/presentation/jwt-auth.guard";
import { ChatRealtime } from "../application/chat-realtime";
import { ListMessages } from "../application/list-messages";
import { SendMessage } from "../application/send-message";

class SendMessageDto {
  @IsUUID()
  client_id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(8192)
  body: string;
}

class HistoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before_sequence?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  after_sequence?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): number => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().userId;
});

@Controller("rooms/:roomId/messages")
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(
    private readonly listMessages: ListMessages,
    private readonly sendMessage: SendMessage,
    private readonly realtime: ChatRealtime,
  ) {}

  @Get()
  async list(
    @CurrentUser() userId: number,
    @Param("roomId") roomId: string,
    @Query() query: HistoryQueryDto,
  ) {
    const page = await this.listMessages.execute(userId, roomId, {
      beforeSequence: query.before_sequence,
      afterSequence: query.after_sequence,
      limit: query.limit,
    });
    return {
      results: page.results.map((item) => ({
        id: item.id,
        room_id: item.roomId,
        sender: item.sender,
        sequence: item.sequence,
        body: item.body,
        created_at: item.createdAt.toISOString(),
      })),
      next_before_sequence: page.nextBeforeSequence,
      next_after_sequence: page.nextAfterSequence,
    };
  }

  @Post()
  async send(
    @CurrentUser() userId: number,
    @Param("roomId") roomId: string,
    @Body() body: SendMessageDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const sent = await this.sendMessage.execute(userId, roomId, body.client_id, body.body);
    if (!sent.duplicate) {
      await this.realtime.publishNew(sent);
    }
    response.status(sent.duplicate ? 200 : 201);
    return {
      id: sent.id,
      room_id: sent.roomId,
      sender: sent.sender,
      sequence: sent.sequence,
      client_id: sent.clientId,
      body: sent.body,
      created_at: sent.createdAt.toISOString(),
    };
  }
}
