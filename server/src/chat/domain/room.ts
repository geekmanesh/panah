import { MembershipChangeDeniedError } from "./errors";
import { directKey } from "./ids";

export type RoomKind = "direct" | "group";
export type MemberRole = "member" | "admin";

export interface RoomMember {
  userId: number;
  role: MemberRole;
  joinedAt: Date;
}

export interface RoomProps {
  id: string;
  kind: RoomKind;
  title: string | null;
  directKey: string | null;
  createdAt: Date;
  members: RoomMember[];
  messageSequence: number;
}

export class Room {
  private constructor(
    readonly id: string,
    readonly kind: RoomKind,
    readonly title: string | null,
    readonly directKey: string | null,
    readonly createdAt: Date,
    private readonly members: RoomMember[],
    private sequence: number,
  ) {}

  static createDirect(id: string, userA: number, userB: number, createdAt: Date): Room {
    return new Room(
      id,
      "direct",
      null,
      directKey(userA, userB),
      createdAt,
      [
        { userId: userA, role: "member", joinedAt: createdAt },
        { userId: userB, role: "member", joinedAt: createdAt },
      ],
      0,
    );
  }

  static createGroup(id: string, title: string, creatorId: number, createdAt: Date): Room {
    return new Room(
      id,
      "group",
      title,
      null,
      createdAt,
      [{ userId: creatorId, role: "admin", joinedAt: createdAt }],
      0,
    );
  }

  static rehydrate(props: RoomProps): Room {
    return new Room(
      props.id,
      props.kind,
      props.title,
      props.directKey,
      props.createdAt,
      props.members.map((member) => ({ ...member })),
      props.messageSequence,
    );
  }

  get messageSequence(): number {
    return this.sequence;
  }

  listMembers(): RoomMember[] {
    return this.members.map((member) => ({ ...member }));
  }

  membership(userId: number): RoomMember | null {
    return this.members.find((member) => member.userId === userId) ?? null;
  }

  addMember(userId: number, joinedAt: Date): void {
    if (this.kind !== "group") {
      throw new MembershipChangeDeniedError("Direct rooms cannot change members.");
    }
    if (this.membership(userId)) {
      throw new MembershipChangeDeniedError("User is already a member.");
    }
    this.members.push({ userId, role: "member", joinedAt });
  }

  removeMember(actorId: number, targetId: number): void {
    if (this.kind !== "group") {
      throw new MembershipChangeDeniedError("Direct rooms cannot change members.");
    }
    const actor = this.membership(actorId);
    const target = this.membership(targetId);
    if (!actor || !target) {
      throw new MembershipChangeDeniedError("Membership change is not allowed.");
    }
    if (actorId !== targetId && actor.role !== "admin") {
      throw new MembershipChangeDeniedError("Membership change is not allowed.");
    }
    if (target.role === "admin" && this.adminCount() === 1) {
      throw new MembershipChangeDeniedError("The last admin cannot leave.");
    }
    const index = this.members.findIndex((member) => member.userId === targetId);
    this.members.splice(index, 1);
  }

  allocateSequence(): number {
    this.sequence += 1;
    return this.sequence;
  }

  private adminCount(): number {
    return this.members.filter((member) => member.role === "admin").length;
  }
}
