import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { GetActiveUser } from "../identity/application/get-active-user";
import { IdentityModule } from "../identity/identity.module";
import { AddMember } from "./application/add-member";
import { ChatRealtime } from "./application/chat-realtime";
import { CreateDirectRoom } from "./application/create-direct-room";
import { CreateGroupRoom } from "./application/create-group-room";
import { ListMessages } from "./application/list-messages";
import { ListRooms } from "./application/list-rooms";
import { RemoveMember } from "./application/remove-member";
import { SendMessage } from "./application/send-message";
import { SendRateLimiter } from "./application/send-rate-limiter";
import { MessageRepository } from "./domain/message.repository";
import { MessageSendStore } from "./domain/message-send.store";
import { RoomRepository } from "./domain/room.repository";
import { MemoryChatRealtime } from "./infrastructure/memory-chat-realtime";
import { MemorySendRateLimiter } from "./infrastructure/memory-send-rate-limiter";
import { MessageRecord } from "./infrastructure/persistence/message.record";
import { RoomMemberRecord } from "./infrastructure/persistence/room-member.record";
import { RoomRecord } from "./infrastructure/persistence/room.record";
import { TypeormMessageRepository } from "./infrastructure/persistence/typeorm-message.repository";
import { TypeormMessageSendStore } from "./infrastructure/persistence/typeorm-message-send.store";
import { TypeormRoomRepository } from "./infrastructure/persistence/typeorm-room.repository";
import { ChatHttpErrorMapper } from "./presentation/chat-error.mapper";
import { ChatGateway } from "./presentation/chat.gateway";
import { MessagesController } from "./presentation/messages.controller";
import { RoomsController } from "./presentation/rooms.controller";

@Module({
  imports: [IdentityModule, TypeOrmModule.forFeature([RoomRecord, RoomMemberRecord, MessageRecord])],
  controllers: [RoomsController, MessagesController],
  providers: [
    { provide: RoomRepository, useClass: TypeormRoomRepository },
    { provide: MessageRepository, useClass: TypeormMessageRepository },
    { provide: MessageSendStore, useClass: TypeormMessageSendStore },
    { provide: SendRateLimiter, useClass: MemorySendRateLimiter },
    {
      provide: ChatRealtime,
      useFactory: (rooms: RoomRepository) => new MemoryChatRealtime(rooms),
      inject: [RoomRepository],
    },
    ChatGateway,
    ChatHttpErrorMapper,
    {
      provide: CreateDirectRoom,
      useFactory: (rooms: RoomRepository, users: GetActiveUser) => new CreateDirectRoom(rooms, users),
      inject: [RoomRepository, GetActiveUser],
    },
    {
      provide: CreateGroupRoom,
      useFactory: (rooms: RoomRepository, users: GetActiveUser) => new CreateGroupRoom(rooms, users),
      inject: [RoomRepository, GetActiveUser],
    },
    {
      provide: AddMember,
      useFactory: (rooms: RoomRepository, users: GetActiveUser) => new AddMember(rooms, users),
      inject: [RoomRepository, GetActiveUser],
    },
    {
      provide: RemoveMember,
      useFactory: (rooms: RoomRepository, users: GetActiveUser) => new RemoveMember(rooms, users),
      inject: [RoomRepository, GetActiveUser],
    },
    {
      provide: SendMessage,
      useFactory: (
        rooms: RoomRepository,
        messages: MessageRepository,
        sends: MessageSendStore,
        users: GetActiveUser,
        limiter: SendRateLimiter,
      ) => new SendMessage(rooms, messages, sends, users, limiter),
      inject: [RoomRepository, MessageRepository, MessageSendStore, GetActiveUser, SendRateLimiter],
    },
    {
      provide: ListRooms,
      useFactory: (rooms: RoomRepository, users: GetActiveUser) => new ListRooms(rooms, users),
      inject: [RoomRepository, GetActiveUser],
    },
    {
      provide: ListMessages,
      useFactory: (rooms: RoomRepository, messages: MessageRepository, users: GetActiveUser) =>
        new ListMessages(rooms, messages, users),
      inject: [RoomRepository, MessageRepository, GetActiveUser],
    },
  ],
  exports: [ChatHttpErrorMapper],
})
export class ChatModule {}
