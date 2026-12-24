import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

import {
  AuthenticatedRequest,
  JwtAuthGuard,
} from "../../identity/presentation/jwt-auth.guard";
import { AddMember } from "../application/add-member";
import { CreateDirectRoom } from "../application/create-direct-room";
import { CreateGroupRoom } from "../application/create-group-room";
import { ListRooms } from "../application/list-rooms";
import { RemoveMember } from "../application/remove-member";

class DirectRoomDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  username: string;
}

class GroupRoomDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;
}

class MemberDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  username: string;
}

const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): number => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().userId;
});

@Controller("rooms")
@UseGuards(JwtAuthGuard)
export class RoomsController {
  constructor(
    private readonly listRooms: ListRooms,
    private readonly createDirectRoom: CreateDirectRoom,
    private readonly createGroupRoom: CreateGroupRoom,
    private readonly addMember: AddMember,
    private readonly removeMember: RemoveMember,
  ) {}

  @Get()
  list(@CurrentUser() userId: number) {
    return this.listRooms.execute(userId);
  }

  @Post("direct")
  @HttpCode(201)
  createDirect(@CurrentUser() userId: number, @Body() body: DirectRoomDto) {
    return this.createDirectRoom.execute(userId, body.username);
  }

  @Post("groups")
  @HttpCode(201)
  createGroup(@CurrentUser() userId: number, @Body() body: GroupRoomDto) {
    return this.createGroupRoom.execute(userId, body.title);
  }

  @Post(":roomId/members")
  @HttpCode(204)
  add(@CurrentUser() userId: number, @Param("roomId") roomId: string, @Body() body: MemberDto) {
    return this.addMember.execute(userId, roomId, body.username);
  }

  @Delete(":roomId/members/:username")
  @HttpCode(204)
  remove(
    @CurrentUser() userId: number,
    @Param("roomId") roomId: string,
    @Param("username") username: string,
  ) {
    return this.removeMember.execute(userId, roomId, username);
  }
}
